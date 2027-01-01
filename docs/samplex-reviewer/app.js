/* Samplex reviewer: shows whole PDF pages with a cover over each answer.
   Covers are stored in PDF points and drawn in percent of the page, so zooming and resizing cannot shift them.
   The PDFs themselves are never changed. Detection lives in detect.js. */
{
'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const stage = $('stage'), pagesEl = $('pages');
const GUT = 68;                                   // page margins plus the reveal buttons
const MAXSYNC = 32 * 1024 * 1024;

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.js', document.baseURI).href;

const S = {
  files: [],                                      // {id,name,size,order,pages:[[w,h]],an:{pages,items},cloud,blob,state}
  over: new Map(),                                // corrected pages: "file_page" -> {covers, labels, ok, t}
  shown: new Set(),                               // answers now showing: "file:item"
  orig: new Set(),                                // of those, the ones showing the printed answer instead of the corrected one
  flat: [], tab: null, at: {}, side: true,                    // the open PDF, the place kept in each, and whether the outline shows
  z: 1, fit: true, edit: false, sel: null, add: false, undo: []
};

/* ---------- storage on this device ---------- */
const local = {
  db: null, mem: { files: new Map(), blobs: new Map(), over: new Map() },
  open() {
    return new Promise(done => {
      let r; try { r = indexedDB.open('samplex', 1); } catch (e) { return done(); }
      r.onupgradeneeded = () => { for (const n of ['files', 'blobs', 'over']) r.result.createObjectStore(n); };
      r.onsuccess = () => { this.db = r.result; done(); }; r.onerror = r.onblocked = () => done();
    });
  },
  run(store, mode, fn) {
    return new Promise((ok, no) => { const t = this.db.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); });
  },
  async get(s, k) { if (this.db) try { return await this.run(s, 'readonly', o => o.get(k)); } catch (e) {} return this.mem[s].get(k); },
  async all(s) { if (this.db) try { const k = await this.run(s, 'readonly', o => o.getAllKeys()), v = await this.run(s, 'readonly', o => o.getAll()); return k.map((x, i) => [x, v[i]]); } catch (e) {} return [...this.mem[s]]; },
  async set(s, k, v) { if (this.db) try { return await this.run(s, 'readwrite', o => o.put(v, k)); } catch (e) {} this.mem[s].set(k, v); },
  async del(s, k) { this.mem[s].delete(k); if (this.db) try { await this.run(s, 'readwrite', o => o.delete(k)); } catch (e) {} }
};
const saveFile = f => local.set('files', f.id, { id: f.id, name: f.name, size: f.size, order: f.order, pages: f.pages, an: f.an, cloud: f.cloud || null, synced: !!f.synced });

/* ---------- copies in the account, so the iPad and the Mac share one set ---------- */
const sync = {
  db: null, assets: null, ready: false, busy: Promise.resolve(), gone: new Set(),
  async start() {
    if (!window.claude || !claude.use) return note();
    try { [this.db, this.assets] = await Promise.all([claude.use('db'), claude.use('assets')]); } catch (e) {}
    if (!this.db) return note();
    this.db.collection('files').onSnapshot(s => this.files(s), () => { this.ready = false; note(); });
    this.db.collection('fixes').onSnapshot(s => {
      for (const c of s.docChanges()) {
        const d = c.doc.data(), k = c.doc.id; if (!d || c.type === 'removed') { if (!s.metadata.fromCache && S.over.has(k) && S.over.get(k).synced) { S.over.delete(k); local.del('over', k); refreshPage(k); } continue; }
        const mine = S.over.get(k); if (mine && mine.t >= d.t) continue;
        const o = { ...JSON.parse(JSON.stringify(d)), synced: true }; S.over.set(k, o); local.set('over', k, o); refreshPage(k);
      }
      checks();
    }, () => {});
  },
  files(s) {
    const seen = new Set(); let added = false;
    for (const d of s.docs) {
      const r = d.data(); if (!r || this.gone.has(d.id)) continue; seen.add(d.id); const f = S.files.find(f => f.id === d.id);
      if (f) { const moved = f.order !== r.order; f.cloud = r.asset; f.synced = true; if (moved && !this.moving) f.order = r.order; saveFile(f); if (moved) rebuild(); }
      else if (r.asset) { const n = { id: d.id, name: String(r.name), size: r.size, order: r.order, cloud: r.asset, synced: true, pages: null, an: null, state: 'cloud' }; S.files.push(n); added = true; queue(n); }
    }
    if (!s.metadata.fromCache) {
      this.ready = true;
      for (const f of [...S.files]) { if (seen.has(f.id)) continue; if (f.synced) dropFile(f, true); else this.push(f); }
    }
    if (added) { S.files.sort((a, b) => a.order - b.order); if (S.flat.length) tabs(); else rebuild(); }
    drawFiles(); note();
  },
  push(f) {
    if (!this.ready || !this.assets || f.synced || f.pushing || f.size > MAXSYNC) return; f.pushing = true;
    this.busy = this.busy.then(async () => {
      try {
        const b = await blobOf(f); if (!b || !S.files.includes(f)) return;
        if (!f.cloud) f.cloud = (await this.assets.upload(b, { type: 'application/pdf' })).id;
        await this.db.doc('files/' + f.id).set({ name: f.name, size: f.size, order: f.order, asset: f.cloud }); f.synced = true; await saveFile(f);
        for (const [k, o] of S.over) if (k.startsWith(f.id) && !o.synced) await this.fix(k);
      } catch (e) { f.syncError = e && e.code === 'quota_or_state' ? 'Account storage is full, so this file is on this device only.' : 'Not copied to your account yet. It will try again next time you open the page.'; }
      finally { f.pushing = false; drawFiles(); }
    });
  },
  async fix(k) {
    const o = S.over.get(k); if (!this.db) return; const doc = this.db.doc('fixes/' + k);
    try { if (o) { const { synced, ...d } = o; await doc.set(d); if (S.over.get(k) === o) { o.synced = true; local.set('over', k, o); } } else await doc.delete(); } catch (e) {}
  },
  order() { if (!this.db) return; this.moving = true; this.busy = this.busy.then(async () => { for (const f of S.files) if (f.synced) try { await this.db.doc('files/' + f.id).update({ order: f.order }); } catch (e) {} this.moving = false; }); },
  async remove(f) { this.gone.add(f.id); if (!this.db || !f.synced) return; try { await this.db.doc('files/' + f.id).delete(); if (f.cloud && this.assets) await this.assets.delete(f.cloud); for (const k of [...S.over.keys()]) if (k.startsWith(f.id)) await this.db.doc('fixes/' + k).delete(); } catch (e) {} }
};
function note() {
  const t = sync.db && sync.assets ? 'Files and corrections are saved privately with this page, so they open on your MacBook and iPad. Files over 32 MB stay on the device you added them from.'
    : 'Files stay in this browser on this device.';
  $('syncNote').textContent = t; $('syncNote0').textContent = sync.db && sync.assets ? 'You can also drop the files anywhere on this page. They stay private and open on both your MacBook and iPad.' : 'You can also drop the files anywhere on this page.';
}

async function blobOf(f) {
  if (f.blob) return f.blob; const b = await local.get('blobs', f.id); if (b) return f.blob = b instanceof Blob ? b : new Blob([b], { type: 'application/pdf' });
  if (!f.cloud) return null;
  const r = await fetch('/_blob/' + f.cloud); if (!r.ok) throw new Error('missing'); f.blob = await r.blob(); await local.set('blobs', f.id, f.blob); return f.blob;
}

/* ---------- opening PDFs ---------- */
const docs = new Map();                           // the last few open PDFs
async function docOf(f) {
  if (docs.has(f.id)) { const d = docs.get(f.id); docs.delete(f.id); docs.set(f.id, d); return d; }
  const p = (async () => { const b = await blobOf(f); if (!b) throw new Error('missing'); return pdfjsLib.getDocument({ data: new Uint8Array(await b.arrayBuffer()), isEvalSupported: false, verbosity: 0 }).promise; })();
  docs.set(f.id, p); p.catch(() => docs.delete(f.id));
  if (docs.size > 3) { const near = new Set(S.flat.filter(g => g.near).map(g => g.f.id)); for (const [k, d] of docs) if (k !== f.id && !near.has(k) && k !== reading) { docs.delete(k); d.then(x => x.destroy(), () => {}); break; } }
  return p;
}

async function addFiles(list) {
  const pdfs = [...list].filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf');
  if (!pdfs.length) return toast('Choose PDF files.');
  if (pdfs.length < list.length) toast('Only the PDF files were added.');
  let fresh = null; let order = Math.max(0, ...S.files.map(f => f.order)) + 1;
  for (const p of pdfs) {
    const buf = await p.arrayBuffer(); const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
    if (S.files.some(f => f.id === id)) { toast(p.name + ' is already here.'); continue; }
    const f = { id, name: p.name.replace(/\.pdf$/i, ''), size: p.size, order: order++, pages: null, an: null, blob: new Blob([buf], { type: 'application/pdf' }) };
    sync.gone.delete(id); S.files.push(f); fresh = fresh || id; await local.set('blobs', id, f.blob); queue(f);
  }
  if (fresh) openTab(fresh); else rebuild(); drawFiles();
}

/* ---------- reading: find the answers, one file at a time ---------- */
const line = []; let reading = null;
function queue(f) { if (!line.includes(f)) line.push(f); if (!reading) next(); }
async function next() {
  const f = line.shift(); if (!f) { reading = null; work(); return; }
  if (!S.files.includes(f)) return next(); reading = f.id;
  try {
    work(f.name, 0); const d = await docOf(f);
    if (!f.pages) { const ps = []; for (let i = 1; i <= d.numPages; i++) { const v = (await d.getPage(i)).getViewport({ scale: 1 }); ps.push([+v.width.toFixed(2), +v.height.toFixed(2)]); } f.pages = ps; if (f.id === S.tab) rebuild(); }
    const facts = [];
    for (let i = 1; i <= d.numPages; i++) {
      work(f.name, (i - 1) / d.numPages, i, d.numPages); const p = await d.getPage(i); facts.push(await Detect.readPage(p, pdfjsLib));
      await new Promise(r => setTimeout(r)); if (!S.files.includes(f)) return next();
    }
    const an = Detect.findAnswers(facts); an.outline = Detect.outline(facts, await bookmarks(d)); if (!an.outline.length) an.outline = tens(an); for (const p of an.pages) for (const c of p.covers) for (const k of ['x', 'y', 'w', 'h']) c[k] = +c[k].toFixed(2);
    f.an = an; f.state = null; await saveFile(f); refreshFile(f); if (f.id === S.tab) { drawOutline(); where(); } drawNotes(); sync.push(f);
  } catch (e) {
    f.state = 'bad'; f.error = e && e.name === 'PasswordException' ? 'This PDF needs a password. Save a copy without one, then add that.' : e && e.message === 'missing' ? 'The PDF is not on this device. Add it again.' : 'This PDF could not be opened.';
    if (f.id === S.tab) rebuild();
  }
  drawFiles(); checks(); next();
}
function work(name, part, i, n) {
  $('work').classList.toggle('on', !!name); if (!name) return;
  $('workFill').style.width = Math.round(part * 100) + '%';
  $('workText').textContent = i ? `Finding the answers in ${name}: page ${i} of ${n}` : `Opening ${name}`;
}

/* ---------- what is on a page ---------- */
const okey = g => g.f.id + '_' + g.p;
const coversOf = g => { const o = S.over.get(okey(g)); return o && o.covers ? o.covers : g.f.an ? g.f.an.pages[g.p].covers : []; };
function labelOf(g, item) { for (const q of [g, { f: g.f, p: g.p - 1 }, { f: g.f, p: g.p + 1 }]) { const o = S.over.get(okey(q)); if (o && o.labels && o.labels[item]) return o.labels[item]; } const i = g.f.an && g.f.an.items[item]; return i ? i.label : ''; }
const nice = l => /^p\d+-/.test(l) ? '' : l;       // unnumbered questions show no made-up number
const rkey = (g, item) => g.f.id + ':' + item;
const flagsOf = g => { const o = S.over.get(okey(g)); return !g.f.an || (o && o.ok) ? [] : g.f.an.pages[g.p].flags; };
const veiled = g => { const o = S.over.get(okey(g)); return g.f.an && g.f.an.pages[g.p].veil && !(o && o.ok) && !S.shown.has('veil:' + okey(g)); };

/* ---------- answers corrected or added by hand ----------
   Kept beside the cover fixes as "file_a_question", so they are saved and synced the same way: {answer, why, num, p, t} */
const nkey = (f, item) => f.id + '_a_' + item;
const noteOf = (f, item) => { const o = S.over.get(nkey(f, item)); return o && (o.answer || o.why) ? o : null; };
const printed = (f, item) => f.an && f.an.items[item] && f.an.items[item].printed || '';
const changed = (f, item, n) => !!n.answer && !!printed(f, item) && n.answer.replace(/[\s.,/]+/g, '').toUpperCase() !== printed(f, item).replace(/[\s.,/]+/g, '').toUpperCase();
const tagOf = (f, item, n) => changed(f, item, n) ? 'Corrected answer' : !printed(f, item) && n.answer ? 'Added answer' : n.answer && !n.why ? 'Answer confirmed' : 'My rationale';
const answerOf = (f, item, n) => n.answer || printed(f, item);
const notesIn = f => [...S.over].filter(([k, o]) => k.startsWith(f.id + '_a_') && (o.answer || o.why)).map(([k, o]) => ({ f, item: k.slice(f.id.length + 3), n: o }));
/* where a question's answer belongs: its largest cover, the space beside its choices, or the empty answer cell */
function homeOf(f, item) {
  let best = null, clue = null; if (!f.an) return null;
  (f.pages || []).forEach((_, p) => { const C = coversOf({ f, p }); for (const c of C) { if (c.item !== item) continue; if (c.kind === 'ans') { if (!best || c.w * c.h > best.c.w * best.c.h) best = { p, c, kind: 'ans' }; } else if (!clue) { const k = C.filter(x => x.item === item), x = Math.max(...k.map(x => x.x + x.w)), y = Math.min(...k.map(x => x.y)); clue = { p, kind: 'beside', c: { x: Math.min(...k.map(x => x.x)), y, w: x - Math.min(...k.map(x => x.x)), h: Math.max(...k.map(x => x.y + x.h)) - y } }; } } });
  if (best || clue) return best || clue; const s = f.an.items[item] && f.an.items[item].spot; return s ? { p: s.p, c: s, kind: s.beside ? 'beside' : 'empty' } : null;
}
function numOf(f, item) { const h = homeOf(f, item); return nice(labelOf({ f, p: h ? h.p : 0 }, item)) || ''; }
const spotsOn = g => Object.keys(g.f.an.items).filter(k => { const s = g.f.an.items[k].spot; return s && s.p === g.p && homeOf(g.f, k).c === s; });
function redraw(f, item) { for (const g of S.flat) if (g.f === f && g.near && g.f.an && (coversOf(g).some(c => c.item === item) || (homeOf(f, item) || {}).p === g.p)) covers(g); }

/* ---------- page list ---------- */
let seen;
function rebuild() {
  S.files.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  if (seen) seen.disconnect(); for (const g of S.flat) wipe(g); pagesEl.replaceChildren(); S.flat = [];
  const f = S.files.find(f => f.id === S.tab) || S.files[0]; S.tab = f ? f.id : null; const at = f && S.at[f.id];
  if (f && f.pages) f.pages.forEach(([w, h], p) => { const e = el('div', 'pg'); e.style.setProperty('--w', w); e.style.setProperty('--h', h); const g = { f, p, w, h, e, i: p }; e._g = g; S.flat.push(g); pagesEl.append(e); });
  else if (f) pagesEl.append(el('p', 'soon', f.state === 'bad' ? f.error : 'Opening this PDF'));
  const any = S.files.length > 0; $('empty').hidden = any; $('bar').hidden = $('tabrow').hidden = !any; tabs(); drawOutline(); if (!any) { $('drawer').hidden = true; if (S.edit) setEdit(false); }
  seen = new IntersectionObserver(es => { for (const x of es) { const g = x.target._g; g.near = x.isIntersecting; if (g.near) draw(g); else wipe(g); } }, { root: stage, rootMargin: '900px 0px' });
  if (S.fit) setZoom(fitZ()); for (const g of S.flat) seen.observe(g.e);
  drawNotes(); $('pageOf').textContent = 'of ' + S.flat.length; if (at) goTo(at); else stage.scrollTop = 0; checks(); where();
}
function wipe(g) { g.near = false; if (g.task) { g.task.cancel(); g.task = null; } if (g.cv) { g.cv.width = g.cv.height = 0; g.cv = null; } g.at = 0; g.e.replaceChildren(); }
function refreshFile(f) { for (const g of S.flat) if (g.f === f && g.near) draw(g); }

/* ---------- tabs: one per PDF ---------- */
const short = f => { const end = / - [^-]*$/, cut = f.name.match(end), many = cut && (/samplex|samps/i.test(cut[0]) || S.files.filter(x => x.name.endsWith(cut[0])).length > 1); return (many ? f.name.slice(0, cut.index) : f.name).replace(/_/g, ' '); };
function tabs() {
  const box = $('tabs'), had = box.contains(document.activeElement);
  box.replaceChildren(...S.files.map(f => { const b = el('button', '', short(f)), on = f.id === S.tab; b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; b.title = f.name; b.onclick = () => openTab(f.id); return b; }));
  const on = box.querySelector('[aria-selected=true]'); if (on) { const l = on.offsetLeft - box.offsetLeft; if (l < box.scrollLeft || l + on.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollLeft = l - 30; if (had) on.focus({ preventScroll: true }); }
}
function openTab(id, spot) {
  const f = S.files.find(f => f.id === id); if (!f) return; if (spot) S.at[id] = { y: 0, ...spot };
  if (fx && fx.f.id !== id) closeFixer(); if (S.sel) { S.sel = null; bar(); } S.tab = id; hold = null; rebuild(); remember();
}
$('tabs').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = S.files.findIndex(f => f.id === S.tab) + d; if (S.files[i]) openTab(S.files[i].id); });

/* ---------- outline: years, or lectures when a PDF holds one exam ---------- */
let marks = [];
function drawOutline() {
  const f = S.files.find(f => f.id === S.tab), box = $('years'); marks = f && f.an && f.an.outline || [];
  const under = marks.length && !marks[0].year && marks.some(m => m.year);          // lectures first, years inside each
  box.replaceChildren(...marks.map((m, i) => {
    const li = el('li', (m.year ? 'yr' : 'sec') + ((under ? m.year : !m.year && marks.some(x => x.year)) ? ' in' : '')), b = el('button'); b.type = 'button'; if (m.year) b.append(el('b', '', String(m.year))); if (m.label) b.append(el('span', '', m.label));
    b.title = `${m.year || ''} ${m.label || ''}`.trim() + `, page ${m.p + 1}`; b.onclick = () => { goTo({ id: S.tab, p: m.p, y: m.y / f.pages[m.p][1] - 10 / (f.pages[m.p][1] * S.z) }); where(); current(i); remember(); }; li.append(b); return li;
  }));
  $('bOut2').hidden = !marks.length; $('outline').hidden = !marks.length || !S.side; $('bOut2').setAttribute('aria-expanded', !$('outline').hidden); S.mark = -1;
}
function current(i) {
  if (i === S.mark) return; S.mark = i; const box = $('outline'); let on = null;
  [...$('years').children].forEach((li, k) => { const b = li.firstChild; if (k === i) { b.setAttribute('aria-current', 'true'); on = li; } else b.removeAttribute('aria-current'); });
  if (!on || box.hidden) return; const r = on.getBoundingClientRect(), q = box.getBoundingClientRect();
  if (r.left < q.left || r.right > q.right) box.scrollLeft += r.left - q.left - q.width / 3; if (r.top < q.top || r.bottom > q.bottom) box.scrollTop += r.top - q.top - q.height / 3;
}
$('bOut2').onclick = () => { S.side = !S.side; $('outline').hidden = !S.side; $('bOut2').setAttribute('aria-expanded', S.side); S.mark = -1; where(); remember(); };
async function bookmarks(d) {
  const out = []; let tree = null; try { tree = await d.getOutline(); } catch (e) {} if (!tree) return out;
  const walk = async (list, depth) => { for (const n of list) {
    try { const t = typeof n.dest === 'string' ? await d.getDestination(n.dest) : n.dest; if (t && t[0]) { const p = typeof t[0] === 'number' ? t[0] : await d.getPageIndex(t[0]), top = t[1] && (t[1].name === 'XYZ' ? t[3] : /^FitB?H$/.test(t[1].name) ? t[2] : null), v = (await d.getPage(p + 1)).getViewport({ scale: 1 }); out.push({ title: String(n.title), p, y: typeof top === 'number' ? Math.max(0, Math.min(v.height, v.convertToViewportPoint(0, top)[1])) : 0 }); } } catch (e) {}
    if (depth < 1 && n.items && n.items.length) await walk(n.items, depth + 1);
  } };
  await walk(tree, 0); return out.slice(0, 300);
}
/* a PDF with no years or lecture titles still gets steps of ten questions */
function tens(an) {
  const out = []; let next = 1; an.pages.forEach((p, k) => { for (const c of [...p.covers].sort((a, b) => a.y - b.y)) { const n = an.items[c.item].num; if (n !== null && n >= next && n < next + 10 && an.items[c.item].page === k) { out.push({ year: null, label: `Questions ${next} to ${next + 9}`, p: k, y: Math.max(0, c.y - 4) }); next += 10; } } });
  return out.length > 1 ? out : [];
}

function refreshPage(k) { const h = k.indexOf('_h_'); if (h > 0) { const g = S.flat.find(g => hkey(g) === k); if (g && g.near) words(g); return; } const a = k.indexOf('_a_'); if (a > 0) { const f = S.files.find(f => f.id === k.slice(0, a)); if (f) redraw(f, k.slice(a + 3)); drawNotes(); return; } const g = S.flat.find(g => okey(g) === k); if (g && g.near) covers(g); checks(); }

/* covers go in before the picture of the page, so an answer never flashes */
function draw(g) { covers(g); paint(g); }
async function paint(g) {
  if (!g.near || g.f.state === 'bad') return;
  const dpr = Math.min(window.devicePixelRatio || 1, 3); let sc = S.z * dpr; const max = 14e6; if (g.w * g.h * sc * sc > max) sc = Math.sqrt(max / (g.w * g.h));
  if (g.at && Math.abs(g.at - sc) < 0.01) return; if (g.task) g.task.cancel(); const turn = g.turn = (g.turn || 0) + 1;
  try {
    const d = await docOf(g.f), p = await d.getPage(g.p + 1); if (!g.near || g.turn !== turn) return;
    const c = document.createElement('canvas'), v = p.getViewport({ scale: sc }); c.width = Math.round(v.width); c.height = Math.round(v.height); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${g.p + 1} of ${g.f.name}`);
    const t = g.task = p.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: v }); await t.promise; if (g.task === t) g.task = null;
    if (!g.near || g.turn !== turn) { c.width = 0; return; }
    if (g.cv) { g.cv.remove(); g.cv.width = 0; } g.cv = c; g.at = sc; g.e.prepend(c);
    if (!texts.has(okey(g))) { const w = await Detect.words(p, pdfjsLib, c); texts.set(okey(g), w); if (g.near) words(g); }
  } catch (e) { if (e && e.name === 'RenderingCancelledException') return; if (g.near && g.turn === turn && !g.cv) { const w = el('div', 'wait', 'This page could not be drawn.'); g.e.append(w); } }
}

function covers(g) {
  for (const n of [...g.e.children]) if (n !== g.cv) n.remove(); g.hid = []; g.tl = null;
  if (!g.f.an) { g.e.append(el('div', 'wait', g.f.state === 'bad' ? g.f.error : 'Covering the answers on this page')); return; }
  const L = el('div', 'layer'), C = coversOf(g), rows = new Map(); L._g = g;
  C.forEach((c, i) => {
    const fix = !S.edit && noteOf(g.f, c.item), mine = fix && !S.orig.has(rkey(g, c.item)), home = fix && homeOf(g.f, c.item);
    let on = S.shown.has(rkey(g, c.item)) && !S.edit; const name = nice(labelOf(g, c.item)), open = on;
    if (c.kind === 'ans' || !rows.has(c.item)) { const r = rows.get(c.item); if (!r || r.clue) rows.set(c.item, c.kind === 'clue' ? { y: c.qy || c.y, b: (c.qy || c.y) + 30, clue: true, name } : { y: c.y, b: c.y + c.h, name }); else { r.y = Math.min(r.y, c.y); r.b = Math.max(r.b, c.y + c.h); } }
    if (on && mine) { if (c.kind === 'ans' && home.c === c) { g.hid.push(c); L.append(card(g, c.item, fix, home, name)); return; } on = false; }      // the corrected answer shows, the printed one stays covered
    if (on) { if (c.kind === 'ans') { const s = el('div', 'shown'); place(s, c, g); L.append(s); } return; }
    g.hid.push(c); const clue = c.kind === 'clue' && c.text, b = el(clue && !S.edit ? 'div' : 'button', 'cv' + (clue ? ' clue' : '')); place(b, clue || S.edit ? c : { ...c, y: c.y - 0.7, h: c.h + 1.4 }, g); if (open && !clue) b.dataset.act = 'orig';
    if (clue) b.append(plain(c)); else { b.append(el('span', '', open ? 'Printed answer, covered' : name ? 'Reveal answer ' + name : 'Reveal answer')); }
    if (b.tagName === 'BUTTON') { b.type = 'button'; b.setAttribute('aria-label', S.edit ? `Cover for question ${name}` : `Reveal answer${name ? ' to question ' + name : ''}`); }
    b.dataset.i = i; if (S.edit && S.sel && S.sel.g === g && S.sel.i === i) { b.classList.add('sel'); handles(b); }
    L.append(b);
  });
  if (!S.edit) {
    for (const item of new Set([...C.filter(c => c.kind !== 'ans').map(c => c.item), ...spotsOn(g)])) {
      const h = homeOf(g.f, item), fix = noteOf(g.f, item), name = nice(labelOf(g, item)), on = S.shown.has(rkey(g, item)); if (!h || h.p !== g.p || h.kind === 'ans') continue;
      if (!rows.has(item)) rows.set(item, { y: h.c.y, b: h.c.y + 30, name, none: !fix });
      if (fix && on && !S.orig.has(rkey(g, item))) L.append(card(g, item, fix, h, name));
      else if (fix && !on && h.kind === 'empty') { const b = el('button', 'cv'); b.type = 'button'; b.dataset.item = item; b.setAttribute('aria-label', 'Reveal answer to question ' + name); b.append(el('span', '', 'Reveal answer ' + name)); place(b, h.c, g); L.append(b); }
    }
    margin(g, L, rows);
  }
  g.e.append(L); words(g);
  if (veiled(g) && !S.edit) {
    const v = el('div', 'veil'); v.append(el('p', '', flagsOf(g)[0] || 'This page needs a check.')); const b = el('button', '', 'Show this page'); b.type = 'button'; b.onclick = () => { S.shown.add('veil:' + okey(g)); covers(g); count(); }; v.append(b); g.e.append(v);
  }
}
/* the corrected answer, in the place of the printed one */
function card(g, item, n, home, name) {
  const b = el('div', 'fixed'), c = home.c, tag = tagOf(g.f, item, n), a = answerOf(g.f, item, n); b.dataset.item = item;
  if (home.kind === 'beside') { const x = Math.min(c.x + c.w + 8, g.w - 190); b.classList.add('beside'); b.style.left = pc(x / g.w); b.style.width = pc((g.w - x - 8) / g.w); b.style.top = pc(c.y / g.h); b.style.minHeight = pc(c.h / g.h); }
  else { place(b, { ...c, y: c.y - 0.7, h: c.h + 1.4 }, g); if (c.x * S.z + 230 > g.w * S.z) { b.style.left = 'auto'; b.style.right = pc((g.w - c.x - c.w) / g.w); } }
  const top = el('div', 'hd1'); top.append(el('span', 'tag', tag)); if (home.kind !== 'empty' && (printed(g.f, item) || home.kind === 'ans' || C2(g, item))) { const o = el('button', '', 'See printed answer'); o.type = 'button'; o.dataset.act = 'orig'; o.dataset.item = item; top.append(o); }
  b.append(top); if (a) b.append(el('p', 'a', a)); if (n.why) b.append(el('p', 'w', n.why)); return b;
}
const C2 = (g, item) => coversOf(g).some(c => c.item === item && c.kind === 'clue');
const pc = n => (n * 100).toFixed(3) + '%';
function place(e, c, g) { e.style.left = pc(c.x / g.w); e.style.top = pc(c.y / g.h); e.style.width = pc(c.w / g.w); e.style.height = pc(c.h / g.h); }
/* a choice that was marked by colour or bold: same words in plain type, on plain paper */
function plain(c) {
  const N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', `0 0 ${c.w} ${c.h}`); s.setAttribute('preserveAspectRatio', 'none');
  const r = document.createElementNS(N, 'rect'); r.setAttribute('width', c.w); r.setAttribute('height', c.h); r.setAttribute('fill', `rgb(${c.bg})`); s.append(r);
  for (const t of c.text) { const x = document.createElementNS(N, 'text'); x.setAttribute('x', t.x); x.setAttribute('y', t.y); x.setAttribute('font-size', t.h); x.setAttribute('font-family', 'Arial, Helvetica, sans-serif'); x.setAttribute('fill', `rgb(${c.fg})`); if (t.w) { x.setAttribute('textLength', t.w); x.setAttribute('lengthAdjust', 'spacingAndGlyphs'); } x.textContent = t.s; s.append(x); }
  return s;
}
/* the Show and Hide buttons in the right margin, one per question, never overlapping */
function margin(g, L, rows) {
  let low = -1; const R = [...rows].sort((a, b) => a[1].y - b[1].y);
  R.forEach(([item, r], k) => {
    const on = S.shown.has(rkey(g, item)), y = Math.max(r.y * S.z, low), room = (R[k + 1] ? R[k + 1][1].y * S.z : g.h * S.z) - y - 2, h = Math.max(22, Math.min(44, room, Math.max(22, (r.b - r.y) * S.z)));
    const b = el('button', 'tog' + (on ? ' on' : '') + (h < 34 ? ' slim' : '')); b.type = 'button'; b.append(document.createTextNode(on ? 'Hide' : 'Show')); if (r.name) b.append(el('small', '', r.name));
    b.style.top = pc(y / (g.h * S.z)); b.style.height = h + 'px'; b.dataset.item = item; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${on ? 'Hide' : 'Show'} answer${r.name ? ' to question ' + r.name : ''}`); L.append(b); low = y + h + 2;
    const more = (t, act, label) => { const e = el('button', 'tog more', t); e.type = 'button'; e.dataset.item = item; e.dataset.act = act; e.title = label; e.setAttribute('aria-label', label + (r.name ? ', question ' + r.name : '')); e.style.top = pc(low / (g.h * S.z)); e.style.height = '28px'; L.append(e); low += 30; };
    if (r.none) { b.textContent = 'Add'; if (r.name) b.append(el('small', '', r.name)); b.dataset.act = 'edit'; b.removeAttribute('aria-pressed'); b.title = 'No answer is printed here. Add one.'; b.setAttribute('aria-label', 'Add an answer' + (r.name ? ' to question ' + r.name : '')); }
    else if (on) { more('Edit', 'edit', noteOf(g.f, item) ? 'Edit my correction' : 'Correct this answer'); if (noteOf(g.f, item) && S.orig.has(rkey(g, item))) more('Mine', 'mine', 'Back to my corrected answer'); }
  });
}
function toggle(g, item) {
  const k = rkey(g, item); S.last = k; S.orig.delete(k); if (S.shown.has(k)) S.shown.delete(k); else S.shown.add(k);
  for (const q of S.flat) if (q.f === g.f && q.near && (coversOf(q).some(c => c.item === item) || (homeOf(g.f, item) || {}).p === q.p)) covers(q); count();
}
function hideAll() { S.last = null; S.shown.clear(); S.orig.clear(); if (!$('fixer').hidden) closeFixer(); for (const g of S.flat) if (g.near) covers(g); count(); toast('All answers are hidden.'); }
function count() { const n = [...S.shown].length; $('bHide').textContent = n ? `Hide all answers (${n})` : 'Hide all answers'; }

pagesEl.addEventListener('click', e => {
  if (S.edit) return; const b = e.target.closest('.tog,.cv,.fixed button'); if (!b) return tapped(e); const g = b.closest('.layer')._g;
  if (b.dataset.act) { const it = b.dataset.item || coversOf(g)[b.dataset.i].item, k = rkey(g, it); if (b.dataset.act === 'edit') return openFixer(g.f, it); if (b.dataset.act === 'orig') S.orig.add(k); else S.orig.delete(k); redraw(g.f, it); return; }
  const item = b.dataset.item || coversOf(g)[b.dataset.i].item; if (b.classList.contains('clue')) return; toggle(g, item);
  const t = b.closest('.pg') || g.e, f = [...g.e.querySelectorAll('.tog')].find(x => x.dataset.item === item); if (f && t) f.focus({ preventScroll: true });
});

/* ---------- selecting and highlighting, one box at a time ----------
   Real text lies invisibly over the page, grouped by box. Text under a closed cover is left out, so it can be neither selected nor copied.
   Highlights are kept per page as "file_h_page" -> {marks: [{c, r: [[x, y, w, h]], s}], t}, in PDF points. */
const texts = new Map(), hkey = g => g.f.id + '_h_' + g.p, INKS = [['yellow', '#ffe45c'], ['green', '#a6ec8e'], ['blue', '#9fd8ff'], ['pink', '#ffb3d1']];
const ruler = document.createElement('canvas').getContext('2d'); ruler.font = '100px Arial, Helvetica, sans-serif'; const wide = t => ruler.measureText(t).width || 1;
const lap = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h / (a.w * a.h || 1) : 0; };
const has = (c, x, y) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h;
/* which box a point is in: an answer area, the question beside it, or the stretch of page between two answers */
function boxAt(C, x, y) {
  let i = C.findIndex(c => c.kind === 'ans' && has(c, x, y)); if (i >= 0) return 'a' + i;
  let best = 1e9; C.forEach((c, k) => { if (c.kind !== 'ans' || c.h < 30 || y < c.y - 1 || y > c.y + c.h + 1) return; const d = x < c.x ? c.x - x : x - c.x - c.w; if (d < best) { best = d; i = k; } }); if (i >= 0) return (x < C[i].x ? 'l' : 'r') + i;
  const tops = new Set(); for (const c of C) if (x > c.x - 60 && x < c.x + c.w + 60) { const t = c.kind === 'clue' ? (c.qy || c.y) - 3 : c.y + c.h; if (t <= y) tops.add(Math.round(t)); } return 'p' + tops.size;
}
function words(g) {
  if (g.tl) { g.tl.remove(); g.tl = null; } for (const n of g.e.querySelectorAll('.hl')) n.remove(); g.runs = [];
  const W = texts.get(okey(g)), L = g.e.querySelector('.layer'); if (!W || !L || S.edit || veiled(g)) return;
  const C = coversOf(g), box = new Map(), tl = el('div', 'tl');
  const put = o => {
    const k = boxAt(C, o.x + o.w / 2, o.b - o.h * 0.35); if (!box.has(k)) { const d = el('div', 'bx'); d.dataset.box = k; box.set(k, { d, last: null }); tl.append(d); } const B = box.get(k);
    const t = el('span', '', o.s); t.style.left = pc(o.x / g.w); t.style.top = pc((o.b - o.h * 0.95) / g.h); t.style.setProperty('--h', o.h); t.style.transform = `scaleX(${(o.w / (wide(o.s) * o.h / 100)).toFixed(4)})`; B.d.append(t); g.runs.push({ ...o, k, n: t.firstChild });
  };
  for (const o of W) { const a = { x: o.x, y: o.b - o.h * 0.8, w: o.w, h: o.h }; if (!g.hid.some(c => lap(a, c) > 0.12)) put(o); }
  for (const c of g.hid) if (c.kind === 'clue' && c.text) for (const t of c.text) if (t.s.trim()) put({ s: t.s, x: c.x + t.x, b: c.y + t.y, h: t.h, w: t.w || wide(t.s) * t.h / 100 });      // a marked choice, in the plain words that show
  g.tl = tl; L.append(tl); inks(g);
}
const marksOf = g => (S.over.get(hkey(g)) || {}).marks || [];
const seenMark = (g, r) => !g.hid.some(c => c.kind === 'ans' && lap({ x: r[0], y: r[1], w: r[2], h: r[3] }, c) > 0.12);
function inks(g) {
  for (const n of g.e.querySelectorAll('.hl')) n.remove(); const M = marksOf(g); if (!M.length) return; const h = el('div', 'hl');
  for (const m of M) for (const r of m.r) if (seenMark(g, r)) { const i = el('i'); i.style.background = (INKS.find(k => k[0] === m.c) || INKS[0])[1]; place(i, { x: r[0], y: r[1], w: r[2], h: r[3] }, g); h.append(i); } g.e.append(h);
}
/* the letter nearest to a point, within one box */
function near(g, k, x, y) {
  let best = null, d = 1e9; for (const o of g.runs) { if (o.k !== k) continue; const dy = Math.max(0, o.b - o.h - y, y - o.b - o.h * 0.25), dx = Math.max(0, o.x - x, x - o.x - o.w), v = dy * 40 + dx; if (v < d) { d = v; best = o; } } if (!best) return null;
  const all = wide(best.s), want = (x - best.x) / best.w; let i = 0, gap = 1e9; for (let q = 0; q <= best.s.length; q++) { const e = Math.abs(wide0(best.s.slice(0, q)) / all - want); if (e < gap) { gap = e; i = q; } } return { o: best, i, d };
}
const wide0 = t => t ? ruler.measureText(t).width : 0;
/* what is selected now: lines in PDF points, and the words */
function picked() {
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const R = s.getRangeAt(0), of = n => n && (n.nodeType === 3 ? n.parentElement : n).closest('.bx');
  const bx = of(s.anchorNode) || of(R.startContainer) || of(R.endContainer), pg = bx && bx.closest('.pg'); if (!pg) return null; const g = pg._g, out = []; let text = '', last = null;
  for (const o of g.runs) {
    if (o.k !== bx.dataset.box || !R.intersectsNode(o.n)) continue; const a = R.startContainer === o.n ? R.startOffset : 0, b = R.endContainer === o.n ? R.endOffset : o.s.length, t = o.s.slice(a, b); if (!t.trim()) { if (t && text) text += ' '; continue; }
    const all = wide(o.s), x = o.x + o.w * wide0(o.s.slice(0, a)) / all, e = o.x + o.w * wide0(o.s.slice(0, b)) / all, y = o.b - o.h * 0.9, h = o.h * 1.16, same = last && Math.abs(last.b - o.b) < o.h * 0.5 && x - (last.r[0] + last.r[2]) < o.h * 1.5 && x > last.r[0] - 1;
    if (same) { const gap = x - last.r[0] - last.r[2]; if (gap > o.h * 0.12 && !/\s$/.test(text)) text += ' '; last.r[2] = Math.max(last.r[2], e - last.r[0]); } else { if (text) text = text.trimEnd() + '\n'; last = { b: o.b, r: [x, y, e - x, h] }; out.push(last.r); } text += t;
  }
  return out.length ? { g, r: out.map(r => r.map(n => +n.toFixed(1))), s: text.trim() } : null;
}
document.addEventListener('copy', e => { if (e.target.matches && e.target.matches('input,textarea')) return; const p = picked(); if (p) { e.clipboardData.setData('text/plain', p.s); e.preventDefault(); } });
/* take the given lines out of the marks already there */
function cut(M, lines) {
  return M.map(m => ({ ...m, r: m.r.flatMap(r => { let parts = [r]; for (const q of lines) parts = parts.flatMap(p => { const v = Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]); if (v < Math.min(p[3], q[3]) * 0.5 || q[0] >= p[0] + p[2] || q[0] + q[2] <= p[0]) return [p]; return [[p[0], p[1], q[0] - p[0], p[3]], [q[0] + q[2], p[1], p[0] + p[2] - q[0] - q[2], p[3]]].filter(z => z[2] > 1); }); return parts.map(p => p.map(n => +n.toFixed(1))); }) })).filter(m => m.r.length);
}
function setMarks(g, M, text) { const was = marksOf(g); keep(hkey(g), M.length ? { marks: M } : null); if (g.near) inks(g); if (text) toast(text, () => { keep(hkey(g), was.length ? { marks: was } : null); if (g.near) inks(g); }); }
/* the colours, under the selected words or a highlight that was tapped */
let pop = null, selT, drag = false; const unpop = () => { if (pop) pop.e.remove(); pop = null; };
function popup(g, lines, text, mark) {
  unpop(); const e = el('div', 'pop'), M = marksOf(g), clear = () => { getSelection().removeAllRanges(); unpop(); }; e.setAttribute('role', 'toolbar'); e.setAttribute('aria-label', 'Highlight');
  for (const [n, c] of INKS) { const b = el('button'); b.type = 'button'; b.title = b.ariaLabel = (mark ? 'Change to ' : 'Highlight in ') + n; b.style.setProperty('--c', c); if (mark) b.setAttribute('aria-pressed', mark.c === n); b.onclick = () => { setMarks(g, mark ? M.map(m => m === mark ? { ...m, c: n } : m) : [...cut(M, lines), { c: n, r: lines, s: text.slice(0, 2000) }]); clear(); }; e.append(b); }
  if (mark || JSON.stringify(cut(M, lines)) !== JSON.stringify(cut(M, []))) { const b = el('button', 'rm', 'Remove'); b.type = 'button'; b.onclick = () => { setMarks(g, mark ? M.filter(m => m !== mark) : cut(M, lines), 'Highlight removed.'); clear(); }; e.append(b); }
  e.onmousedown = v => v.preventDefault(); g.e.append(e); const a = lines[0], z = lines[lines.length - 1], R = g.e.getBoundingClientRect(), V = stage.getBoundingClientRect(), w = e.offsetWidth, h = e.offsetHeight; let y = (z[1] + z[3]) * S.z + 10; if (R.top + y + h > V.bottom - 6) y = Math.max(V.top - R.top + 6, a[1] * S.z - h - 10);
  e.style.left = Math.max(4, Math.min(g.w * S.z - w - 4, (z[0] + z[2] / 2) * S.z - w / 2)) + 'px'; e.style.top = y + 'px'; pop = { e, mark };
}
function offer() { const p = picked(); if (p) popup(p.g, p.r, p.s); else if (pop && !pop.mark) unpop(); }
document.addEventListener('selectionchange', () => { clearTimeout(selT); if (!drag) selT = setTimeout(offer, 350); });

/* a mouse or pencil selects here by position, so it stays in the box it started in; a finger uses the long press of the device */
let press = null, wait = 0, tap0 = null;
const spot = (g, e) => { const r = g.e.getBoundingClientRect(); return [(e.clientX - r.left) / S.z, (e.clientY - r.top) / S.z]; };
const free = e => !S.edit && e.target.closest('.pg') && !e.target.closest('button,.pop,.fixed,.veil,.wait');
pagesEl.addEventListener('mousedown', e => { if (e.button === 0 && free(e)) { e.preventDefault(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); } });
pagesEl.addEventListener('touchstart', e => { if (e.touches.length === 1 && e.touches[0].touchType === 'stylus' && free(e)) e.preventDefault(); }, { passive: false });
pagesEl.addEventListener('pointerdown', e => {
  if (e.target.closest('.pop')) return; press = null; const had = !!pop || !getSelection().isCollapsed; if (!S.edit && e.target.closest('.fixed') && !e.target.closest('button')) { press = { had }; unpop(); return; } if (e.button > 0 || !free(e)) return unpop();
  const g = e.target.closest('.pg')._g, [x, y] = spot(g, e), k = boxAt(coversOf(g), x, y); unpop(); press = { had, g, x, y };
  if (e.pointerType === 'touch') { pagesEl.classList.add('lock'); for (const b of pagesEl.querySelectorAll('.bx.me')) b.classList.remove('me'); if (g.tl) for (const b of g.tl.children) b.classList.toggle('me', b.dataset.box === k); return; }
  pagesEl.classList.remove('lock'); getSelection().removeAllRanges(); const a = g.runs && near(g, k, x, y), id = e.pointerId, from = [e.clientX, e.clientY]; press.mouse = true;
  const move = v => { if (v.pointerId !== id || !a || !g.tl) return; if (!drag && Math.hypot(v.clientX - from[0], v.clientY - from[1]) < 4) return; drag = true; const b = near(g, k, ...spot(g, v)); if (b) getSelection().setBaseAndExtent(a.o.n, a.i, b.o.n, b.i); };
  const up = v => {
    if (v.pointerId !== id) return; for (const [n, f] of [['pointermove', move], ['pointerup', up], ['pointercancel', up]]) removeEventListener(n, f); if (drag) { drag = false; tap0 = null; offer(); return; } if (v.type === 'pointercancel') return;
    const t = Date.now(); if (tap0 && t - tap0.t < 350 && Math.hypot(v.clientX - tap0.x, v.clientY - tap0.y) < 6) {      // twice: the word
      clearTimeout(wait); tap0 = null; if (!a || a.d > 4 || !g.tl) return; const s = a.o.s; let i = Math.min(a.i, s.length - 1), j = i; if (/\s/.test(s[i]) && i) j = --i; while (i > 0 && /\S/.test(s[i - 1])) i--; while (j < s.length && /\S/.test(s[j])) j++; getSelection().setBaseAndExtent(a.o.n, i, a.o.n, j); offer(); return;
    }
    tap0 = { t, x: v.clientX, y: v.clientY }; clearTimeout(wait); if (!had) { if (a && a.d < 4) wait = setTimeout(() => tapAt(g, x, y), 260); else tapAt(g, x, y); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
/* a tap in an open box closes it again; on a highlight it offers the colours */
function tapAt(g, x, y) {
  if (!g.near || S.edit) return; for (const m of [...marksOf(g)].reverse()) { const r = m.r.find(r => has({ x: r[0] - 1, y: r[1] - 1, w: r[2] + 2, h: r[3] + 2 }, x, y) && seenMark(g, r)); if (r) return popup(g, [r], '', m); }
  const c = coversOf(g).find(c => c.kind === 'ans' && has(c, x, y) && !g.hid.includes(c)); if (c && S.shown.has(rkey(g, c.item))) toggle(g, c.item);
}
function tapped(e) {
  const p = press; press = null; if (!p || p.mouse || p.had || !getSelection().isCollapsed) return; const f = e.target.closest('.fixed');
  if (f) toggle(f.closest('.layer')._g, f.dataset.item); else if (p.g) tapAt(p.g, p.x, p.y);
}

/* ---------- Enter opens the next box ---------- */
function inOrder(f) {
  const m = new Map(); if (!f || !f.an) return []; (f.pages || []).forEach((_, p) => { const g = { f, p }; for (const c of coversOf(g)) { const y = c.kind === 'clue' ? c.qy || c.y : c.y, o = m.get(c.item); if (!o) m.set(c.item, { item: c.item, p, y, b: c.y + c.h, x: c.x }); else if (o.p === p) { o.y = Math.min(o.y, y); o.b = Math.max(o.b, c.y + c.h); } } for (const k of spotsOn(g)) if (noteOf(f, k)) { const c = homeOf(f, k).c; m.set(k, { item: k, p, y: c.y, b: c.y + c.h, x: c.x }); } });
  return [...m.values()].sort((a, b) => a.p - b.p || a.y - b.y || a.x - b.x);
}
function openNext() {
  const f = S.files.find(f => f.id === S.tab), A = inOrder(f); if (!A.length) return; const V = stage.getBoundingClientRect(), pageOf = o => S.flat.find(g => g.p === o.p), top = o => pageOf(o).e.getBoundingClientRect().top - V.top + o.y * S.z, end = o => top(o) + (o.b - o.y) * S.z;
  let i = A.findIndex(o => f.id + ':' + o.item === S.last); if (i >= 0 && (end(A[i]) < 0 || top(A[i]) > V.height)) i = -1;      // scrolled away: go on from what is on the screen
  i = i >= 0 ? i + 1 : A.findIndex(o => top(o) > -12); while (i >= 0 && i < A.length && S.shown.has(f.id + ':' + A[i].item)) i++; if (i < 0 || i >= A.length) return toast('No more closed answers after this one.');
  const o = A[i], g = pageOf(o), n = A[i + 1], t = top(o), closed = veiled(g), shut = closed && t > -12 && t < V.height - 60;
  if (shut) { S.shown.add('veil:' + okey(g)); covers(g); count(); return toast('Page shown. Press Enter again to open the answer.'); }
  if (!closed) toggle(g, o.item); else toast('This page needs a check. Press Enter again to show it.');
  if (t < 0 || end(o) > V.height || (n && n.p === o.p && end(n) > V.height && t > 24)) stage.scrollBy({ top: t - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/* ---------- the correction editor: saves while you type ---------- */
let fx = null, fxT;
function openFixer(f, item) {
  if (fx) closeFixer(); const was = S.over.get(nkey(f, item)), q = numOf(f, item), pr = printed(f, item); fx = { f, item, was: was ? { ...was } : null };
  $('fxTitle').textContent = (pr || !was && homeOf(f, item) && homeOf(f, item).kind === 'ans' ? 'Correct' : was ? 'Edit' : 'Add') + ' the answer' + (q ? ' to question ' + q : '');
  $('fxWas').textContent = pr ? `Printed answer: ${pr}. It stays in the PDF and you can look at it any time.` : 'No answer letter is printed for this question.';
  $('fxAns').value = was && was.answer || ''; $('fxWhy').value = was && was.why || ''; $('fxState').textContent = 'Saves as you type.'; $('fxDel').hidden = !noteOf(f, item); $('fxUndo').disabled = true; letters(); $('fixer').hidden = false; $('fixer').style.translate = ''; $('fxAns').focus({ preventScroll: true });
  const c = document.querySelector(`.layer [data-item="${item}"]:not(.tog)`), P = $('fixer').getBoundingClientRect(); if (c && c.closest('.layer')._g.f === f) { const q = c.getBoundingClientRect(); if (q.top < P.bottom && q.bottom > P.top && q.right > P.left && q.left < P.right) $('stage').scrollTop -= P.bottom + 12 - q.top; }      // keep the answer in view
}
{ const h = $('fxTitle'); let from = null; h.onpointerdown = e => { const t = ($('fixer').style.translate || '0 0').split(' ').map(parseFloat); from = [e.clientX - t[0], e.clientY - (t[1] || 0)]; h.setPointerCapture(e.pointerId); }; h.onpointermove = e => { if (from) $('fixer').style.translate = `${e.clientX - from[0]}px ${e.clientY - from[1]}px`; }; h.onpointerup = h.onpointercancel = () => { from = null; }; }
function letters() { const v = $('fxAns').value.trim().toUpperCase(); for (const b of $('fxLetters').children) b.setAttribute('aria-pressed', v === b.textContent); }
function writeNote(f, item, answer, why) {
  const k = nkey(f, item), h = homeOf(f, item), has = answer || why; keep(k, has ? { answer, why, num: numOf(f, item), p: h ? h.p : 0 } : null);
  if (has) S.shown.add(f.id + ':' + item); else if (!homeOf(f, item) || homeOf(f, item).kind === 'empty') S.shown.delete(f.id + ':' + item); S.orig.delete(f.id + ':' + item); redraw(f, item); count(); drawNotes();
}
function saveFixer() {
  clearTimeout(fxT); fxT = 0; if (!fx) return; const a = $('fxAns').value.trim(), w = $('fxWhy').value.trim(), o = S.over.get(nkey(fx.f, fx.item)) || {}; if (a === (o.answer || '') && w === (o.why || '')) return;
  writeNote(fx.f, fx.item, a, w); $('fxState').textContent = a || w ? 'Saved.' : 'Empty, so the printed answer is used.'; $('fxDel').hidden = !(a || w); $('fxUndo').disabled = false;
}
function closeFixer() { saveFixer(); fx = null; $('fixer').hidden = true; }
const typed = () => { $('fxState').textContent = 'Saving\u2026'; clearTimeout(fxT); fxT = setTimeout(saveFixer, 400); letters(); };
$('fxAns').oninput = $('fxWhy').oninput = typed; $('fxLetters').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('fxAns').value = $('fxAns').value.trim().toUpperCase() === b.textContent ? '' : b.textContent; typed(); saveFixer(); };
$('fixer').onsubmit = e => { e.preventDefault(); closeFixer(); }; $('fixer').onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); closeFixer(); } };
$('fxUndo').onclick = () => { clearTimeout(fxT); const w = fx.was || {}; $('fxAns').value = w.answer || ''; $('fxWhy').value = w.why || ''; writeNote(fx.f, fx.item, w.answer || '', w.why || ''); letters(); $('fxState').textContent = 'Back to how it was when you opened this.'; $('fxUndo').disabled = true; $('fxDel').hidden = !noteOf(fx.f, fx.item); };
$('fxDel').onclick = () => { const { f, item } = fx; clearTimeout(fxT); fx = null; $('fixer').hidden = true; removeNote(f, item); };
function removeNote(f, item) { const k = nkey(f, item), was = S.over.get(k); if (!was) return; writeNote(f, item, '', ''); toast('Correction removed. The printed answer is used again.', () => { writeNote(f, item, was.answer || '', was.why || ''); toast('Correction restored.'); }); }
addEventListener('pagehide', saveFixer); document.addEventListener('visibilitychange', () => { if (document.hidden) saveFixer(); });

/* the list in the side panel never shows the answers themselves */
function drawNotes() {
  const here = S.files.find(f => f.id === S.tab), all = S.files.flatMap(f => notesIn(f).map(x => ({ ...x, p: (homeOf(f, x.item) || { p: x.n.p }).p, y: (homeOf(f, x.item) || { c: { y: 0 } }).c.y })).sort((a, b) => a.p - b.p || a.y - b.y)), n = here ? notesIn(here).length : 0;
  $('noteNote').textContent = all.length ? 'Your corrections are saved automatically. Answers are not shown in this list.' : 'No corrections yet. Show an answer, then use Edit beside it to correct it or add your own rationale.';
  $('bSave2').hidden = !here; $('bSave2').disabled = !n; $('saveNote').textContent = here ? n ? `${n} correction${n > 1 ? 's' : ''} in ${short(here)}. The download is a new file, and your original PDF is not changed.` : `There are no corrections in ${short(here)} yet.` : '';
  $('notes').replaceChildren(...all.map(x => {
    const li = el('li'), q = numOf(x.f, x.item) || x.n.num, b = el('button', 'go', q ? 'Question ' + q : 'Unnumbered question'), a = el('div', 'ac'), ed = el('button', 'tool', 'Edit'), rm = el('button', 'tool', 'Remove'); b.type = ed.type = rm.type = 'button';
    const go = () => { const h = homeOf(x.f, x.item); openTab(x.f.id, { p: x.p, y: h ? Math.max(0, h.c.y - 20) / x.f.pages[x.p][1] : 0 }); small(); }; b.onclick = go; ed.onclick = () => { go(); openFixer(x.f, x.item); }; rm.onclick = () => removeNote(x.f, x.item);
    li.append(b, el('p', 'why', `${short(x.f)}, page ${x.p + 1}. ${tagOf(x.f, x.item, x.n)}${x.n.why && tagOf(x.f, x.item, x.n) !== 'My rationale' ? ', with my rationale' : ''}.`)); a.append(ed, rm); li.append(a); return li;
  }));
}

/* ---------- the corrected PDF: always a new file ---------- */
let made = null, busy = false;
async function exportPDF() {
  const f = S.files.find(f => f.id === S.tab); if (!f || busy) return; if (fx) saveFixer(); const list = f.an ? notesIn(f) : [];
  if (!list.length) return toast(f.an ? 'This PDF has no corrections yet. Show an answer, then use Edit beside it.' : 'The answers in this PDF are still being found.');
  const say = (t, ready) => { $('svText').textContent = t; $('svGo').hidden = !ready; $('saver').hidden = false; }; busy = true; made = null; say('Making a corrected copy of ' + short(f));
  try {
    const notes = list.map(x => { const h = homeOf(f, x.item) || { p: Math.min(x.n.p || 0, f.pages.length - 1), c: { x: 20, y: 20, w: 200, h: 40 }, kind: 'beside' }; return { p: h.p, rect: { x: h.c.x, y: h.c.y, w: h.c.w, h: h.c.h }, beside: h.kind === 'beside', covers: f.pages.flatMap((_, p) => coversOf({ f, p }).filter(c => c.item === x.item && c.kind === 'ans').map(c => ({ p, x: c.x, y: c.y, w: c.w, h: c.h }))), num: numOf(f, x.item) || x.n.num || '', tag: tagOf(f, x.item, x.n), answer: tagOf(f, x.item, x.n) === 'My rationale' ? '' : x.n.answer || '', why: x.n.why || '', printed: printed(f, x.item), changed: changed(f, x.item, x.n) }; });
    if (!window.CorrectedPDF) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'export.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('library')); }; document.head.append(s); });
    const b = await blobOf(f); if (!b) throw new Error('missing'); const r = await CorrectedPDF.make(await b.arrayBuffer(), await docOf(f), notes, f.name, (i, n) => say(`Making a corrected copy of ${short(f)}: ${i + 1} of ${n}`));
    made = { name: f.name.replace(/ \(corrected\)$/, '') + ' (corrected).pdf', blob: new Blob([r.bytes], { type: 'application/pdf' }) };
    say(`${made.name} is ready, with ${list.length} correction${list.length > 1 ? 's' : ''}.${r.added ? ` ${r.added} did not fit on ${r.added > 1 ? 'their pages' : 'its page'} and ${r.added > 1 ? 'are' : 'is'} written out on a page added at the end.` : ''}`, true); $('svGo').focus({ preventScroll: true });
  } catch (e) { say(e && /encrypt/i.test(e.message || '') ? 'This PDF is protected, so a corrected copy cannot be made. Save it again without protection, then add that copy.' : 'The corrected copy could not be made. Check your connection and try again.'); }
  busy = false;
}
$('svGo').onclick = async () => {
  if (!made) return; const { name, blob } = made, done = t => { $('saver').hidden = true; made = null; toast(t); };
  if (window.claude && claude.use) {
    const d = await claude.use('downloads'); if (!d) return void ($('svText').textContent = 'Downloads are not available in this view. Open the page in a browser to save the file.');
    try { await d.save({ filename: name, data: blob }); done('Corrected PDF saved.'); } catch (e) { $('svText').textContent = e && e.code === 'declined' ? 'Not saved. The file is still ready.' : e && e.code === 'too_large' ? 'This file is too large to save from here.' : 'The file could not be saved here. Try again, or open the page in a browser.'; } return;
  }
  const file = new File([blob], name, { type: 'application/pdf' });      // on an iPad the share sheet has Save to Files
  if (navigator.maxTouchPoints > 1 && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return done('Corrected PDF shared.'); } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); done('Corrected PDF downloaded.');
};
$('svNo').onclick = () => { $('saver').hidden = true; made = null; }; $('bSave').onclick = $('bSave2').onclick = exportPDF;

/* ---------- zoom and position ---------- */
const fitZ = () => { const w = Math.max(1, ...S.flat.map(g => g.w)); return Math.max(0.3, Math.min(1.6, (stage.clientWidth - GUT) / w)); };
function anchor(cx, cy) {                        // the page point under a screen position
  let best = null; for (const g of S.flat) { const r = g.e.getBoundingClientRect(); if (cy <= r.bottom + 18) { best = { g, x: (cx - r.left) / r.width, y: (cy - r.top) / r.height, cx, cy }; break; } } return best;
}
let later;
function setZoom(z, a) {
  z = Math.max(0.3, Math.min(5, z)); S.z = z; pagesEl.style.setProperty('--z', z); $('zoomNo').textContent = Math.round(z * 100) + '%';
  if (a) { const r = a.g.e.getBoundingClientRect(); stage.scrollTop += r.top + a.y * r.height - a.cy; stage.scrollLeft += r.left + a.x * r.width - a.cx; }
  clearTimeout(later); later = setTimeout(() => { for (const g of S.flat) if (g.near) draw(g); remember(); }, 140);
}
const mid = () => { const r = stage.getBoundingClientRect(); return anchor(r.left + r.width / 2, r.top + r.height / 2); };
const zoomBy = k => { S.fit = false; setZoom(S.z * k, mid()); };
const topOf = () => { const r = stage.getBoundingClientRect(); return anchor(r.left + r.width / 2, r.top + 1); };
let hold = null, size = '';
function where() {
  const r = stage.getBoundingClientRect(), a = anchor(r.left + r.width / 2, r.top + Math.min(160, r.height / 3)); if (!a) return; S.cur = a.g.i;
  if (document.activeElement !== $('pageNo')) $('pageNo').value = a.g.i + 1; $('bPrev').disabled = a.g.i === 0; $('bNext').disabled = a.g.i === S.flat.length - 1;
  const t = topOf(); if (t) { hold = { id: t.g.f.id, p: t.g.p, y: t.y }; S.at[hold.id] = { p: hold.p, y: hold.y }; }
  let m = -1; const ref = (r.top + Math.min(160, r.height / 3) - a.g.e.getBoundingClientRect().top) / S.z; marks.forEach((k, i) => { if (k.p < a.g.p || k.p === a.g.p && k.y <= ref) m = i; }); current(Math.max(m, marks.length ? 0 : -1));
}
function goTo(h) { const g = S.flat.find(g => g.p === h.p); if (g) stage.scrollTop += g.e.getBoundingClientRect().top - stage.getBoundingClientRect().top + (h.y || 0) * g.h * S.z; }
function page(i) { const g = S.flat[Math.max(0, Math.min(S.flat.length - 1, i))]; if (!g) return; stage.scrollTop += g.e.getBoundingClientRect().top - stage.getBoundingClientRect().top - 8; where(); remember(); }
let tick = 0, still; stage.addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; where(); }); clearTimeout(still); still = setTimeout(remember, 400); }, { passive: true });
function remember() { try { localStorage.setItem('samplex-at', JSON.stringify({ tab: S.tab, at: S.at, side: S.side, z: S.z, fit: S.fit })); } catch (e) {} }
const sizes = new ResizeObserver(() => { const k = stage.clientWidth + 'x' + stage.clientHeight; if (k === size || !S.flat.length) { size = k; return; } size = k; const h = hold && { ...hold }; if (S.fit) setZoom(fitZ()); if (h) goTo(h); where(); });
sizes.observe(stage);

$('bPrev').onclick = () => page((S.cur || 0) - 1); $('bNext').onclick = () => page((S.cur || 0) + 1);
$('bIn').onclick = () => zoomBy(1.2); $('bOut').onclick = () => zoomBy(1 / 1.2);
$('bFit').onclick = () => { S.fit = true; setZoom(fitZ(), topOf()); };
$('pageNo').onchange = e => { const n = parseInt(e.target.value, 10); e.target.blur(); if (n) page(n - 1); else where(); };
$('pageNo').onfocus = e => e.target.select();
$('pageNo').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
$('bHide').onclick = hideAll;
stage.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); S.fit = false; setZoom(S.z * Math.exp(-e.deltaY * 0.01), anchor(e.clientX, e.clientY)); }, { passive: false });
let pinch = null; const two = t => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
stage.addEventListener('touchstart', e => { if (e.touches.length === 2 && S.flat.length) { const t = two(e.touches); pinch = { d: t.d, z: S.z, a: anchor(t.x, t.y) }; } }, { passive: true });
stage.addEventListener('touchmove', e => { if (!pinch || e.touches.length !== 2) return; e.preventDefault(); const t = two(e.touches); S.fit = false; if (pinch.a) { pinch.a.cx = t.x; pinch.a.cy = t.y; } setZoom(pinch.z * t.d / pinch.d, pinch.a); }, { passive: false });
stage.addEventListener('touchend', e => { if (e.touches.length < 2) pinch = null; });
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault());
document.addEventListener('keydown', e => {
  if (e.target.matches('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey || !S.flat.length) return; const k = e.key;
  if (k === 'Enter') { const t = e.target.closest('button,#saver,#fixer'); if (S.edit || t && (t.matches('#saver *,#fixer *') || t.matches(':focus-visible') && (!t.matches('.tog') || t.dataset.act))) return; e.preventDefault(); if (!e.repeat) openNext(); return; }
  if (k === 'Escape') { if (pop) { getSelection().removeAllRanges(); unpop(); } else if (S.edit) setEdit(false); else $('drawer').hidden = true; }
  else if (S.edit && S.sel && (k === 'Delete' || k === 'Backspace')) { e.preventDefault(); $('eDel').click(); }
  else if (k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); page(S.cur + 1); } else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); page(S.cur - 1); }
  else if (k === '+' || k === '=') zoomBy(1.2); else if (k === '-') zoomBy(1 / 1.2); else if (k === '0') $('bFit').click(); else if (k === 'h' || k === 'H') hideAll();
});

/* ---------- fixing covers by hand ---------- */
function setEdit(on) { if (on && fx) closeFixer(); S.edit = on; S.sel = null; setAdd(false); document.body.classList.toggle('editing', on); $('bEdit').setAttribute('aria-pressed', on); $('edit').hidden = !on; for (const g of S.flat) if (g.near) covers(g); bar(); }
function setAdd(on) { S.add = on; document.body.classList.toggle('adding', on); $('eAdd').setAttribute('aria-pressed', on); bar(); }
function change(g, fn) {                          // every correction keeps the page as it was, for Undo
  const k = okey(g), was = S.over.get(k); S.undo.push([k, was && was.covers ? JSON.parse(JSON.stringify(was)) : was ? { ...was } : null]); if (S.undo.length > 60) S.undo.shift();
  const o = { covers: JSON.parse(JSON.stringify(coversOf(g))), labels: { ...(was && was.labels) }, ok: !!(was && was.ok), t: Date.now() }; fn(o); keep(k, o); covers(g); bar();
}
const timers = {};
function keep(k, o) { if (o) { o.t = Date.now(); o.synced = false; S.over.set(k, o); local.set('over', k, o); } else { S.over.delete(k); local.del('over', k); } clearTimeout(timers[k]); timers[k] = setTimeout(() => sync.fix(k), 900); }
function bar() {
  const s = S.sel, c = s && coversOf(s.g)[s.i]; $('editSel').hidden = !c; $('eUndo').disabled = !S.undo.length;
  $('editHint').hidden = !!c; $('editHint').textContent = S.add ? 'Drag on the page to draw a cover.' : 'Tap a cover to move or resize it.'; if (!c) return;
  const sel = $('eItem'), ids = new Map(); for (const g of S.flat) if (g.f === s.g.f && Math.abs(g.p - s.g.p) <= 1) for (const x of coversOf(g)) if (!ids.has(x.item)) ids.set(x.item, labelOf(g, x.item) || 'no number');
  sel.replaceChildren(...[...ids].map(([v, t]) => new Option(nice(t) ? 'Question ' + t : 'Unnumbered (' + t + ')', v)), new Option('A new question', '+')); sel.value = c.item; $('eLabel').value = nice(labelOf(s.g, c.item));
}
const HD = [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]];
function handles(b) { for (const [n, x, y] of HD) { const h = el('i', 'hd'); h.dataset.h = n; h.style.left = `calc(${x * 100}% - 15px)`; h.style.top = `calc(${y * 100}% - 15px)`; h.style.cursor = n === 'nw' || n === 'se' ? 'nwse-resize' : 'nesw-resize'; b.append(h); } }
pagesEl.addEventListener('pointerdown', e => {
  if (!S.edit || e.button) return; const pg = e.target.closest('.pg'); if (!pg || !pg._g.f.an) return; const g = pg._g, r = pg.getBoundingClientRect(), pt = v => [(v.clientX - r.left) / S.z, (v.clientY - r.top) / S.z], [x0, y0] = pt(e);
  const follow = (move, end) => { const id = e.pointerId, m = v => v.pointerId === id && move(...pt(v)), u = v => { if (v.pointerId !== id) return; removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); end(); }; addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u); };
  if (S.add) {
    e.preventDefault(); const q = el('div', 'ghost'), c = { x: x0, y: y0, w: 0, h: 0 }; pg.querySelector('.layer').append(q);
    follow((x, y) => { x = Math.max(0, Math.min(g.w, x)); y = Math.max(0, Math.min(g.h, y)); c.x = Math.min(x0, x); c.y = Math.min(y0, y); c.w = Math.abs(x - x0); c.h = Math.abs(y - y0); place(q, c, g); }, () => {
      q.remove(); if (c.w < 6 || c.h < 6) return; setAdd(false);
      change(g, o => { const id = 'm' + Date.now().toString(36); o.labels[id] = 'p' + (g.p + 1) + '-new'; o.covers.push({ ...c, item: id, kind: 'ans' }); S.sel = { g, i: o.covers.length - 1 }; });
    }); return;
  }
  const b = e.target.closest('.cv'), old = S.sel; if (!b) { S.sel = null; if (old && old.g.near) covers(old.g); bar(); return; }
  e.preventDefault(); const i = +b.dataset.i, hd = e.target.closest('.hd'), at = { ...coversOf(g)[i] }, c = { ...at };
  if (!old || old.g !== g || old.i !== i) { S.sel = { g, i }; if (old && old.g !== g && old.g.near) covers(old.g); covers(g); bar(); }
  const box = () => g.e.querySelector(`.cv[data-i="${i}"]`); let moved = false;
  follow((x, y) => {
    const dx = x - x0, dy = y - y0; if (!moved && Math.hypot(dx, dy) * S.z < 4) return; moved = true;
    if (!hd) { c.x = Math.max(0, Math.min(g.w - at.w, at.x + dx)); c.y = Math.max(0, Math.min(g.h - at.h, at.y + dy)); }
    else { const n = hd.dataset.h; if (n[1] === 'w') { c.x = Math.max(0, Math.min(at.x + at.w - 5, at.x + dx)); c.w = at.x + at.w - c.x; } else c.w = Math.max(5, Math.min(g.w - at.x, at.w + dx)); if (n[0] === 'n') { c.y = Math.max(0, Math.min(at.y + at.h - 5, at.y + dy)); c.h = at.y + at.h - c.y; } else c.h = Math.max(5, Math.min(g.h - at.y, at.h + dy)); }
    place(box(), c, g);
  }, () => { if (moved) change(g, o => { Object.assign(o.covers[i], { x: c.x, y: c.y, w: c.w, h: c.h }); }); });
});
$('bEdit').onclick = () => setEdit(!S.edit); $('eDone').onclick = () => setEdit(false); $('eAdd').onclick = () => { if (S.sel) { const g = S.sel.g; S.sel = null; covers(g); } setAdd(!S.add); };
$('eDel').onclick = () => { const s = S.sel; if (!s) return; S.sel = null; change(s.g, o => o.covers.splice(s.i, 1)); };
$('eItem').onchange = e => { const s = S.sel, v = e.target.value; change(s.g, o => { let id = v; if (v === '+') { id = 'm' + Date.now().toString(36); o.labels[id] = 'p' + (s.g.p + 1) + '-new'; } o.covers[s.i].item = id; }); };
$('eLabel').onchange = e => { const s = S.sel, v = e.target.value.trim(); if (v) change(s.g, o => { o.labels[coversOf(s.g)[s.i].item] = v; }); };
$('eUndo').onclick = () => { const u = S.undo.pop(); if (!u) return; S.sel = null; keep(u[0], u[1]); const id = u[0].slice(0, u[0].lastIndexOf('_')); if (id !== S.tab) openTab(id, { p: +u[0].slice(u[0].lastIndexOf('_') + 1) }); refreshPage(u[0]); bar(); };
$('eReset').onclick = () => { const g = S.flat[S.cur || 0]; if (!g) return; const k = okey(g), was = S.over.get(k); if (!was) return toast(`Page ${g.i + 1} has no corrections.`); S.undo.push([k, JSON.parse(JSON.stringify(was))]); S.sel = null; keep(k, null); refreshPage(k); bar(); toast(`Page ${g.i + 1} is back to the automatic covers. Undo brings your corrections back.`); };

/* ---------- drawer ---------- */
function openDrawer(tab = 'files') { $('drawer').hidden = false; $('bFiles').setAttribute('aria-expanded', true); for (const [n, t, p] of [['files', 'tFiles', 'pFiles'], ['check', 'tCheck', 'pCheck'], ['notes', 'tNotes', 'pNotes']]) { $(p).hidden = n !== tab; $(t).setAttribute('aria-selected', n === tab); } if (tab === 'notes') drawNotes(); }
const closeDrawer = () => { $('drawer').hidden = true; $('bFiles').setAttribute('aria-expanded', false); };
$('bFiles').onclick = () => $('drawer').hidden ? openDrawer() : closeDrawer(); $('bClose').onclick = closeDrawer; $('tFiles').onclick = () => openDrawer(); $('tNotes').onclick = () => openDrawer('notes'); $('tCheck').onclick = $('bCheck').onclick = () => openDrawer('check');
const small = () => { if (innerWidth < 900) closeDrawer(); };
let sure = null;
function drawFiles() {
  $('files').replaceChildren(...S.files.map((f, i) => {
    const li = el('li'), n = el('button', 'nm', f.name), a = el('div', 'ac'); n.type = 'button'; n.onclick = () => { openTab(f.id); small(); };
    const q = f.an ? Object.keys(f.an.items).length : 0, info = f.state === 'bad' ? f.error : f.an ? `${f.pages.length} pages, ${q} questions covered` : f.pages ? `${f.pages.length} pages, finding the answers` : 'Waiting to open';
    li.append(n, el('p', 'in', info + (f.size > MAXSYNC ? '. Over 32 MB, so it stays on this device.' : f.syncError ? '. ' + f.syncError : '')));
    const act = (t, fn, off) => { const b = el('button', 'tool', t); b.type = 'button'; b.disabled = !!off; b.onclick = fn; a.append(b); };
    if (sure === f.id) { act('Remove file and its corrections', () => { sure = null; sync.remove(f); dropFile(f); }); act('Keep', () => { sure = null; drawFiles(); }); }
    else { act('Move up', () => move(i, -1), !i); act('Move down', () => move(i, 1), i === S.files.length - 1); act('Remove', () => { sure = f.id; drawFiles(); }); }
    li.append(a); return li;
  }));
}
function move(i, d) { const [f] = S.files.splice(i, 1); S.files.splice(i + d, 0, f); S.files.forEach((f, k) => { f.order = k + 1; saveFile(f); }); rebuild(); drawFiles(); sync.order(); }
function dropFile(f) { if (fx && fx.f === f) { clearTimeout(fxT); fx = null; $('fixer').hidden = true; } S.files = S.files.filter(x => x !== f); for (const k of [...S.over.keys()]) if (k.startsWith(f.id)) { S.over.delete(k); local.del('over', k); } for (const k of [...S.shown]) if (k.includes(f.id)) { S.shown.delete(k); S.orig.delete(k); } S.undo = S.undo.filter(u => !u[0].startsWith(f.id)); S.sel = null; local.del('files', f.id); local.del('blobs', f.id); if (docs.has(f.id)) { docs.get(f.id).then(d => d.destroy(), () => {}); docs.delete(f.id); } rebuild(); drawFiles(); count(); }
function checks() {
  const F = S.files.flatMap(f => (f.pages || []).map((_, p) => ({ f, p }))).filter(g => flagsOf(g).length), go = g => g.f.id === S.tab ? page(g.p) : openTab(g.f.id, { p: g.p }); $('bCheck').hidden = !F.length; $('checkNo').textContent = F.length;
  $('checkNote').textContent = F.length ? 'The answers on these pages could not be placed with certainty. Look at each page, correct the covers if needed, then mark it as checked.' : S.files.some(f => !f.an && f.state !== 'bad') ? 'Pages that need a look will be listed here once the files are read.' : 'Nothing to check. Every answer area was found.';
  $('checks').replaceChildren(...F.map(g => {
    const li = el('li'), n = el('button', 'go', `${short(g.f)}, page ${g.p + 1}`), a = el('div', 'ac'), ok = el('button', 'tool', 'Mark as checked'), fx = el('button', 'tool', 'Fix covers'); n.type = ok.type = fx.type = 'button';
    n.onclick = () => { go(g); small(); }; fx.onclick = () => { go(g); if (!S.edit) setEdit(true); small(); };
    ok.onclick = () => { const k = okey(g), o = S.over.get(k); keep(k, { ...(o || {}), ok: true }); refreshPage(k); };
    li.append(n, el('p', 'why', flagsOf(g).join(' '))); a.append(fx, ok); li.append(a); return li;
  }));
}

/* ---------- adding files ---------- */
for (const b of ['bAdd', 'bAdd0', 'bPlus']) $(b).onclick = () => $('pick').click();
$('pick').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); };
let over = 0; const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
addEventListener('dragenter', e => { if (hasFiles(e)) { over++; $('drop').hidden = false; } }); addEventListener('dragleave', e => { if (hasFiles(e) && --over <= 0) { over = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); over = 0; $('drop').hidden = true; addFiles(e.dataTransfer.files); });
let gone; function toast(t, undo) { const o = $('toast'); o.replaceChildren(el('span', '', t)); if (undo) { const b = el('button', '', 'Undo'); b.type = 'button'; b.onclick = () => { o.classList.remove('on'); undo(); }; o.append(b); } o.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => o.classList.remove('on'), undo ? 9000 : 3200); }

/* ---------- start: everything hidden, back at the page you were on ---------- */
(async () => {
  note(); await local.open();
  for (const [k, o] of await local.all('over')) S.over.set(k, o);
  let at = null; try { at = JSON.parse(localStorage.getItem('samplex-at')); } catch (e) {}
  if (at && at.fit === false && at.z) { S.fit = false; S.z = at.z; }
  for (const [, f] of await local.all('files')) { if (!f.an || f.an.version !== Detect.VERSION) f.an = null; S.files.push(f); }
  if (at) { S.side = at.side !== false; if (at.id) { S.tab = at.id; S.at[at.id] = { p: at.p, y: at.y }; } else { S.tab = at.tab; S.at = at.at || {}; } }
  S.files.sort((a, b) => a.order - b.order); rebuild(); if (!S.fit) { const k = S.tab && S.at[S.tab]; setZoom(S.z); if (k) goTo(k); where(); } drawFiles(); count();
  for (const f of S.files) if (!f.an) queue(f);
  sync.start();
})();
}
