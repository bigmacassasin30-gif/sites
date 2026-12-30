'use strict';
const HL_V = '2026-12-30b';
if (window.HL_LOCAL && document.documentElement.dataset.v !== HL_V) { // an old saved page with newer code: fetch the matching page once
  let tried = true; try { tried = sessionStorage.getItem('hl-v') === HL_V; sessionStorage.setItem('hl-v', HL_V) } catch {}
  if (!tried) { fetch(location.pathname, {cache: 'reload'}).catch(() => {}).finally(() => location.reload()); throw new Error('Updating the page') }
}
/* PDF highlighter
   Saved data (artifact database):
     docs/<docId>            {name, asset, thumb, size, pages, sizes:[{w,h,n}], added, opened, page, counts}
     docs/<docId>/pages/p<n> {marks:{<markId>: mark | null}}   null = erased
     settings/key            {names:[7 strings], colors:[7 hex or null]}  what each color means and looks like
   mark: {t:type, c:color 0-6, w:width 0-2, r:[{x,y,X,Y}] or p:[x*10,y*10,…], s:text, n:note, k:created}
   Coordinates are in PDF points from the top left of the page as displayed. */
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const COLORS = [
  {n: 'Yellow', h: '#ffe83a', l: '#d69a00'}, {n: 'Green', h: '#93ee8c', l: '#1d9a3c'},
  {n: 'Blue', h: '#93dbff', l: '#1273d1'}, {n: 'Pink', h: '#ffa3d0', l: '#d8175f'},
  {n: 'Orange', h: '#ffc170', l: '#e2620a'}, {n: 'Purple', h: '#d2b6ff', l: '#7437dc'},
  {n: 'Black', h: '#d6d6d6', l: '#1c1c1c'}];
const BASE = COLORS.map(c => ({...c}));
const SWATCHES = ['#ffe83a', '#d3f26b', '#93ee8c', '#8ff0cf', '#7fe5ea', '#93dbff', '#b3c0ff', '#d2b6ff', '#ffa3d0', '#ff9f9f', '#ffb59a', '#ffc170', '#e6cfa8', '#d6d6d6'];
const isHex = h => /^#[0-9a-f]{6}$/i.test(h || '');
// any color works: the highlight is lightened until text stays readable under it, the line color darkened until it shows on white
function shades(hex) {
  hex = hex.toLowerCase(); const same = BASE.find(b => b.h === hex); if (same) return {...same, p: hex};
  const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), M = Math.max(...v), m = Math.min(...v), D = M - m, L = (M + m) / 2, S = D ? D / (1 - Math.abs(2 * L - 1)) : 0;
  const H = !D ? 0 : 60 * (M === v[0] ? ((v[1] - v[2]) / D + 6) % 6 : M === v[1] ? (v[2] - v[0]) / D + 2 : (v[0] - v[1]) / D + 4);
  const rgb = (s, l) => [0, 8, 4].map(n => { const k = (n + H / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)) }), lum = c => { const [a, b, d] = c.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * a + .7152 * b + .0722 * d };
  const out = c => '#' + c.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''), gray = S < .12;
  let hl = L, ln = gray ? Math.min(L, .15) : L; const ls = gray ? 0 : Math.max(S, .7);
  while (hl < .93 && lum(rgb(S, hl)) < .52) hl += .01; while (ln > .05 && lum(rgb(ls, ln)) > .27) ln -= .01;
  const n = gray ? (L < .3 ? 'Black' : 'Gray') : H < 14 || H >= 345 ? 'Red' : H < 42 ? 'Orange' : H < 66 ? 'Yellow' : H < 95 ? 'Lime' : H < 160 ? 'Green' : H < 192 ? 'Teal' : H < 250 ? 'Blue' : H < 292 ? 'Purple' : 'Pink';
  return {n, h: out(rgb(S, hl)), l: out(rgb(ls, ln)), p: hex};
}
const letter = '<path d="M7 19 14 4l7 15M9.500 14h9" transform="translate(0 1)"/>';
const TOOLS = {
  read: ['Read and select', '<path d="M6 4l5 16 2.500-6.500L20 11z"/>', 'V'],
  hl: ['Highlight', '<rect x="2" y="8" width="24" height="11" rx="2" fill="var(--c)" stroke="none"/>' + letter, 'H'],
  ul: ['Underline', letter + '<path d="M4 25h20" stroke="var(--l)" stroke-width="3"/>', 'U'],
  sq: ['Wavy underline', letter + '<path d="M3 25q2.750-4 5.500 0t5.500 0 5.500 0 5.500 0" stroke="var(--l)" stroke-width="2.500"/>', 'W'],
  st: ['Strikethrough', letter + '<path d="M3 13h22" stroke="var(--l)" stroke-width="3"/>', 'S'],
  bx: ['Box text', '<rect x="2.500" y="2" width="23" height="23" rx="3" stroke="var(--l)" stroke-width="2.500"/>' + letter, 'B'],
  brush: ['Marker', '<path d="M4 22C9 10 13 25 24 8" stroke="var(--c)" stroke-width="9"/><path d="M4 22C9 10 13 25 24 8" stroke-width="1.200"/>', 'M'],
  pen: ['Pen', '<path d="M5 23l2-6L19 5l4 4-12 12z"/><path d="M4 26h12" stroke="var(--l)" stroke-width="2.500"/>', 'P'],
  area: ['Shade area', '<rect x="4" y="6" width="20" height="16" rx="2" fill="var(--c)" stroke-dasharray="4 3.500"/>', 'A'],
  note: ['Note', '<path d="M5 5h18v12l-6 6H5z" fill="var(--c)"/><path d="M17 23v-6h6"/>', 'N'],
  erase: ['Eraser', '<path d="M10 23l-6-6L16 5l8 8-10 10zM10 11l8 8M10 24h14"/>', 'E']};
const TEXT = new Set(['hl', 'ul', 'sq', 'st', 'bx']);
const LINE = [1.1, 1.9, 3], BRUSH = [8, 14, 24], PEN = [1, 2, 3.6];
const num = v => +v || 0, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wait = ms => new Promise(r => setTimeout(r, ms));
const local = {get(k, d) { try { return JSON.parse(localStorage.getItem('hl-' + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem('hl-' + k, JSON.stringify(v)) } catch {} }};
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('');
const okId = s => /^[\w-]+$/.test(s || '');
const lib = pdfjsLib;
const LOCAL = !!window.HL_LOCAL, MAX_MB = LOCAL ? 100 : 32; // LOCAL: the public website, where files stay in the visitor's browser
lib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
const loadPdf = data => lib.getDocument({data, isEvalSupported: false}).promise;

let db = null, assets = null, downloads = null, library = [], names = COLORS.map(c => c.n);
const saveKey = () => db.doc('settings/key').set({names: [...names], colors: COLORS.map(c => c.p || null)});
function useColor(i, hex) { const old = COLORS[i].n; delete COLORS[i].p; Object.assign(COLORS[i], isHex(hex) ? shades(hex) : BASE[i]); if (COLORS[i].p === BASE[i].h) delete COLORS[i].p; if (names[i] === old) names[i] = COLORS[i].n }
let toastT;
function toast(t, ms = 3800) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms) }
function ask(title, text, yes, {bad, value} = {}) {
  const d = $('dlg');
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}${value != null ? `<input id="dlgV" aria-label="${esc(title)}" value="${esc(value)}">` : ''}<div><button class="btn" value="" type="button" id="dlgN">Cancel</button><button class="btn ${bad ? 'bad' : 'main'}" value="y">${esc(yes)}</button></div></form>`;
  $('dlgN').onclick = () => d.close('');
  d.returnValue = ''; d.showModal();
  return new Promise(r => d.onclose = () => r(d.returnValue === 'y' ? (value != null ? $('dlgV').value.trim() : true) : null));
}

/* ---------- saving marks: one queue per page document, kept in localStorage until confirmed ---------- */
const sessions = new Map();
const backup = local.get('pending', {});
class Session {
  constructor(id) {
    this.id = id; this.remote = {}; this.pend = {}; this.fly = {}; this.has = new Set(); this.ready = false; this.failed = false;
    for (const [p, m] of Object.entries(backup[id] || {})) this.pend[p] = {...m};
    sessions.set(id, this);
    this.off = db.collection(`docs/${id}/pages`).onSnapshot(s => {
      for (const c of s.docChanges()) {
        const p = +c.doc.id.slice(1);
        if (c.type === 'removed') { delete this.remote[p]; this.has.delete(p) } else { this.remote[p] = {...(c.doc.data().marks || {})}; this.has.add(p) }
        this.onpage?.(p);
      }
      if (!s.metadata.fromCache && !this.ready) { this.ready = true; for (const p in this.pend) this.flush(+p) }
      this.status();
    }, () => { this.failed = true; this.status() });
  }
  marks(p) {
    const all = {...this.remote[p], ...this.fly[p], ...this.pend[p]}, out = [];
    for (const id in all) if (all[id]) out.push([id, all[id]]);
    return out.sort((a, b) => num(a[1].k) - num(b[1].k));
  }
  pages() { return [...new Set([...Object.keys(this.remote), ...Object.keys(this.fly), ...Object.keys(this.pend)].map(Number))].sort((a, b) => a - b) }
  put(p, id, mark) { (this.pend[p] ??= {})[id] = mark; this.save(); clearTimeout(this['t' + p]); this['t' + p] = setTimeout(() => this.flush(p), 350); this.status() }
  save() {
    const o = {}; for (const src of [this.fly, this.pend]) for (const p in src) if (Object.keys(src[p]).length) o[p] = {...o[p], ...src[p]};
    if (Object.keys(o).length) backup[this.id] = o; else delete backup[this.id];
    local.set('pending', backup);
  }
  busy() { return !!backup[this.id] }
  async flush(p) {
    if (!this.ready || this.fly[p] || !this.pend[p] || !Object.keys(this.pend[p]).length) return;
    const f = this.fly[p] = this.pend[p]; delete this.pend[p];
    const ref = db.doc(`docs/${this.id}/pages/p${p}`);
    let ok = false;
    try { await (this.has.has(p) ? ref.update({marks: f}) : ref.set({marks: f})); ok = true } catch (e) { this.err = e?.code }
    delete this.fly[p];
    if (ok) { this.failed = false; this.has.add(p); this.remote[p] = {...this.remote[p], ...f} } else { this.pend[p] = {...f, ...this.pend[p]}; this.failed = true }
    this.save(); this.status();
    if (this.pend[p]) setTimeout(() => this.flush(p), ok ? 50 : 6000);
    else if (this.closed && !this.busy()) this.end();
  }
  status() {
    if (cur?.s !== this) return;
    const el = $('sync');
    el.className = this.failed ? 'bad' : '';
    el.textContent = this.failed ? (this.err === 'quota_exceeded' ? 'Storage full' : 'Not saved yet') : this.busy() ? 'Saving…' : 'Saved';
  }
  close() { this.closed = true; this.onpage = null; for (const p in this.pend) this.flush(+p); if (!this.busy()) this.end() }
  end() { this.off(); sessions.delete(this.id) }
}
const metaChain = {};
const saveMeta = (id, o) => metaChain[id] = (metaChain[id] || Promise.resolve()).then(() => db.doc('docs/' + id).update(o)).catch(() => {});

/* ---------- library ---------- */
function drawLibrary() {
  const q = $('q').value.trim().toLowerCase();
  $('wait').hidden = true; $('shelfH').hidden = !library.length; $('q').hidden = library.length < 5;
  $('drop').hidden = !!library.length || !assets;
  $('cards').innerHTML = library.filter(d => !q || d.name.toLowerCase().includes(q)).map(d => {
    const c = COLORS.map((_, i) => num(d.counts?.[i])), n = c.reduce((a, b) => a + b, 0);
    return `<li><button class="open" data-open="${esc(d.id)}"><span class="cover">${okId(d.thumb) ? `<img alt="" loading="lazy" ${LOCAL ? `data-th="${d.thumb}"` : `src="/_blob/${d.thumb}"`}>` : '<svg viewBox="0 0 80 300" style="--c:#ffe53d"><use href="#marker"/></svg>'}</span>
<span class="mix">${c.map((v, i) => v ? `<i style="flex:${v};background:${COLORS[i].h}"></i>` : '').join('')}</span><b>${esc(d.name)}</b><small>Page ${num(d.page) || 1} of ${num(d.pages)}${n ? `, ${n} mark${n > 1 ? 's' : ''}` : ''}</small></button>
<button class="more" data-more="${esc(d.id)}" aria-label="Options for ${esc(d.name)}">⋯</button></li>`}).join('');
  if (LOCAL) { $('bakAll').hidden = !library.length; for (const i of document.querySelectorAll('[data-th]')) thumb(i.dataset.th).then(u => { if (u) i.src = u }) }
}
const thumbs = {}, thumb = id => thumbs[id] ||= assets.open(id).then(f => URL.createObjectURL(new Blob([f.buf], {type: 'image/jpeg'}))).catch(() => null);
async function showRoom() {
  try {
    const {usage: u} = await assets.list(), mb = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.round(b / 1e6) + ' MB';
    $('room').textContent = LOCAL ? `${mb(u.bytes)} used on this device` : `${mb(u.bytes)} of ${mb(u.maxBytes)} used`; $('room').hidden = !u.bytes;
  } catch {}
}
const busy = (t, f) => { $('busy').hidden = !t; $('busyT').textContent = t || ''; $('busyB').style.width = (f || 0) * 100 + '%' };
async function ingest(f, from) { // from: a backup's {id, name, page, marks}
  let pdf;
  try {
    busy(`Reading ${f.name}`, .1);
    pdf = await loadPdf(await f.arrayBuffer());
    const sizes = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const v = (await pdf.getPage(i)).getViewport({scale: 1}), w = Math.round(v.width * 10) / 10, h = Math.round(v.height * 10) / 10, l = sizes.at(-1);
      if (l && l.w === w && l.h === h) l.n++; else sizes.push({w, h, n: 1});
      if (i % 20 === 0) busy(`Reading ${f.name}`, .1 + .3 * i / pdf.numPages);
    }
    busy(`Saving ${f.name}`, .5);
    const p1 = await pdf.getPage(1), v = p1.getViewport({scale: 360 / p1.getViewport({scale: 1}).width}), c = document.createElement('canvas');
    c.width = v.width; c.height = Math.min(v.height, 720);
    await p1.render({canvasContext: c.getContext('2d'), viewport: v}).promise;
    const jpg = await new Promise(r => c.toBlob(r, 'image/jpeg', .8));
    const up = await assets.upload(f, {type: 'application/pdf'});
    busy(`Saving ${f.name}`, .9);
    const th = await assets.upload(jpg, {type: 'image/jpeg'}).catch(() => null), id = from?.id || 'd' + newId();
    const counts = from ? await putMarks(id, from.marks, pdf.numPages) : {};
    await db.doc('docs/' + id).set({name: from?.name || f.name.replace(/\.pdf$/i, ''), asset: up.id, thumb: th?.id || '', size: f.size, pages: pdf.numPages, sizes, added: Date.now(), opened: Date.now(), page: clamp(num(from?.page) || 1, 1, pdf.numPages), counts});
    return id;
  } catch (e) {
    toast(e?.name === 'PasswordException' ? `${f.name} needs a password. Save a copy without one, then add that.` : e?.code === 'quota_or_state' || e?.code === 'quota_exceeded' ? 'Storage is full. Delete a PDF you no longer need, then try again.' : e?.name === 'InvalidPDFException' ? `${f.name} is damaged or not a real PDF.` : `${f.name} could not be added. ${e?.message || ''}`, 7000);
  } finally { pdf?.destroy() }
}
async function addFiles(files) {
  if (!db || !assets) return toast('Your library is still opening. Try again in a moment.');
  let last;
  for (const f of files) {
    if (LOCAL && /\.hlbackup$/i.test(f.name)) { await openBackup(f); continue }
    if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { toast(`${f.name} is not a PDF.`); continue }
    if (f.size > MAX_MB * 1048576) { toast(`${f.name} is ${Math.round(f.size / 1048576)} MB. The limit is ${MAX_MB} MB, so split or compress it first.`, 7000); continue }
    last = await ingest(f);
  }
  busy(); showRoom();
  if (last && files.length === 1) { for (let i = 0; i < 20 && !library.some(d => d.id === last); i++) await wait(100); go(last) }
}

/* backups (public website): one .hlbackup file, a zip holding the PDFs and marks.json */
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.body.append(s) });
const TYPES = new Set(['hl', 'ul', 'sq', 'st', 'bx', 'brush', 'pen', 'area', 'note']);
async function putMarks(id, marks, pages) { // adds a backup's marks to what is here; the same mark in both takes the backup's version
  const counts = {}; for (let i = 0; i < 7; i++) counts[i] = 0;
  const have = await db.collection(`docs/${id}/pages`).get(), all = {};
  for (const d of have.docs) all[d.id.slice(1)] = {...d.data().marks};
  for (const [p, list] of Object.entries(marks && typeof marks === 'object' ? marks : {})) {
    if (!/^\d+$/.test(p) || +p < 1 || +p > pages || !list || typeof list !== 'object') continue;
    const clean = {};
    for (const [k, m] of Object.entries(list)) if (okId(k)) { if (m === null) clean[k] = null; else if (m && TYPES.has(m.t)) { const q = keep({...m, s: String(m.s || ''), n: String(m.n || '')}); if (q.p) q.p = q.p.map(num); clean[k] = q } }
    all[p] = {...all[p], ...clean};
    await db.doc(`docs/${id}/pages/p${+p}`).set({marks: all[p]});
  }
  for (const p in all) for (const m of Object.values(all[p])) if (m) counts[num(m.c)] = num(counts[num(m.c)]) + 1;
  return counts;
}
async function saveBackup(list) {
  toast('Preparing the backup…', 60000);
  try {
    if (!window.fflate) await script('lib/fflate.js');
    const files = {}, out = {app: 'pdf-highlighter', version: 1, saved: new Date().toISOString(), names, colors: COLORS.map(c => c.p || null), docs: []};
    for (const d of list) {
      files[`${d.id}.pdf`] = new Uint8Array((await assets.open(d.asset)).buf); const marks = {};
      for (const p of (await db.collection(`docs/${d.id}/pages`).get()).docs) marks[p.id.slice(1)] = p.data().marks || {};
      out.docs.push({id: d.id, name: d.name, page: num(d.page), marks});
    }
    files['marks.json'] = new TextEncoder().encode(JSON.stringify(out));
    const data = new Blob([fflate.zipSync(files, {level: 0})], {type: 'application/octet-stream'}), t = new Date(), day = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    await downloads.save({filename: (list.length === 1 ? list[0].name.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').trim() : 'All PDFs') + ` ${day}.hlbackup`, data});
    toast('Backup saved to your downloads. Open it on another device to continue there.', 5000);
  } catch (e) { console.error(e); toast('The backup could not be made. Try one PDF at a time from its ⋯ menu.', 6000) }
}
async function openBackup(f) {
  busy(`Opening ${f.name}`, .1); let n = 0;
  try {
    if (!window.fflate) await script('lib/fflate.js');
    const z = fflate.unzipSync(new Uint8Array(await f.arrayBuffer())), b = JSON.parse(new TextDecoder().decode(z['marks.json']));
    if (b.app !== 'pdf-highlighter' || !Array.isArray(b.docs)) throw Error('format');
    if (Array.isArray(b.names) && names.every((x, i) => x === COLORS[i].n)) await db.doc('settings/key').set({names: COLORS.map((c, i) => String(b.names[i] || c.n).slice(0, 40)), colors: COLORS.map((c, i) => c.p || (Array.isArray(b.colors) && isHex(b.colors[i]) ? b.colors[i] : null))});
    for (const d of b.docs) {
      if (!/^d\w{6,30}$/.test(d?.id) || !z[d.id + '.pdf']) continue;
      const name = String(d.name || 'Untitled').slice(0, 200), old = library.find(x => x.id === d.id);
      if (old) { const counts = await putMarks(d.id, d.marks, old.pages); await saveMeta(d.id, {counts, page: clamp(num(d.page) || 1, 1, old.pages), opened: Date.now()}); n++ }
      else if (await ingest(new File([z[d.id + '.pdf']], name + '.pdf', {type: 'application/pdf'}), {id: d.id, name, page: d.page, marks: d.marks})) n++;
    }
    toast(n === 1 ? 'Backup opened: 1 PDF is up to date here.' : `Backup opened: ${n} PDFs are up to date here.`, 5000);
  } catch (e) { console.error(e); toast(`${f.name} is not a backup from this app, or it is damaged.`, 6000) }
  busy(); showRoom();
}
async function libraryMenu(btn, id) {
  const d = library.find(x => x.id === id); if (!d) return;
  openMenu(btn, `${LOCAL ? '<button data-a="bak">Save a backup</button>' : ''}<button data-a="ren">Rename</button><button data-a="del">Delete</button>`, async a => {
    closeMenu();
    if (a === 'bak') return saveBackup([d]);
    if (a === 'ren') { const v = await ask('Rename', '', 'Save', {value: d.name}); if (v) saveMeta(id, {name: v}) }
    else if (await ask(`Delete “${d.name}”?`, `The PDF and every mark on it are removed from ${LOCAL ? 'this device' : 'all your devices'}. This cannot be undone.`, 'Delete', {bad: true})) {
      try {
        const pages = await db.collection(`docs/${id}/pages`).get();
        await db.doc('docs/' + id).delete();
        for (const p of pages.docs) await db.doc(`docs/${id}/pages/${p.id}`).delete();
        for (const a of [d.asset, d.thumb]) if (a) await assets?.delete(a).catch(() => {});
        showRoom();
      } catch { toast('It could not be deleted completely. Check your connection and try again.') }
    }
  });
}

/* ---------- reader ---------- */
let cur = null, zoom = 1, tool = 'read', color = 0, width = 1, fingers = local.get('fingers', null);
let undo = [], redo = [], sel = null;
const stage = $('stage'), pagesEl = $('pages');

async function openDoc(id, at) {
  const d = library.find(x => x.id === id);
  if (!d) { toast('That PDF is no longer in your library.'); return go('') }
  if (cur) closeDoc();
  const me = cur = {id, d, sheets: [], words: [], wordP: [], text: [], drawn: new Map(), page: 1, s: sessions.get(id) || new Session(id)};
  me.s.closed = false; undo = []; redo = [];
  $('lib').hidden = true; $('reader').hidden = false; $('name').textContent = d.name; $('pgT').textContent = '/ ' + num(d.pages);
  document.title = d.name;
  $('load').hidden = false; $('loadT').textContent = 'Opening the PDF'; $('loadB').style.width = '4%';
  pagesEl.innerHTML = ''; me.s.status(); drawTools();
  try {
    if (LOCAL) me.pdf = await loadPdf(new Uint8Array((await assets.open(d.asset)).buf));
    else {
    const res = await fetch('/_blob/' + d.asset); if (!res.ok) throw Error('missing');
    const rd = res.body.getReader(), buf = new Uint8Array(num(d.size)); let n = 0, extra = null;
    for (;;) { const {done, value} = await rd.read(); if (done) break; if (cur !== me) return rd.cancel(); if (n + value.length > buf.length) { extra = value; break } buf.set(value, n); n += value.length; $('loadB').style.width = 4 + 86 * n / buf.length + '%' }
    if (extra) throw Error('size');
    me.pdf = await loadPdf(buf.subarray(0, n));
    }
  } catch (e) { if (cur === me) { $('loadT').textContent = LOCAL ? 'This PDF could not be loaded. It may have been cleared from this browser; open a backup to bring it back.' : 'This PDF could not be loaded. Check your connection, then go back and open it again.' } return }
  if (cur !== me) return me.pdf.destroy();
  let html = '', p = 0;
  for (const s of d.sizes) for (let i = 0; i < s.n; i++) html += `<div class="sheet" data-p="${++p}" style="--w:${num(s.w)};--h:${num(s.h)}"><div class="txt"></div><svg class="hl" viewBox="0 0 ${num(s.w)} ${num(s.h)}"></svg><svg class="ov" viewBox="0 0 ${num(s.w)} ${num(s.h)}"></svg></div>`;
  pagesEl.innerHTML = html; me.sheets = [null, ...pagesEl.children];
  $('load').hidden = true;
  me.s.onpage = p => { drawMarks(p); panelSoon() };
  for (const p of me.s.pages()) drawMarks(p);
  me.page = clamp(num(at?.page || d.page) || 1, 1, d.pages);
  setZoom(at?.zoom || fitWidth() * clamp(num(local.get('rel', 1)) || 1, .3, 4)); jump(me.page, at?.dy);
  saveMeta(id, {opened: Date.now()}); fillPanel(); stage.focus({preventScroll: true}); allText(me);
}
function closeDoc() {
  stopMove(); $('cust').close();
  $('paste').close();
  const c = cur; if (!c) return;
  closePop(); closeMenu(); clearSel(); sendMeta(); cur = null;
  for (const r of c.drawn.values()) r.task?.cancel?.();
  c.pdf?.destroy(); c.s.close(); pagesEl.innerHTML = ''; document.title = 'PDF highlighter';
}
let metaT;
function sendMeta() {
  clearTimeout(metaT); if (!cur?.pdf) return;
  const counts = {}; for (const p of cur.s.pages()) for (const [, m] of cur.s.marks(p)) counts[num(m.c)] = num(counts[num(m.c)]) + 1;
  for (let i = 0; i < 7; i++) counts[i] = num(counts[i]);
  const key = cur.page + JSON.stringify(counts); if (key === cur.metaKey) return; cur.metaKey = key;
  if (cur.s.ready) saveMeta(cur.id, {page: cur.page, counts});
}
const metaSoon = () => { clearTimeout(metaT); metaT = setTimeout(sendMeta, 2500) };
const go = id => { const h = id ? '#' + id : ''; if (location.hash !== h) { history.pushState(null, '', h || location.pathname + location.search) } route() };
function route(at) {
  const id = location.hash.slice(1);
  if (/^d\w{6,}$/.test(id) && db) { if (cur?.id !== id) openDoc(id, at) }
  else { closeDoc(); $('reader').hidden = true; $('lib').hidden = false; if (db) drawLibrary() }
}

/* zoom and scrolling */
const fitWidth = () => { const s = cur.sheets[cur.page].style, w = +s.getPropertyValue('--w'), h = +s.getPropertyValue('--h'); return Math.min(stage.clientWidth - 32, w > h ? 1400 : 940) / w };
const centre = () => { stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2 };
// zoom is remembered per device, relative to page width, so slides and chapters both open at a sensible size
const keepZoom = () => local.set('rel', zoom / fitWidth());
let zoomT;
function setZoom(z, cx, cy) {
  z = clamp(z, .2, 6); if (!cur?.sheets.length) return;
  const b = stage.getBoundingClientRect(); cx ??= b.left + b.width / 2; cy ??= b.top + b.height / 3;
  const el = sheetAt(cx, cy) || cur.sheets[cur.page], r = el.getBoundingClientRect(), fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
  zoom = z; pagesEl.style.setProperty('--z', z);
  const q = el.getBoundingClientRect();
  stage.scrollLeft += q.left + fx * q.width - cx; stage.scrollTop += q.top + fy * q.height - cy;
  clearTimeout(zoomT); zoomT = setTimeout(() => { if (cur) { draw() } }, 160); closePop();
}
const userZoom = (z, x, y) => { if (lock) return toast('The page is locked. Press the lock to free it.', 2500); setZoom(z, x, y); keepZoom() };
// 0 free, 1 only up and down, 2 nothing moves
let lock = 0;
function setLock(n, say = true) {
  lock = n; stage.dataset.lock = n; $('lock').setAttribute('aria-pressed', !!n); $('steps').hidden = n !== 2; local.set('lock', n);
  const t = ['Page unlocked', 'Zoom and sideways movement locked. Up and down still works.', 'Page fully locked. Use the arrows to move.'][n];
  $('lock').title = $('lock').ariaLabel = ['Lock the page', 'Locked: up and down only', 'Fully locked'][n]; $('lock').querySelector('.sh').setAttribute('d', n ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V7a4 4 0 0 1 7.500-2'); $('lock').querySelector('.dt').setAttribute('d', n === 1 ? 'M12 13v5M10 14.500l2-2 2 2M10 16.500l2 2 2-2' : n ? 'M12 14.500v2' : '');
  if (say) toast(t, 2600);
}
$('lock').onclick = () => setLock((lock + 1) % 3);
$('steps').onclick = e => { const b = e.target.closest('button'); if (b) { closePop(); clearSel(); stage.scrollTop += b.dataset.d * stage.clientHeight * .85 } };
function jump(p, dy = 0) { const s = cur?.sheets[p]; if (!s) return; stage.scrollTop = s.offsetTop - 10 + dy * zoom; if (s.offsetWidth <= stage.clientWidth) centre(); cur.page = p; $('pgN').value = p; setTitle(); draw() }
function sheetAt(x, y) {
  let best = null, bd = 12;
  for (let i = Math.max(1, cur.page - 3); i < cur.sheets.length && i <= cur.page + 6; i++) {
    const r = cur.sheets[i].getBoundingClientRect(), d = Math.max(r.left - x, x - r.right, r.top - y, y - r.bottom);
    if (d < bd) { bd = d; best = cur.sheets[i] }
  }
  return best;
}
function onScroll() {
  if (!cur?.sheets.length) return;
  const y = stage.scrollTop + stage.clientHeight * .35; let a = 1, b = cur.sheets.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (cur.sheets[m].offsetTop <= y) a = m; else b = m - 1 }
  if (a !== cur.page) { cur.page = a; setTitle(); if (document.activeElement !== $('pgN')) $('pgN').value = a; metaSoon() }
  draw();
}
let scrollF; stage.addEventListener('scroll', () => { scrollF ||= requestAnimationFrame(() => { scrollF = 0; onScroll() }); if (sel) placePop() }, {passive: true});

/* drawing pages: nearest first, one at a time; far pages give their memory back */
let drawing = false;
function near() {
  const t = stage.scrollTop, h = stage.clientHeight, out = [];
  for (let i = Math.max(1, cur.page - 3); i < cur.sheets.length && i <= cur.page + 12; i++) {
    const s = cur.sheets[i], a = s.offsetTop, b = a + s.offsetHeight, d = Math.max(a - t - h, t - b, 0);
    if (d < h * .9) out.push([d, i]);
  }
  return out.sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
async function draw() {
  if (drawing || !cur?.pdf) return; drawing = true;
  const me = cur;
  try {
    for (;;) {
      if (cur !== me) break;
      const want = near(), max = matchMedia('(pointer:coarse)').matches ? 6e6 : 12e6;
      for (const [i, r] of me.drawn) if (!want.includes(i) && Math.abs(i - me.page) > 3) { r.c.width = r.c.height = 0; r.c.remove(); me.drawn.delete(i) }
      const scale = i => { const s = me.sheets[i].style, w = +s.getPropertyValue('--w'), h = +s.getPropertyValue('--h'); return Math.min(zoom * Math.min(devicePixelRatio || 1, 3), Math.sqrt(max / (w * h))) };
      const n = want.find(i => { const r = me.drawn.get(i); return !r || Math.abs(r.z / scale(i) - 1) > .02 });
      if (!n) break;
      const z = scale(n), page = await me.pdf.getPage(n), v = page.getViewport({scale: z}), c = document.createElement('canvas');
      c.width = Math.round(v.width); c.height = Math.round(v.height);
      const task = page.render({canvasContext: c.getContext('2d', {alpha: false}), viewport: v});
      try { await task.promise } catch (e) { if (cur !== me) break }
      if (cur !== me) break;
      const old = me.drawn.get(n); me.sheets[n].prepend(c); if (old) { old.c.width = old.c.height = 0; old.c.remove() }
      me.drawn.set(n, {c, z}); getWords(n);
    }
  } catch (e) { console.error(e) } finally { drawing = false; if (cur && cur !== me) draw() }
}

/* ---------- words: positions of every word, so marks snap to text the same way with mouse, finger or Pencil ---------- */
const meas = document.createElement('canvas').getContext('2d');
function getWords(n) {
  const me = cur;
  return me.wordP[n] ||= (async () => {
    const page = await me.pdf.getPage(n), v = page.getViewport({scale: 1}), tc = await page.getTextContent(), out = [];
    let grp = 0, prev = null;
    for (const it of tc.items) {
      if (!it.str) { continue }
      const t = lib.Util.transform(v.transform, it.transform), h = Math.hypot(t[2], t[3]) || 1, L = Math.hypot(t[0], t[1]) || 1, cos = t[0] / L, sin = t[1] / L;
      const st = tc.styles[it.fontName] || {}, up = clamp(st.ascent || .82, .7, 1) * h, dn = clamp(-(st.descent || -.2), .15, .3) * h;
      meas.font = '40px ' + (st.fontFamily || 'sans-serif');
      const full = meas.measureText(it.str).width || 1, src = {s: it.str, W: it.width, f: it.fontName, L, x: t[4], y: t[5], cos, sin, up, dn};
      for (const w of it.str.matchAll(/\S+/g)) {
        const a = meas.measureText(it.str.slice(0, w.index)).width / full * it.width, b = meas.measureText(it.str.slice(0, w.index + w[0].length)).width / full * it.width;
        const X = [], Y = [];
        for (const [d, u] of [[a, up], [b, up], [a, -dn], [b, -dn]]) { X.push(t[4] + d * cos + u * sin); Y.push(t[5] + d * sin - u * cos) }
        const o = {x: Math.min(...X), y: Math.min(...Y), X: Math.max(...X), Y: Math.max(...Y), s: w[0], h};
        const joined = prev && w.index === 0 && !prev.sp && sameLine(prev, o) && Math.abs(o.x - prev.X) < .12 * h;
        o.g = joined ? prev.g : ++grp; o.sp = w.index + w[0].length < it.str.length; o.f = meas.font; o.lv = cos > .999; o.src = src; o.i = w.index; out.push(o); prev = o;
      }
      if (/\s$/.test(it.str) && prev) prev.sp = true;
    }
    putText(me, n, out); return me.words[n] = out;
  })().catch(() => me.words[n] = []);
}
/* The page picture is a canvas, so its words are also kept as real text underneath it. Browser side chats (ChatGPT and
   others), screen readers and translators read that text, and a selection made here is a real browser selection too. */
function putText(me, n, ws) {
  let t = ''; ws.forEach((w, i) => { const q = ws[i - 1]; if (q && q.g !== w.g) t += sameLine(q, w) ? ' ' : '\n'; w.o = t.length; t += w.s });
  me.text[n] = t; const el = me.sheets[n]?.querySelector('.txt'); if (!el) return;
  const h = document.createElement('p'), p = document.createElement('p'); h.textContent = `Page ${n} of ${me.d.pages}`; p.textContent = t || 'This page is an image with no readable text.'; el.replaceChildren(h, p);
}
async function allText(me) { for (let n = 1; n <= me.d.pages && cur === me; n++) { await getWords(n); if (n % 5 === 0) await wait(0) } }
function nativeSel(p, ws) {
  const s = getSelection(); s.removeAllRanges(); if (!ws?.length || matchMedia('(pointer:coarse)').matches) return;
  const node = cur.sheets[p].querySelector('.txt p + p')?.firstChild; if (!node) return;
  const r = document.createRange(); r.setStart(node, Math.min(...ws.map(w => w.o))); r.setEnd(node, Math.max(...ws.map(w => w.o + w.s.length))); s.addRange(r);
}
const setTitle = () => { document.title = `${cur.d.name} (page ${cur.page} of ${cur.d.pages})` };
/* Word edges above are estimated from a similar font. With a mouse, the page being marked gets its real letter widths from the
   PDF itself, once, so a mark on a single word sits exactly on it. */
function exactWords(n) {
  const me = cur; me.exact ||= {};
  return me.exact[n] ||= (async () => {
    const ws = await getWords(n); if (!ws.length) return ws;
    const ops = await (await me.pdf.getPage(n)).getOperatorList(), O = lib.OPS, F = {}; let f = null;
    ops.fnArray.forEach((k, i) => {
      const a = ops.argsArray[i];
      if (k === O.setFont) f = F[a[0]] ||= {w: {}, tc: false}; else if (!f) return;
      else if (k === O.setCharSpacing && a[0]) f.tc = true;
      else if (k === O.showText) for (const g of a[0]) if (g?.unicode && g.width > 0) f.w[g.unicode.normalize('NFKC')] = g.width;
    });
    for (const q of new Set(ws.map(w => w.src))) {
      const T = F[q.f]?.w; if (!T) continue; const v = Object.values(T), avg = v.reduce((a, b) => a + b, 0) / v.length, P = [0]; let miss = 0, gaps = 0;
      for (let i = 0; i < q.s.length;) {
        const two = q.s.slice(i, i + 2), n = two.length === 2 && T[two] ? 2 : 1, c = q.s.slice(i, i + n); let g = T[c]; if (/\s/.test(c)) { gaps++; g ??= 250 } else if (!g) { miss++; g = avg }
        for (let j = 1; j <= n; j++) P.push(P[i] + g * q.L / 1000 * j / n); i += n;
      }
      const all = P.at(-1), rest = q.W - all; if (miss > q.s.length * .1 || !all) continue;
      if (Math.abs(rest) < .015 * q.W) for (let i = 0; i < P.length; i++) P[i] *= q.W / all;
      else if (gaps && !F[q.f].tc && rest / gaps > -.3 * q.L && rest / gaps < 1.5 * q.L) { let k = 0; for (let i = 1; i < P.length; i++) { if (/\s/.test(q.s[i - 1])) k++; P[i] += k * rest / gaps } } // justified lines stretch only their spaces
      else if (Math.abs(rest) < .4 * q.W) for (let i = 1; i < P.length; i++) P[i] += rest * i / q.s.length; // letter-spaced text
      else continue;
      q.P = P;
    }
    for (const w of ws) { const q = w.src; if (!q.P) continue; const X = [], Y = []; for (const d of [q.P[w.i], q.P[w.i + w.s.length]]) for (const u of [q.up, -q.dn]) { X.push(q.x + d * q.cos + u * q.sin); Y.push(q.y + d * q.sin - u * q.cos) } w.x = Math.min(...X); w.X = Math.max(...X); w.y = Math.min(...Y); w.Y = Math.max(...Y) }
    return ws;
  })().catch(() => me.words[n] || []);
}
const sameLine = (a, b) => Math.min(a.Y, b.Y) - Math.max(a.y, b.y) > .5 * Math.min(a.Y - a.y, b.Y - b.y);
function nearest(ws, x, y) {
  let k = -1, bd = 1e9;
  for (let i = 0; i < ws.length; i++) { const w = ws[i], dx = Math.max(w.x - x, x - w.X, 0), dy = Math.max(w.y - y, y - w.Y, 0), d = dx + dy * 3; if (d < bd) { bd = d; k = i } }
  return [k, bd];
}
function pick(ws, a, b) {
  const A = nearest(ws, a.x, a.y)[0], B = nearest(ws, b.x, b.y)[0]; if (A < 0) return [];
  let got;
  if (sameLine(ws[A], ws[B])) { const lo = Math.min(ws[A].x, ws[B].x) - .1, hi = Math.max(ws[A].X, ws[B].X) + .1; got = ws.filter(w => sameLine(w, ws[A]) && w.x >= lo && w.X <= hi).sort((p, q) => p.x - q.x) }
  else got = ws.slice(Math.min(A, B), Math.max(A, B) + 1);
  const g = new Set(got.map(w => w.g)); if (got.length < ws.length) for (const w of ws) if (g.has(w.g) && !got.includes(w)) got.push(w);
  return got;
}
function toRects(ws) {
  const out = []; let l = null;
  for (const w of ws) {
    if (l && sameLine(l, w) && w.x - l.X < 2.5 * w.h && w.x > l.x - 1) { l.X = Math.max(l.X, w.X); l.y = Math.min(l.y, w.y); l.Y = Math.max(l.Y, w.Y) }
    else out.push(l = {x: w.x, y: w.y, X: w.X, Y: w.Y});
  }
  const r = v => Math.round(v * 10) / 10; return out.map(o => ({x: r(o.x), y: r(o.y), X: r(o.X), Y: r(o.Y)}));
}
const toText = ws => ws.reduce((s, w, i) => s + (i && ws[i - 1].g !== w.g ? ' ' : '') + w.s, '');

/* ---------- marks as SVG ---------- */
const inkPath = p => { if (!Array.isArray(p) || p.length < 2) return ''; const a = p.map(v => num(v) / 10); if (a.length < 6) return `M${a[0]} ${a[1]}L${a[2] ?? a[0]} ${(a[3] ?? a[1]) + .01}`; let d = `M${a[0]} ${a[1]}`; for (let i = 2; i < a.length - 2; i += 2) d += `Q${a[i]} ${a[i + 1]} ${(a[i] + a[i + 2]) / 2} ${(a[i + 1] + a[i + 3]) / 2}`; return d + `L${a.at(-2)} ${a.at(-1)}` };
const wavy = (x, X, y) => { let d = `M${x} ${y}`, u = 1; for (let a = x; a < X - .1; a += 3, u = -u) { const e = Math.min(a + 3, X); d += `Q${(a + e) / 2} ${y + u * 2.6} ${e} ${y}` } return d };
const rects = m => (Array.isArray(m.r) ? m.r : []).map(r => ({x: num(r.x), y: num(r.y), X: num(r.X), Y: num(r.Y)}));
function svgOf(m) {
  const c = COLORS[num(m.c)] || COLORS[0], w = clamp(num(m.w), 0, 2), R = rects(m); let hl = '', ov = '';
  const line = (d, k = 1) => `<path d="${d}" fill="none" stroke="${c.l}" stroke-width="${LINE[w] * k}" stroke-linecap="round"/>`;
  if (m.t === 'hl') hl = R.map(r => `<rect x="${r.x - 1}" y="${r.y}" width="${r.X - r.x + 2}" height="${r.Y - r.y}" rx="2" fill="${c.h}"/>`).join('');
  else if (m.t === 'ul') ov = R.map(r => line(`M${r.x} ${r.Y + .6}H${r.X}`)).join('');
  else if (m.t === 'sq') ov = R.map(r => line(wavy(r.x, r.X, r.Y + 1.2), .8)).join('');
  else if (m.t === 'st') ov = R.map(r => line(`M${r.x} ${r.y + (r.Y - r.y) * .56}H${r.X}`)).join('');
  else if (m.t === 'bx') ov = R.map(r => `<rect x="${r.x - 2}" y="${r.y - .5}" width="${r.X - r.x + 4}" height="${r.Y - r.y + 1}" rx="3" fill="none" stroke="${c.l}" stroke-width="${LINE[w]}"/>`).join('');
  else if (m.t === 'area') { hl = R.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.X - r.x}" height="${r.Y - r.y}" rx="2" fill="${c.h}" opacity=".7"/>`).join(''); ov = R.map(r => `<rect x="${r.x}" y="${r.y}" width="${r.X - r.x}" height="${r.Y - r.y}" rx="2" fill="none" stroke="${c.l}" stroke-width="1"/>`).join('') }
  else if (m.t === 'brush') hl = `<path d="${inkPath(m.p)}" fill="none" stroke="${c.h}" stroke-width="${BRUSH[w]}" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (m.t === 'pen') ov = `<path d="${inkPath(m.p)}" fill="none" stroke="${c.l}" stroke-width="${PEN[w]}" stroke-linecap="round" stroke-linejoin="round"/>`;
  else if (m.t === 'note' && R[0]) ov = `<path d="M${R[0].x} ${R[0].y}h20v13l-7 7h-13z" fill="${c.h}" stroke="${c.l}" stroke-width="1.200" stroke-linejoin="round"/><path d="M${R[0].x + 4} ${R[0].y + 6}h12M${R[0].x + 4} ${R[0].y + 11}h7" stroke="${c.l}" stroke-width="1.400" stroke-linecap="round"/>`;
  if (m.n && m.t !== 'note') { const b = bounds(m); if (b) ov += `<path d="M${b.X + 1} ${b.y - 5}h10v7l-3.500 3.500h-6.500z" fill="${c.h}" stroke="${c.l}" stroke-width="1" stroke-linejoin="round"/>` }
  return [hl, ov];
}
function bounds(m) {
  let R = rects(m); if (m.p) { const x = m.p.filter((_, i) => i % 2 === 0).map(v => v / 10), y = m.p.filter((_, i) => i % 2).map(v => v / 10); R = [{x: Math.min(...x), y: Math.min(...y), X: Math.max(...x), Y: Math.max(...y)}] }
  if (!R.length) return null;
  return {x: Math.min(...R.map(r => r.x)), y: R[0].y, X: m.p ? R[0].X : R.at(-1).X, Y: Math.max(...R.map(r => r.Y)), ...(R.length > 1 ? {y: R.at(-1).y} : {})};
}
function drawMarks(p) {
  const s = cur?.sheets[p]; if (!s) return; let a = '', b = '';
  for (const [id, m] of cur.s.marks(p)) { if (id === cur.hide) continue; const [h, o] = svgOf(m); a += h; b += o }
  s.querySelector('.hl').innerHTML = a + (cur.temp?.p === p ? cur.temp.hl : ''); s.querySelector('.ov').innerHTML = b + (cur.temp?.p === p ? cur.temp.ov : '');
}
function hitMark(p, x, y, pad = 3) {
  const all = cur.s.marks(p).reverse();
  for (const [id, m] of all) {
    if (m.p) {
      const q = m.p, w = (m.t === 'brush' ? BRUSH : PEN)[clamp(num(m.w), 0, 2)] / 2 + pad;
      for (let i = 0; i < q.length; i += 2) { const ax = q[i] / 10, ay = q[i + 1] / 10, bx = (q[i + 2] ?? q[i]) / 10, by = (q[i + 3] ?? q[i + 1]) / 10, L = (bx - ax) ** 2 + (by - ay) ** 2, t = L ? clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L, 0, 1) : 0; if (Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y) < w) return [id, m] }
    } else if (rects(m).some(r => x > r.x - pad && x < r.X + pad && y > r.y - pad && y < r.Y + pad)) return [id, m];
  }
  return null;
}

/* ---------- edits with undo ---------- */
const keep = m => m && {t: m.t, c: num(m.c), w: num(m.w), s: m.s || '', n: m.n || '', k: num(m.k), ...(m.au ? {au: 1} : {}), ...(m.p ? {p: [...m.p]} : {r: rects(m)})};
function apply(ops, record = true) {
  if (!ops.length || !cur) return;
  for (const o of ops) cur.s.put(o.p, o.id, keep(o.b));
  for (const p of new Set(ops.map(o => o.p))) drawMarks(p);
  if (record) { undo.push(ops); if (undo.length > 200) undo.shift(); redo = [] }
  drawUndo(); panelSoon(); metaSoon();
}
function step(from, to) { const ops = from.pop(); if (!ops) return; closePop(); to.push(ops); apply((from === undo ? ops.map(o => ({...o, b: o.a})) : ops), false); drawUndo(); const p = ops[0].p; if (Math.abs(p - cur.page) > 1) jump(p) }
function addMark(p, m, extra = []) { const id = 'm' + newId(); m = {c: color, w: width, s: '', n: '', k: Date.now(), ...m}; apply([...extra, {p, id, a: null, b: m}]); return id }
function addText(p, t, ws, r = toRects(ws), c = color) {
  // marking exactly over an older mark of the same kind replaces it, so a color can be changed by marking again
  const extra = []; let n = '';
  for (const [id, m] of cur.s.marks(p)) if (m.t === t && rects(m).every(q => r.some(o => sameLine(o, q) && o.x <= q.x + 1 && o.X >= q.X - 1))) { extra.push({p, id, a: m, b: null}); if (m.n) n += (n ? '\n' : '') + m.n }
  return addMark(p, {t, r, s: toText(ws), n, c}, extra);
}

/* ---------- pointer input ---------- */
let drag = null, pinch = null, moving = null, tapOne = null, stylusSeen = false, penDown = null, lastDepth = 0, twoTap = local.get('twoTap', true);
// true on the second of two quick taps; swapTap then undoes whatever the taps did and swaps the eraser
let tapDepth = 0;
function penTap(x, y, d) {
  if (!twoTap || moving || tool === 'note' || Date.now() - d.t > 350 || Math.hypot(x - d.x, y - d.y) > 12) { tapOne = null; return false }
  const one = tapOne; tapOne = {t: Date.now(), x: d.x, y: d.y, tool, depth: d.depth};
  if (!one || one.tool !== tool || Date.now() - one.t > 600 || Math.hypot(d.x - one.x, d.y - one.y) > (tool === 'pen' ? 12 : 40)) return false;
  tapOne = null; tapDepth = one.depth; return true;
}
function swapTap() { drop(); closePop(); clearSel(); let undid = false; while (undo.length > tapDepth) { step(undo, redo); undid = true } if (undid) { redo = []; drawUndo() } swapEraser() }
function stopMove() { if (moving) { moving = null; $('toast').hidden = true } }
function startMove(p, id) { const m = cur.s.marks(p).find(x => x[0] === id)?.[1]; if (!m) return; moving = {p, id, m, words: TEXT.has(m.t) && !!m.s}; toast(moving.words ? 'Drag across the words it should cover. Tap to cancel.' : 'Drag to move it. Tap to cancel.', 60000) }
function shifted(m, dx, dy) {
  const q = cur.sheets[drag.p].style, b = m.p ? bounds(m) : {x: Math.min(...rects(m).map(r => r.x)), y: Math.min(...rects(m).map(r => r.y)), X: Math.max(...rects(m).map(r => r.X)), Y: Math.max(...rects(m).map(r => r.Y))}, r = v => Math.round(v * 10) / 10;
  dx = r(clamp(dx, -b.x, Math.max(-b.x, +q.getPropertyValue('--w') - b.X))); dy = r(clamp(dy, -b.y, Math.max(-b.y, +q.getPropertyValue('--h') - b.Y)));
  return m.p ? {...m, p: m.p.map((v, i) => Math.round(v + (i % 2 ? dy : dx) * 10))} : {...m, r: rects(m).map(o => ({x: r(o.x + dx), y: r(o.y + dy), X: r(o.X + dx), Y: r(o.Y + dy)}))};
}
async function endMove(g) {
  const v = g.mv; stopMove(); if (g.moved && v.words && !cur.words[g.p]) { await getWords(g.p); if (drag !== g) return }
  const m = g.moved ? current() : null; drag = null; cur.temp = null; cur.hide = null; drawMarks(v.p); drawMarks(g.p);
  if (!m || (v.words && !m.ws?.length)) return;
  const b = v.words ? {...v.m, r: m.r, s: toText(m.ws), au: 0} : {...m, au: 0};
  apply(g.p === v.p ? [{p: v.p, id: v.id, a: v.m, b}] : [{p: v.p, id: v.id, a: v.m, b: null}, {p: g.p, id: 'm' + newId(), a: null, b}]);
}
const ptIn = (sheet, e) => { const r = sheet.getBoundingClientRect(); return {x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom} };
const fingerDraws = () => fingers !== false;
const marks = e => e.pointerType !== 'touch' || (tool !== 'read' && fingerDraws());
stage.addEventListener('pointerdown', e => {
  if (e.button || !cur?.sheets.length) return;
  if (e.pointerType === 'pen') { pinch = null; if (drag?.touch) cancelDrag() } // a resting palm never blocks the Pencil
  if (drag || pinch) return;
  closePop(); closeMenu(); clearSel();
  if (e.pointerType === 'pen' && fingers === null) { fingers = false; local.set('fingers', false); toast('Pencil detected: fingers now scroll while the Pencil marks. Change this in the menu.', 5000) }
  const sheet = sheetAt(e.clientX, e.clientY); if (!sheet) return;
  const p = +sheet.dataset.p, a = ptIn(sheet, e);
  drag = {id: e.pointerId, p, sheet, a, b: a, sx: e.clientX, sy: e.clientY, t: Date.now(), moved: false, tool: moving ? (moving.words ? moving.m.t : 'move') : marks(e) ? tool : 'tap', touch: e.pointerType === 'touch', ops: [], depth: undo.length};
  lastDepth = undo.length;
  if (moving) { if (!moving.words && moving.p !== p) { drag = null; return toast(`Drag it on page ${moving.p}, where it is now.`, 4000) } drag.mv = moving; cur.hide = moving.id; drawMarks(moving.p) }
  if (drag.tool === 'tap') return;
  try { stage.setPointerCapture(e.pointerId) } catch {}
  if (e.pointerType === 'mouse' && TEXT.has(drag.tool)) exactWords(p); else getWords(p);
  if (drag.tool === 'brush' || drag.tool === 'pen') drag.pts = [Math.round(a.x * 10), Math.round(a.y * 10)];
  if (drag.tool === 'erase') rub(a);
  if (drag.tool === 'read') { const ws = cur.words[p]; if (!ws || nearest(ws, a.x, a.y)[1] > 14) drag.tool = 'pan' }
});
stage.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < (drag.pts ? 1 : 5)) return;
  drag.moved = true;
  if (drag.tool === 'pan') { if (lock === 2) return; if (!lock) stage.scrollLeft -= e.clientX - (drag.lx ?? drag.sx); stage.scrollTop -= e.clientY - (drag.ly ?? drag.sy); drag.lx = e.clientX; drag.ly = e.clientY; return }
  if (drag.pts) for (const q of e.getCoalescedEvents?.() || []) addPt(q);
  if (drag.pts) addPt(e);
  drag.b = ptIn(drag.sheet, e);
  if (drag.tool === 'erase') return rub(drag.b);
  drag.f ||= requestAnimationFrame(() => { if (drag) { drag.f = 0; preview() } });
});
function addPt(e) { const q = ptIn(drag.sheet, e), x = Math.round(q.x * 10), y = Math.round(q.y * 10), P = drag.pts; if (Math.hypot(x - P.at(-2), y - P.at(-1)) >= 7) P.push(x, y) }
function rub(q) { const h = hitMark(drag.p, q.x, q.y, 4); if (h) { const op = {p: drag.p, id: h[0], a: h[1], b: null}; drag.ops.push(op); apply([op], false) } }
function current() {
  const {tool: t, p, a, b} = drag, ws = cur.words[p];
  if (t === 'move') return shifted(drag.mv.m, b.x - a.x, b.y - a.y);
  if (drag.pts) return {t, p: drag.pts};
  const box = {x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), X: Math.max(a.x, b.x), Y: Math.max(a.y, b.y)};
  if (t === 'area') return {t, r: [box]};
  if (TEXT.has(t) || t === 'read') {
    if (!ws) return null;
    if (!ws.length) return t === 'read' ? null : {t, ws: [], r: [{x: box.x, X: box.X, y: a.y - 7, Y: a.y + 7}]}; // scanned page: a straight band
    const got = pick(ws, a, b); return {t, ws: got, r: toRects(got)};
  }
  return null;
}
function preview() {
  const m = current(); if (!m) return; const p = drag.p, old = cur.temp?.p;
  const [hl, ov] = svgOf({c: m.t === 'read' ? 5 : color, w: width, ...(drag.mv ? {c: drag.mv.m.c, w: drag.mv.m.w} : {}), ...m, t: m.t === 'read' ? 'hl' : m.t});
  cur.temp = {p, hl, ov};
  // draw only the moving mark while dragging
  const s = drag.sheet; for (const [cls, h] of [['hl', hl], ['ov', ov]]) { const g = s.querySelector('.' + cls); let t = g.querySelector('.tmp'); if (!t) { t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.setAttribute('class', 'tmp'); g.append(t) } t.innerHTML = h }
}
function drop() { const p = cur?.temp?.p; if (cur) cur.temp = null; if (p) drawMarks(p) }
async function finish(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const g = drag, tap = !g.moved && Date.now() - g.t < 600;
  quiet = e.pointerType === 'mouse' && tap && !g.mv ? (Date.now() - quietAt < 900 ? quiet : 0) + 1 : 0; quietAt = Date.now();
  if (g.f) cancelAnimationFrame(g.f);
  if (g.mv) return endMove(g);
  // two quick taps of the Pencil tip swap the eraser with the last tool, and undo whatever the taps themselves did
  if (e.pointerType === 'pen' && !stylusSeen && penTap(e.clientX, e.clientY, {x: g.sx, y: g.sy, t: g.t, depth: g.depth})) { drag = null; if (g.ops.length) { undo.push(g.ops); g.ops = [] } return swapTap() }
  if (g.tool === 'erase') { drag = null; if (g.ops.length) { undo.push(g.ops); redo = []; drawUndo() } return }
  if (g.tool === 'note' && !g.moved) { drag = null; const h = hitMark(g.p, g.a.x, g.a.y); if (h) return openMark(g.p, h[0]); const id = addMark(g.p, {t: 'note', r: [{x: g.a.x - 2, y: g.a.y - 2, X: g.a.x + 18, Y: g.a.y + 18}]}); return openMark(g.p, id, true) }
  if (!g.moved && !(g.pts && !g.touch && g.tool === 'pen')) { drag = null; drop(); if (tap) { const h = hitMark(g.p, g.a.x, g.a.y, g.touch ? 6 : 3); if (h) openMark(g.p, h[0]) } return }
  if (g.tool === 'pan' || g.tool === 'tap' || g.tool === 'note') { drag = null; return }
  if (!cur.words[g.p] && !g.pts && g.tool !== 'area') { await getWords(g.p); if (drag !== g) return }
  const m = current(); drag = null; cur.temp = null; if (!m) return drop();
  if (g.tool === 'read') { if (!m.ws.length) return drop(); sel = {p: g.p, ws: m.ws, r: m.r}; preview2(); return openSel() }
  if (m.t === 'area') { const r = m.r[0]; if (r.X - r.x > 4 && r.Y - r.y > 4) addMark(g.p, m); else drawMarks(g.p); return }
  if (m.pts || m.p) return void addMark(g.p, m);
  if (m.r.length && (m.ws.length || m.r[0].X - m.r[0].x > 5)) addText(g.p, m.t, m.ws, m.r); else drawMarks(g.p);
}
function preview2() { const [hl] = svgOf({t: 'hl', c: 5, r: sel.r}); cur.temp = {p: sel.p, hl, ov: ''}; drawMarks(sel.p); nativeSel(sel.p, sel.ws) }
function clearSel() { if (sel) { sel = null; drop(); getSelection().removeAllRanges() } }
stage.addEventListener('pointerup', finish);
function cancelDrag() { if (!drag) return; const g = drag; drag = null; if (g.ops.length) { undo.push(g.ops); drawUndo() } if (cur) { cur.temp = null; cur.hide = null; drawMarks(g.p); if (g.mv) drawMarks(g.mv.p) } }
stage.addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) cancelDrag() });

/* touch: Pencil and marking fingers must not scroll; two fingers pan and zoom */
const mid = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)];
const stylus = t => t.touchType === 'stylus';
stage.addEventListener('touchstart', e => {
  const T = [...e.touches], pen = T.some(stylus), st = [...e.changedTouches].find(stylus);
  if (st) { stylusSeen = true; penDown = {x: st.clientX, y: st.clientY, t: Date.now(), depth: Math.min(lastDepth, undo.length)} }
  if (T.length === 2 && !pen && e.cancelable) { e.preventDefault(); cancelDrag(); if (lock === 2) return; const [x, y, d] = mid(T); pinch = {x, y, d, z: zoom}; return }
  if (e.cancelable && (pen || (drag && drag.tool !== 'tap' && drag.tool !== 'pan'))) e.preventDefault();
}, {passive: false});
let pinchF;
stage.addEventListener('touchmove', e => {
  if (pinch && e.touches.length >= 2) {
    if (e.cancelable) e.preventDefault(); const [x, y, d] = mid(e.touches); pinch.n = [x, y, d];
    pinchF ||= requestAnimationFrame(() => { pinchF = 0; if (!pinch) return; const [x, y, d] = pinch.n; if (!lock) stage.scrollLeft -= x - pinch.x; stage.scrollTop -= y - pinch.y; pinch.x = x; pinch.y = y; const z = pinch.z * d / pinch.d; if (!lock && Math.abs(z / zoom - 1) > .01) setZoom(z, x, y) });
  } else if ((lock === 2 || (drag && drag.tool !== 'tap')) && e.cancelable) e.preventDefault();
}, {passive: false});
const endPinch = e => { if (pinch && e.touches.length < 2) { pinch = null; if (!lock) keepZoom() } };
stage.addEventListener('touchend', e => { const t = [...e.changedTouches].find(stylus), d = penDown; if (!t || !d) return; penDown = null; if (cur && penTap(t.clientX, t.clientY, d)) setTimeout(swapTap) });
stage.addEventListener('touchend', endPinch); stage.addEventListener('touchcancel', endPinch);
stage.addEventListener('wheel', e => { if (lock && (lock === 2 || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) return e.preventDefault(); if (e.ctrlKey || e.metaKey) { e.preventDefault(); userZoom(zoom * Math.exp(-clamp(e.deltaY, -60, 60) * .008), e.clientX, e.clientY) } }, {passive: false});
let gz = 0;
stage.addEventListener('gesturestart', e => { e.preventDefault(); gz = pinch || lock ? 0 : zoom });
stage.addEventListener('gesturechange', e => { e.preventDefault(); if (gz && !pinch) userZoom(gz * e.scale, e.clientX, e.clientY) });
stage.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- pop-ups ---------- */
let popAt = null, popEnd = null;
const dots = c => COLORS.map((k, i) => `<button class="dot" data-c="${i}" data-n="${i + 1}" style="--c:${k.h}" aria-label="${esc(names[i])}" aria-pressed="${i === c}"></button>`).join('');
const icon = (t, c) => `<svg viewBox="0 0 28 28" style="--c:${COLORS[c].h};--l:${COLORS[c].l}">${TOOLS[t][1]}</svg>`;
const kinds = (t, c) => [...TEXT].map(k => `<button data-k="${k}" aria-label="${TOOLS[k][0]}" aria-pressed="${k === t}">${icon(k, c)}</button>`).join('');
function placePop() {
  if (!popAt || !cur) return; const s = cur.sheets[popAt.p].getBoundingClientRect(), P = $('pop'), b = popAt.b, w = P.offsetWidth, h = P.offsetHeight, top = $('body').getBoundingClientRect().top + 6;
  let y = s.top + b.Y * zoom + 12; if (y + h > innerHeight - 8) y = s.top + b.y * zoom - h - 12;
  P.style.left = clamp(s.left + b.x * zoom, 8, innerWidth - w - 8) + 'px'; P.style.top = clamp(y, top, Math.max(top, innerHeight - h - 8)) + 'px';
}
function closePop() { if ($('pop').hidden) return; const f = popEnd; popEnd = null; f?.(); $('pop').hidden = true; popAt = null }
async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copied', 1500) } catch { toast('Copying is blocked here. Allow clipboard access and try again.') } }
async function copyText(all) {
  const me = cur; if (all) await allText(me); else await getWords(me.page); if (cur !== me) return;
  const pages = all ? me.d.pages : 1, first = all ? 1 : me.page; let out = me.d.name;
  for (let n = first; n < first + pages; n++) out += `\n\nPage ${n}\n${me.text[n] || '(image only)'}`;
  copy(out);
}
function openSel() {
  const P = $('pop'); P.innerHTML = `<div class="row">${dots(-1)}</div><div class="row">${kinds('', color)}<button data-a="copy">Copy</button></div>`;
  P.hidden = false; const R = sel.r; popAt = {p: sel.p, b: {x: R[0].x, y: Math.min(...R.map(r => r.y)), Y: Math.max(...R.map(r => r.Y))}}; placePop();
  P.onclick = e => {
    const b = e.target.closest('button'); if (!b || !sel) return; const s = sel;
    if (b.dataset.a) copy(toText(s.ws)); else { const c = b.dataset.c ? +b.dataset.c : color; cur.temp = null; addText(s.p, b.dataset.k || 'hl', s.ws, s.r, c) }
    closePop(); clearSel();
  };
}
function openMark(p, id, focus) {
  closePop(); const find = () => cur.s.marks(p).find(x => x[0] === id)?.[1]; const m0 = find(); if (!m0) return;
  const P = $('pop'), before = keep(m0); let t = null;
  const draw = () => { const m = find(); P.querySelector('#popR').innerHTML = `<div class="row">${dots(num(m.c))}</div>` + (TEXT.has(m.t) ? `<div class="row">${kinds(m.t, num(m.c))}</div>` : '') };
  P.innerHTML = `<div id="popR"></div><textarea id="popN" placeholder="Add a note" aria-label="Note">${esc(m0.n)}</textarea><div class="row">${m0.s ? '<button data-a="copy">Copy</button>' : '<span></span>'}<button data-a="move">Move</button><button data-a="del">Delete</button><button data-a="ok">Done</button></div>`;
  draw(); P.hidden = false; const b = bounds(m0); popAt = {p, b}; placePop();
  const saveNote = hist => { clearTimeout(t); t = null; const m = find(), v = P.querySelector('#popN').value; if (!m) return; if (v !== (m.n || '')) apply([{p, id, a: m, b: {...m, n: v}}], false); if (hist && v !== before.n) { undo.push([{p, id, a: {...m, n: before.n}, b: {...m, n: v}}]); redo = []; drawUndo() } };
  P.querySelector('#popN').oninput = () => { clearTimeout(t); t = setTimeout(() => saveNote(false), 700) };
  popEnd = () => { saveNote(true); const m = find(); if (m?.t === 'note' && !m.n && focus) apply([{p, id, a: m, b: null}], false) };
  if (focus) P.querySelector('#popN').focus();
  P.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const m = find(); if (!m) return closePop();
    if (b.dataset.a === 'copy') return copy(m.s);
    if (b.dataset.a === 'ok') return closePop();
    if (b.dataset.a === 'move') { closePop(); return startMove(p, id) }
    if (b.dataset.a === 'del') { popEnd = null; clearTimeout(t); closePop(); return apply([{p, id, a: m, b: null}]) }
    apply([{p, id, a: m, b: {...m, ...(b.dataset.c ? {c: +b.dataset.c} : {t: b.dataset.k})}}]); draw();
  };
}
let menuDo = null;
function openMenu(btn, html, run) {
  const M = $('menu'); M.innerHTML = html; M.hidden = false; menuDo = run; const r = btn.getBoundingClientRect();
  const w = M.offsetWidth, h = M.offsetHeight, side = btn.inTools ? layout.dock : '';
  M.style.left = clamp(side === 'left' ? r.right + 6 : side === 'right' ? r.left - w - 6 : r.right - w, 8, innerWidth - w - 8) + 'px'; M.style.top = clamp(side === 'bottom' ? r.top - h - 10 : side === 'left' || side === 'right' ? r.top : r.bottom + 6, 8, Math.max(8, innerHeight - h - 8)) + 'px';
}
function closeMenu() { $('menu').hidden = true; $('more').setAttribute('aria-expanded', false) }
$('menu').onclick = e => { const b = e.target.closest('[data-a]'); if (b && b.tagName === 'BUTTON') menuDo(b.dataset.a) };
$('menu').onchange = e => { if (e.target.id === 'fing') { fingers = e.target.checked; local.set('fingers', fingers) } if (e.target.id === 'dtap') { twoTap = e.target.checked; local.set('twoTap', twoTap) } };
document.addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu,#tools .c,#more,#auto,.more')) closeMenu(); if (!$('pop').hidden && !e.target.closest('#pop,#stage')) { closePop(); clearSel() } });

/* ---------- toolbar ---------- */
const layout = {order: [], hide: [], dock: 'top', ...local.get('layout', {})};
const toolList = () => { const o = layout.order.filter(k => TOOLS[k]); return [...o, ...Object.keys(TOOLS).filter(k => !o.includes(k))] };
function saveLayout() { local.set('layout', layout); const turned = $('reader').dataset.dock !== layout.dock; $('reader').dataset.dock = layout.dock; drawTools(); if (cur) { if (turned) for (const o of cur.drawn.values()) o.z = 0; draw() } }
const upright = () => layout.dock === 'left' || layout.dock === 'right';
let held = null, heldEnd = 0; // a tool being dragged to a new place in the toolbar
function drawTools() {
  if (held?.on) return;
  const at = $('tools').scrollLeft, atY = $('tools').scrollTop;
  const c = COLORS[color], v = `--c:${c.h};--l:${c.l}`, sized = ['ul', 'sq', 'st', 'bx', 'pen', 'brush'].includes(tool);
  $('tools').innerHTML = toolList().filter(k => k === tool || !layout.hide.includes(k)).map(k => [k, TOOLS[k]]).map(([k, t]) => `<button class="t" data-tool="${k}" style="${v}" aria-pressed="${k === tool}" aria-label="${t[0]}" title="${t[0]}${howTo(k) ? ` (${howTo(k)})` : ''}"><svg viewBox="0 0 28 28">${t[1]}</svg><span>${t[0]}</span></button>`).join('')
    + '<i></i>' + COLORS.map((k, i) => `<button class="c" data-color="${i}" data-n="${i + 1}" style="--c:${tool === 'pen' || (sized && tool !== 'brush') ? k.l : k.h}" aria-pressed="${i === color}" aria-label="${esc(names[i])}" title="${esc(names[i])} (${i + 1})${i === color ? '. Press again to change the color' : ''}"></button>`).join('')
    + `<i></i><button class="w" id="thick" style="--s:${[3, 6, 11][width]}px" aria-label="Thickness: ${['thin', 'medium', 'thick'][width]}. Press to change" title="Thickness" ${sized ? '' : 'disabled'}></button>`;
  $('tools').scrollLeft = at; $('tools').scrollTop = atY; $('tools').classList.toggle('fits', $('tools').scrollWidth <= $('tools').clientWidth + 1 && $('tools').scrollHeight <= $('tools').clientHeight + 1); stage.dataset.tool = tool; drawUndo();
}
const drawUndo = () => { $('undo').disabled = !undo.length; $('redo').disabled = !redo.length };
function setTool(o) { closeMenu(); stopMove(); if (o.tool) { if (o.tool === 'erase' && tool !== 'erase') lastTool = tool; tool = o.tool } if (o.color != null) { color = o.color; if (tool === 'read' || tool === 'erase') tool = 'hl' } if (o.width != null) width = o.width; closePop(); clearSel(); local.set('tool', {tool, color, width, last: lastTool}); drawTools() }
let lastTool = 'hl';
function swapEraser() { setTool({tool: tool === 'erase' ? lastTool : 'erase'}); toast(TOOLS[tool][0], 1200) }
$('tools').addEventListener('pointerdown', e => {
  const el = e.target.closest('.t'); if (!el || e.button || held) return; const h = held = {id: e.pointerId, el, x: e.clientX, y: e.clientY, on: false};
  h.start = () => { h.on = true; el.classList.add('mv'); try { $('tools').setPointerCapture(h.id) } catch {} };
  if (e.pointerType !== 'mouse') h.t = setTimeout(h.start, 350);
});
$('tools').addEventListener('pointermove', e => {
  const h = held; if (!h || e.pointerId !== h.id) return;
  if (!h.on) { if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 8) return; if (h.t) { clearTimeout(h.t); held = null; return } h.start() }
  const o = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#tools .t'); if (!o || o === h.el) return;
  const r = o.getBoundingClientRect(), after = upright() ? e.clientY > r.top + r.height / 2 : e.clientX > r.left + r.width / 2;
  if (after ? o.nextElementSibling !== h.el : o.previousElementSibling !== h.el) after ? o.after(h.el) : o.before(h.el);
});
const letGo = e => {
  const h = held; if (!h || e.pointerId !== h.id) return; clearTimeout(h.t); held = null; if (!h.on) return;
  heldEnd = Date.now(); const seen = [...$('tools').querySelectorAll('.t')].map(b => b.dataset.tool); layout.order = [...seen, ...toolList().filter(k => !seen.includes(k))]; saveLayout();
};
$('tools').addEventListener('pointerup', letGo); $('tools').addEventListener('pointercancel', letGo);
$('tools').addEventListener('touchmove', e => { if (held?.on && e.cancelable) e.preventDefault() }, {passive: false});
$('tools').addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('.c'); if (b) colorMenu(b, +b.dataset.color) });
let keyT;
function setColor(i, hex) {
  useColor(i, hex); drawTools(); drawKey(); if (cur) for (const p of cur.s.pages()) drawMarks(p); panelSoon();
  clearTimeout(keyT); keyT = setTimeout(() => saveKey().catch(() => toast('The color was not saved. Try again.')), 500);
}
function colorMenu(btn, i) {
  closePop(); clearSel(); const at = btn.getBoundingClientRect();
  openMenu({getBoundingClientRect: () => at, inTools: true}, `<p class="keys"><b>Change color ${i + 1}: ${esc(names[i])}</b><br>Marks already made in it change too.</p><div class="sws">${SWATCHES.map(h => `<button data-a="${h}" style="--c:${h}" aria-label="${shades(h).n}" aria-pressed="${h === COLORS[i].h}"></button>`).join('')}</div><label>Any color <input type="color" id="anyC" value="${COLORS[i].p || BASE[i].h}"></label>${COLORS[i].p ? '<button data-a="base">Back to the original</button>' : ''}`, a => { closeMenu(); setColor(i, a === 'base' ? null : a) });
  $('anyC').oninput = e => setColor(i, e.target.value);
}
function customize() {
  const D = $('cust'), arrow = (k, d, t) => `<button type="button" data-mv="${d}" data-k="${k}" aria-label="Move ${TOOLS[k][0]} ${t}"><svg viewBox="0 0 24 24"><path d="${d < 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg></button>`;
  const fill = () => { const at = D.scrollTop, L = toolList(); if (custTab === 'keys') return fillKeys(); D.innerHTML = `${custTabs()}<h3>Colors</h3><section class="cc">${COLORS.map((c, i) => `<label><input type="color" data-i="${i}" value="${c.p || c.h}">${i + 1}. ${esc(names[i])}</label>`).join('')}</section>
<h3>Toolbar position</h3><section class="dk">${[['top', 'Top'], ['bottom', 'Bottom'], ['left', 'Left'], ['right', 'Right']].map(([k, t]) => `<button type="button" class="btn" data-dock="${k}" aria-pressed="${layout.dock === k}">${t}</button>`).join('')}</section>
<h3>Tools</h3><p>Untick a tool to hide it. You can also hold a tool in the toolbar and slide it to a new place.</p><section class="tt">${L.map((k, i) => `<article><label><input type="checkbox" data-k="${k}" ${layout.hide.includes(k) ? '' : 'checked'}>${icon(k, color)}${TOOLS[k][0]}</label>${i ? arrow(k, -1, 'earlier') : ''}${i < L.length - 1 ? arrow(k, 1, 'later') : '<span></span>'}</article>`).join('')}</section>
<div><button type="button" class="btn" data-reset>Reset all</button><button type="button" class="btn main" data-done>Done</button></div>`; D.scrollTop = at };
  fill(); if (!D.open) D.showModal();
  D.oninput = e => { const d = e.target.dataset; if (d.i != null) setColor(+d.i, e.target.value) };
  D.onchange = e => { if (custTab === 'keys') return keysChange(e); const d = e.target.dataset; if (d.i != null) return fill(); layout.hide = layout.hide.filter(k => k !== d.k); if (!e.target.checked) layout.hide.push(d.k); saveLayout() };
  D.onclick = e => {
    if (e.target === D) return D.close(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('done' in d) return D.close();
    if (d.tab) { custTab = d.tab; rec = null; D.scrollTop = 0; fill(); return D.querySelector('nav [aria-pressed=true]').focus() }
    if (custTab === 'keys') return keysClick(d);
    if (d.dock) layout.dock = d.dock;
    if (d.mv) { const o = toolList(), i = o.indexOf(d.k); o.splice(i, 1); o.splice(i + +d.mv, 0, d.k); layout.order = o }
    if ('reset' in d) { Object.assign(layout, {order: [], hide: [], dock: 'top'}); COLORS.forEach((c, i) => setColor(i, null)) }
    saveLayout(); fill(); if (d.mv) (D.querySelector(`[data-mv="${d.mv}"][data-k="${d.k}"]`) || D.querySelector(`[data-mv][data-k="${d.k}"]`))?.focus();
  };
}
$('tools').onclick = e => { const b = e.target.closest('button'); if (!b || Date.now() - heldEnd < 400) return; const d = b.dataset;
  if (d.tool === 'erase' && tool === 'erase') return swapEraser();
  if (d.color != null && +d.color === color && tool !== 'read' && tool !== 'erase') return $('menu').hidden ? colorMenu(b, color) : closeMenu();
  setTool({tool: d.tool, color: d.color == null ? null : +d.color, width: b.id === 'thick' ? (width + 1) % 3 : null}) };
$('undo').onclick = () => step(undo, redo); $('redo').onclick = () => step(redo, undo);
$('back').onclick = () => go('');
$('zoomI').onclick = () => userZoom(zoom * 1.2); $('zoomO').onclick = () => userZoom(zoom / 1.2);
$('pgN').onfocus = e => e.target.select();
$('pgN').onchange = e => { const n = parseInt(e.target.value); if (n) jump(clamp(n, 1, cur.d.pages)); $('pgN').value = cur.page; e.target.blur() };
$('pgN').onkeydown = e => { if (e.key === 'Enter') e.target.blur() };
const setPaper = p => { pagesEl.className = p === 'plain' ? '' : p; local.set('paper', p) };
$('more').onclick = () => {
  if (!$('menu').hidden) return closeMenu(); closePop(); $('more').setAttribute('aria-expanded', true); const p = local.get('paper', 'plain');
  openMenu($('more'), `<button data-a="fit">Fit page to width</button><button data-a="in">Zoom in</button><button data-a="out">Zoom out</button><hr>${[['plain', 'White paper'], ['warm', 'Warm paper'], ['night', 'Night paper']].map(([k, t]) => `<button data-a="${k}" aria-pressed="${k === p}">${t}</button>`).join('')}<hr><button data-a="tp">Copy this page's text</button><button data-a="ta">Copy all the text</button><hr><label><input type="checkbox" id="fing" ${fingerDraws() ? 'checked' : ''}>Fingers can mark</label><label><input type="checkbox" id="dtap" ${twoTap ? 'checked' : ''}>Pencil double-tap erases</label><button data-a="cust">Settings and shortcuts</button>${matchMedia('(pointer:fine)').matches ? `<hr><p class="keys"><b>Keys:</b> 1–7 colors (also colors selected text) · ${Object.keys(TOOLS).filter(k => sc.keys[k]).map(k => `${showKey(sc.keys[k])} ${TOOLS[k][0].toLowerCase()}`).join(' · ')} · L lock</p>` : ''}${downloads ? '<hr><button data-a="save">Download with marks</button>' : ''}<p class="keys">Version ${HL_V}</p>`, a => {
    if (a === 'in' || a === 'out') return userZoom(a === 'in' ? zoom * 1.2 : zoom / 1.2);
    closeMenu(); if (a === 'cust') customize(); else if (a === 'fit') { userZoom(fitWidth()); centre() } else if (a === 'save') exportPdf(); else if (a === 'tp' || a === 'ta') copyText(a === 'ta'); else setPaper(a);
  });
};

/* ---------- mouse buttons and keyboard shortcuts ----------
   Each mouse button is a slot with a tool and a stand-in shortcut. Where the browser reports the button, the button works directly;
   where Back or Forward is swallowed, Logi Options+ can be told to send the stand-in shortcut and the same slot answers. */
const SLOTS = [['wheel', 'Scroll wheel click', 1], ['upper', 'Upper side button', 4], ['lower', 'Lower side button', 3]];
const SC0 = () => ({mouse: {wheel: 'hl', upper: 'bx', lower: 'ul'}, alt: {wheel: 'Ctrl+Shift+1', upper: 'Ctrl+Shift+2', lower: 'Ctrl+Shift+3'}, keys: Object.fromEntries(Object.entries(TOOLS).map(([k, t]) => [k, t[2]]))});
const sc = SC0();
{ const s = local.get('shortcuts', null); if (s && typeof s === 'object') for (const g in sc) for (const k in sc[g]) { const v = s[g]?.[k]; if (typeof v === 'string' && v.length < 40 && (g !== 'mouse' || !v || TOOLS[v])) sc[g][k] = v } }
const saveKeys = () => { local.set('shortcuts', sc); drawTools() };
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const KEYNAME = {BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', Minus: '-', Equal: '='};
const showKey = c => c.split('+').map(p => p === 'Meta' ? (MAC ? 'Cmd' : 'Win') : p === 'Alt' && MAC ? 'Option' : KEYNAME[p] || p.replace(/^Numpad(.)/, 'Numpad $1')).join(' + ');
const howTo = k => [sc.keys[k] && showKey(sc.keys[k]), ...SLOTS.filter(s => sc.mouse[s[0]] === k).map(s => s[1].toLowerCase())].filter(Boolean).join(', ');
function comboOf(e) {
  if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Dead', 'Process', 'Unidentified'].includes(e.key) && !/^(Key|Digit|F\d)/.test(e.code || '')) return '';
  const code = e.code || '', base = /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : /^(Key|Digit)/.test(code) ? code.replace(/^(Key|Digit)/, '') : code || e.key; if (!base || base === '+') return '';
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', base].filter(Boolean).join('+');
}
// what a pressed key means: a mouse slot's stand-in first, then a tool. A plain letter also works with Shift or Caps Lock held
function findKey(e) {
  const c = comboOf(e); if (!c) return null;
  const s = SLOTS.find(s => sc.alt[s[0]] === c); if (s) return {id: s[0], k: sc.mouse[s[0]], how: `${s[1].toLowerCase()}, by ${showKey(c)}`, slot: true};
  const at = c => Object.keys(TOOLS).find(k => sc.keys[k] && sc.keys[k] === c), k = at(c) || (/^Shift\+[A-Z]$/.test(c) ? at(c.slice(6)) : null);
  return k ? {id: k, k, how: showKey(sc.keys[k])} : null;
}
function taken(c) {
  const p = c.split('+'), b = p.at(-1), cmd = p.includes('Ctrl') || p.includes('Meta');
  if (!cmd && !p.includes('Alt') && /^[1-7]$/.test(b) && p.length === 1) return `${b} picks color ${b}`;
  if (c === 'L') return 'L locks the page';
  if (/^(Arrow|Page|Home$|End$|Space$|Tab$|Enter$|NumpadEnter$|Escape$|Backspace$|Delete$)/.test(b) && p.length < 3) return 'That key moves around the page or closes things';
  if (cmd && (/^[ZYFC]$/.test(b) || /^(Minus|Equal|NumpadAdd|NumpadSubtract)$/.test(b))) return 'The highlighter already uses that for undo, search, copy or zoom';
  if (cmd && !p.includes('Alt') && /^[TWNQRLPSAVX0]$/.test(b)) return 'Your browser needs that one';
  return '';
}
const viewing = e => cur && !$('reader').hidden && !document.querySelector('dialog[open]') && !e.target.closest?.('input,textarea,select');
const testing = () => $('cust').open && custTab === 'keys';
// a shortcut always lands on its tool: pressing it again changes nothing. The eraser's own key still swaps back, as it always did
function useShortcut(h) {
  if (!h.k || drag) return;
  if (h.k === 'erase' && !h.slot) return swapEraser();
  setTool({tool: h.k}); toast(`${TOOLS[h.k][0]} (${h.how})`, 1400);
}
const btnDown = {}; let sideAt = 0;
function mouseButton(e) {
  const s = SLOTS.find(s => s[2] === e.button), test = testing(); if (!s) { if (test && e.type === 'mousedown' && e.button > 2) heard(`Your browser reports this as button ${e.button + 1}, which is not one of the three.`); return }
  const k = sc.mouse[s[0]]; if (!test && (!k || !viewing(e))) return; // unassigned buttons keep their normal browser job
  e.preventDefault(); if (e.button > 2) sideAt = Date.now();
  if (e.type === 'auxclick') return;
  const first = e.type === 'mousedown' || !btnDown[e.button]; btnDown[e.button] = e.type === 'mousedown'; if (!first) return; // some browsers send only the release
  if (rec) return heard(rec.g === 'alt' && rec.id === s[0] ? `Your browser sees the ${s[1].toLowerCase()} directly, so it needs no shortcut. Press Esc to keep the one it has.` : 'Press keys on the keyboard for this one, or Esc to cancel.');
  if (test) return heard(`${s[1]} detected: ${k ? TOOLS[k][0] : 'unassigned'}`, s[0]);
  useShortcut({k, how: s[1].toLowerCase(), slot: true});
}
for (const t of ['mousedown', 'mouseup', 'auxclick']) addEventListener(t, mouseButton, {capture: true, passive: false});
// if a browser goes Back anyway, stay in the PDF
const stayed = () => { if (cur && Date.now() - sideAt < 800 && location.hash.slice(1) !== cur.id) { history.pushState(null, '', '#' + cur.id); return true } };
let rec = null, custTab = 'bar', hitT;
function heard(text, id) {
  const o = $('scT'); if (!o) return; o.textContent = text; for (const a of $('cust').querySelectorAll('.hit')) a.classList.remove('hit'); o.classList.toggle('on', !!id);
  if (id) { $('cust').querySelector(`article[data-row="${id}"]`)?.classList.add('hit'); clearTimeout(hitT); hitT = setTimeout(() => { for (const a of $('cust').querySelectorAll('.hit')) a.classList.remove('hit') }, 1500) }
}
function record(g, id) { rec = {g, id}; fillKeys(); heard('Press the keys you want. Esc cancels, Backspace removes the shortcut.') }
addEventListener('keydown', e => {
  if (!testing()) return;
  if (!rec) { if (/INPUT|SELECT/.test(e.target.tagName) && !e.ctrlKey && !e.altKey && !e.metaKey) return; const h = findKey(e); if (h) { e.preventDefault(); if (!e.repeat) heard(`${showKey(comboOf(e))} detected: ${h.k ? TOOLS[h.k][0] : 'unassigned'}${h.slot ? ` (${SLOTS.find(s => s[0] === h.id)[1].toLowerCase()})` : ''}`, h.id) } return }
  e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  const {g, id} = rec, plain = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey, label = g === 'alt' ? SLOTS.find(s => s[0] === id)[1] : TOOLS[id][0];
  if (e.key === 'Escape') { rec = null; fillKeys(); return heard('Nothing changed.') }
  if (plain && (e.key === 'Backspace' || e.key === 'Delete')) { rec = null; sc[g][id] = ''; saveKeys(); fillKeys(); return heard(`${label} has no shortcut now.`) }
  const c = comboOf(e); if (!c) return; const no = taken(c); if (no) return heard(`${showKey(c)} is not free. ${no}. Try another.`);
  let from = ''; for (const G of ['alt', 'keys']) for (const k in sc[G]) if (sc[G][k] === c && !(G === g && k === id)) { sc[G][k] = ''; from = G === 'alt' ? SLOTS.find(s => s[0] === k)[1] : TOOLS[k][0] }
  rec = null; sc[g][id] = c; saveKeys(); fillKeys(); heard(`${label} is now ${showKey(c)}.${from ? ` It was taken from ${from}.` : ''} Press it to test.`);
}, true);
$('cust').addEventListener('cancel', e => { if (rec) { e.preventDefault(); rec = null; fillKeys(); heard('Nothing changed.') } });
$('cust').addEventListener('close', () => { rec = null });
const custTabs = () => `<h2>Settings</h2><nav>${[['bar', 'Toolbar and colors'], ['keys', 'Mouse & Keyboard Shortcuts']].map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${custTab === k}">${t}</button>`).join('')}</nav>`;
function fillKeys() {
  const D = $('cust'), at = D.scrollTop, was = document.activeElement?.dataset, said = $('scT')?.textContent;
  const key = (g, id, name) => { const on = rec?.g === g && rec.id === id, c = sc[g][id]; return `<button type="button" class="kb" data-rec="${g}" data-id="${id}" aria-pressed="${on}" aria-label="Shortcut for ${name}: ${c ? showKey(c) : 'none'}. Press to record a new one">${on ? 'Press keys…' : c ? esc(showKey(c)) : 'None'}</button>` };
  D.innerHTML = `${custTabs()}<output id="scT" aria-live="polite">${esc(said || 'Press a mouse button or a shortcut here to test it.')}</output>
<h3>Mouse buttons</h3><section class="ms">${SLOTS.map(([id, name]) => `<article data-row="${id}"><b>${name}</b><select data-slot="${id}" aria-label="${name} action"><option value="">Unassigned</option>${Object.entries(TOOLS).map(([k, t]) => `<option value="${k}" ${sc.mouse[id] === k ? 'selected' : ''}>${t[0]}</option>`).join('')}</select>${key('alt', id, name)}</article>`).join('')}</section>
<p>Nothing detected when you press a side button? Your browser is keeping it. In Logi Options+, set that button to a keyboard shortcut and enter the one shown beside it here.</p>
<h3>Keyboard</h3><p>Press a shortcut to record a new one.</p><section class="tt">${toolList().map(k => `<article data-row="${k}"><span class="nm">${icon(k, color)}${TOOLS[k][0]}</span>${key('keys', k, TOOLS[k][0])}</article>`).join('')}</section>
<div><button type="button" class="btn" data-defaults>Reset to Defaults</button><button type="button" class="btn main" data-done>Done</button></div>`;
  D.scrollTop = at; if (was?.rec) D.querySelector(`[data-rec="${was.rec}"][data-id="${was.id}"]`)?.focus({preventScroll: true}); else if (was?.slot) D.querySelector(`[data-slot="${was.slot}"]`)?.focus({preventScroll: true});
}
function keysChange(e) { const s = e.target.dataset.slot; if (!s) return; sc.mouse[s] = e.target.value; saveKeys(); heard(`${SLOTS.find(x => x[0] === s)[1]}: ${sc.mouse[s] ? TOOLS[sc.mouse[s]][0] : 'unassigned, so your browser uses it as normal'}. Press it to test.`) }
function keysClick(d) {
  if (d.rec) return rec?.g === d.rec && rec.id === d.id ? (rec = null, fillKeys(), heard('Nothing changed.')) : record(d.rec, d.id);
  if ('defaults' in d) { rec = null; Object.assign(sc, SC0()); saveKeys(); fillKeys(); heard('All shortcuts are back to the defaults.') }
}

/* ---------- double-click marks one word ---------- */
const SPLIT = /[\/|\u2013\u2014\u2190-\u21ff]/, EDGE = /[\s.,;:!?()[\]{}"'“”‘’«»…•▪*]/;
// the word under the point with its own left and right edges: no comma, bracket or neighbor across a slash
function wordAt(ws, x, y) {
  const near = ws.filter(w => x >= w.x - 1.5 && x <= w.X + 1.5 && y >= w.y - 1 && y <= w.Y + 1), hit = near.sort((a, b) => Math.abs((a.y + a.Y) / 2 - y) - Math.abs((b.y + b.Y) / 2 - y))[0]; if (!hit) return null;
  const grp = ws.filter(w => w.g === hit.g); if (!grp.every(w => w.lv)) return grp;
  const C = []; for (const w of grp) { meas.font = w.f; const full = meas.measureText(w.s).width || 1, q = w.src, px = q.P ? i => q.x + q.P[w.i + i] : i => w.x + (w.X - w.x) * meas.measureText(w.s.slice(0, i)).width / full; for (let i = 0; i < w.s.length; i++) C.push({c: w.s[i], w, x: px(i), X: px(i + 1)}) }
  let k = C.findIndex(o => o.w === hit && x <= o.X); if (k < 0) k = C.findLastIndex(o => o.w === hit); let a = 0, b = C.length;
  if (!SPLIT.test(C[k].c)) { a = k; while (a > 0 && !SPLIT.test(C[a - 1].c)) a--; b = k + 1; while (b < C.length && !SPLIT.test(C[b].c)) b++ }
  while (a < b && EDGE.test(C[a].c)) a++; while (b > a && EDGE.test(C[b - 1].c)) b--; if (a >= b) return null;
  const out = []; for (const o of C.slice(a, b)) { const l = out.at(-1); if (l && l.own === o.w) { l.X = o.X; l.s += o.c } else out.push({...o.w, own: o.w, x: o.x, X: o.X, s: o.c}) }
  return out;
}
stage.addEventListener('mousedown', e => { if (!e.button && e.detail > 1) e.preventDefault() }); // no stray browser selection
let quiet = 0, quietAt = 0; // clicks in a row that did not drag, from a mouse
stage.addEventListener('dblclick', async e => {
  if (e.button || quiet < 2 || !cur || moving || drag || !TEXT.has(tool)) return; quiet = 0; e.preventDefault();
  const me = cur, t = tool, sheet = sheetAt(e.clientX, e.clientY); if (!sheet) return; const p = +sheet.dataset.p, q = ptIn(sheet, e);
  closePop(); const all = await exactWords(p); if (cur !== me) return;
  if (!all.length) return toast('This page is a scan with no text to find words in. Drag to mark it instead.', 3500);
  const ws = wordAt(all, q.x, q.y); if (!ws) return;
  const r = toRects(ws); if (t === 'bx') for (const o of r) { o.x += .7; o.X -= .7; o.y -= 1.2; o.Y += .5 } // clear of tall letters, close at the sides
  const same = me.s.marks(p).find(([, m]) => m.t === t && num(m.c) === color && r.every(o => rects(m).some(q => sameLine(o, q) && q.x <= o.x + 1 && q.X >= o.X - 1)));
  if (same) return; // already marked just like this
  addText(p, t, ws, r);
});

/* ---------- auto-highlight: ChatGPT picks the phrases, the page colors them ---------- */
const KINDS = ['Definition', 'Treatment', 'Diagnosis', 'Signs and symptoms', 'Cause or risk factor', 'Easy to miss'];
const customKinds = () => names.every((n, i) => n === COLORS[i].n || n === KINDS[i]) ? [] : names.map((n, i) => n !== COLORS[i].n ? i : -1).filter(i => i >= 0);
const autoKinds = () => customKinds().length ? customKinds().map(i => [i, names[i]]) : KINDS.map((n, i) => [i, n]);
const bare = s => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// the text as flowing sentences: a new line only at a bullet, a gap or a change of size, so phrases are not cut where a line wraps
const BULLET = /^([•▪◦●○■□→➔✓*–-]|\(?\w{1,2}[.)])$/;
const pageLines = ws => ws.reduce((s, w, i) => { if (!i) return w.s; const a = ws[i - 1]; if (sameLine(a, w)) return s + (a.g !== w.g ? ' ' : '') + w.s; return s + (BULLET.test(w.s) || w.y - a.Y > .8 * w.h || w.Y < a.y || Math.abs(w.h - a.h) > .15 * w.h ? '\n' : ' ') + w.s }, '');
// a page as letters and digits only, remembering which word each came from and where whole words begin and end
function letters(ws) {
  let t = ''; const at = [], cut = new Set([0]); let g = null;
  ws.forEach((w, i) => { if (w.g !== g) cut.add(t.length); g = w.g; for (const ch of w.s) { const b = bare(ch); if (!b) cut.add(t.length); for (const c of b) { t += c; at.push(i) } } });
  cut.add(t.length); return {t, at, cut};
}
function spots(L, q, from = 0, to = L.t.length) {
  const out = []; if (q.length < 2) return out;
  for (let k = L.t.indexOf(q, from); k >= 0 && k + q.length <= to; k = L.t.indexOf(q, k + 1)) if (L.cut.has(k) && L.cut.has(k + q.length)) out.push(k);
  return out;
}
const MAXW = 7; // longer picks are sentences, not key words
// "treatment is [[adenosine]] or [[verapamil]]" gives the sentence and the key words inside it
function readKeys(q) {
  const keys = []; let ctx = '', last = 0;
  for (const m of q.matchAll(/\[\[(.+?)\]\]/g)) { ctx += bare(q.slice(last, m.index)); const k = bare(m[1]); keys.push({k, at: ctx.length, n: m[1].trim().split(/\s+/).length}); ctx += k; last = m.index + m[0].length }
  if (!keys.length) { ctx = bare(q); keys.push({k: ctx, at: 0, n: q.trim().split(/\s+/).length}) } else ctx += bare(q.slice(last));
  return {ctx, keys};
}
const wordsAt = (ws, L, k, n) => ws.slice(L.at[k], L.at[k + n - 1] + 1);
const hits = (m, ws) => rects(m).some(r => ws.some(w => { const x = (w.x + w.X) / 2, y = (w.y + w.Y) / 2; return x >= r.x && x <= r.X && y >= r.y && y <= r.Y }));
const keyMark = (p, c, ws) => ({p, id: 'm' + newId(), a: null, b: {t: 'hl', c, w: width, s: toText(ws), n: '', k: Date.now(), r: toRects(ws), au: 1}});
const gptRules = () => {
  const kinds = autoKinds(), trap = kinds.findIndex(([, n]) => n === 'Easy to miss') + 1;
  return `HOW TO MARK
Mark KEY WORDS only, never whole sentences or lines. Copy the sentence (or up to 15 words of it) word for word from the lecture, and put [[ ]] around just the 1 to 4 words that would be the answer to an exam question.
Good: The drug of choice for [[stable SVT]] is [[adenosine]] given as a [[6 mg]] rapid push
Bad: [[The drug of choice for stable SVT is adenosine given as a 6 mg rapid push]]
- Bracket each key word separately. Leave verbs and filler outside.
- The highlights must make sense on their own: also bracket the topic they belong to (the disease, drug, test or finding), so that [[adenosine]] is never marked without [[stable SVT]].
- Keep "not", "except", "never" or "contraindicated" inside the brackets when they change the meaning.
- For a table or list, copy the words of that row or bullet.
- Never reword, correct, shorten or add facts from outside the lecture. If something in it looks wrong, still copy it as written, and tell me after the code block.

CATEGORIES
${kinds.map(([, n], k) => `${k + 1} = ${n}`).join('\n')}
${trap ? `Use ${trap} for any easy-to-miss detail, even when it also fits another category.\n` : ''}Give each line the category of its bracketed words. If one sentence has key words from different categories, write it once per category.

ANSWER FORMAT
One code block, one line each: category | page | sentence with [[key words]]
2 | p12 | for [[stable SVT]] is [[adenosine]] given as a [[6 mg]] rapid push
Use the page numbers of the PDF.`;
};
const gptPrompt = () => `You are a medical school professor who writes board-style exam questions. Go through my lecture "${cur.d.name}" (${cur.d.pages} pages) and mark everything I could be tested on. Read it page by page, from the first page to the last, including tables, footnotes, boxes and the ends of lists. Do not skip a page or summarize.

GOAL
If these highlights were the ONLY thing I knew about this lecture, I should still ace the exam. Every question a professor could fairly write from it must be answerable from the highlighted words alone.

WHAT TO MARK
1. Most important: definitions, mechanisms, hallmark or pathognomonic findings, first-line treatment, drug of choice, gold standard and best initial test, diagnostic criteria.
2. Most testable: "most common", "first", "best", "only" and "always" statements, classic presentations, buzzwords, eponyms, triads, ECG, imaging or lab findings, and whatever separates two look-alike conditions.
3. Easy to miss: exceptions, contraindications, "not" and "except" statements, numbers, cutoffs, doses, durations and units, age or sex differences, side effects, drug interactions, special groups such as pregnancy, children or kidney disease, and single facts hidden in a long paragraph, table or footnote.
4. Anything the lecture itself stresses: repeated, bold, starred, or labeled as a note, pearl or "must know".
Do not mark titles, objectives, references, filler or common knowledge. If everything is marked, nothing stands out: when unsure, ask "could this be the answer to an exam question?" and mark it only if yes.

${gptRules()}

BEFORE YOU ANSWER
Test the goal: for each page, write yourself the likely exam questions (do not show them) and check that the highlighted words alone answer each one. Then go back over every page for missed numbers, exceptions, contraindications, table rows and the last items of lists. Add what you find. Check that each line is copied exactly.
If the whole lecture does not fit in one reply, do as many full pages as you can without cutting corners, then write under the code block "NEXT: page __". When I say "continue", go on from that page in the same format.
If you can only see part of the lecture, tell me which pages you could not read. Never guess what they say.`;
// second pass: shows ChatGPT what is already marked and asks only for what was missed
function gptCheck() {
  const list = [], none = [];
  for (let p = 1; p <= cur.d.pages; p++) { const got = cur.s.marks(p).filter(([, m]) => m.s).map(([, m]) => m.s); if (got.length) list.push(`p${p}: ${got.join('; ')}`); else if (cur.words[p]?.length) none.push(p) }
  return `Check my highlights of the lecture "${cur.d.name}" (${cur.d.pages} pages) for medical exams. Be a strict professor: find what was MISSED. The goal: if these highlights were the ONLY thing I knew about this lecture, I should still ace the exam. For each page, think of the questions a professor could write from it, and mark the answer to any question my highlights cannot answer yet. Read every page again and compare it with the list at the end.
Look above all for exceptions, contraindications, "not" and "except" statements, numbers, cutoffs, doses, units, "most common", "first-line" and "gold standard" statements, side effects, special groups, features that separate look-alike conditions, table rows, footnotes and the last items of lists.
Give only new highlights. Do not repeat what is on the list, and do not pad: if a page is complete, skip it.
${none.length ? `Pages with nothing marked yet, check these first: ${none.join(', ')}\n` : ''}
${gptRules()}

ALREADY MARKED
${list.join('\n') || 'Nothing yet'}`;
}
// accepts "2 | phrase", table rows and bulleted or bold variations
function readAnswer(t, kinds) {
  const out = [];
  for (const line of t.split('\n')) {
    const m = line.replace(/\*\*|`/g, '').match(/^[\s|>•*-]*(\d)\s*[|｜]\s*(.+?)[\s|]*$/); if (!m) continue;
    const kind = kinds[m[1] - 1]; if (!kind) continue;
    const pg = m[2].match(/^(?:p(?:age|g)?\.?\s*)?(\d{1,4})\s*[|｜]\s*(.+)$/i); out.push({c: kind[0], p: pg ? +pg[1] : 0, q: (pg ? pg[2] : m[2]).replace(/^["“]|["”]$/g, '')});
  }
  return out;
}
// how much of the text on both sides of a key word agrees with the sentence it was given in
function agree(t, i, ctx, at, n) { let a = 0, b = 0; while (a < at && t[i - 1 - a] === ctx[at - 1 - a]) a++; while (at + n + b < ctx.length && t[i + n + b] === ctx[at + n + b]) b++; return a + b }
async function applyAnswer(text) {
  const me = cur, found = readAnswer(text, autoKinds());
  if (!found.length) return toast('No highlights found in that text. Paste the lines that look like "2 | p12 | is [[adenosine]]".', 6000);
  toast('Highlighting…', 60000); await allText(me); if (cur !== me) return;
  const ops = [], used = new Set(), gone = new Set(), pages = []; let added = 0, missed = 0, already = 0, long = 0;
  for (let p = 1; p <= me.d.pages; p++) pages.push({p, ws: me.words[p] || [], L: letters(me.words[p] || [])});
  for (const h of found) {
    const {ctx, keys} = readKeys(h.q), homes = ctx ? pages.filter(x => x.L.t.includes(ctx)) : [];
    for (const {k, at, n} of keys) {
      if (n > MAXW) { long++; continue }
      const at1 = homes.flatMap(x => { const st = x.L.t.indexOf(ctx); return spots(x.L, k, st + at, st + at + k.length).map(i => ({x, i})) });
      const near = (a, b) => (b.x.p === h.p) - (a.x.p === h.p); let places = at1.sort(near);
      if (!places.length) { // the sentence was not copied exactly: take the spot whose neighbors fit best, or a phrase that appears only once
        const all = pages.flatMap(x => spots(x.L, k).map(i => ({x, i, f: agree(x.L.t, i, ctx, at, k.length)}))), here = all.filter(o => o.x.p === h.p);
        const best = l => l.filter(o => o.f >= 6).sort((a, b) => b.f - a.f || near(a, b)).slice(0, 1);
        places = best(here); if (!places.length) places = here.length === 1 ? here : best(all); if (!places.length && all.length === 1) places = all;
      }
      if (!places.length) { missed++; continue }
      let hit = false;
      for (const {x, i} of places) {
        const ws = wordsAt(x.ws, x.L, i, k.length); if (ws.some(w => used.has(w))) continue;
        const under = cur.s.marks(x.p).filter(([id, m]) => TEXT.has(m.t) && !gone.has(id) && hits(m, ws));
        if (under.some(([, m]) => !m.au || m.n || m.s.length <= toText(ws).length)) continue;
        for (const [id, m] of under) { gone.add(id); ops.push({p: x.p, id, a: m, b: null}) } // an older, longer auto-highlight gives way to the key words
        ws.forEach(w => used.add(w)); ops.push(keyMark(x.p, h.c, ws)); added++; hit = true; break;
      }
      if (!hit) already++;
    }
  }
  apply(ops);
  toast([`${added} key word${added === 1 ? '' : 's'} highlighted.`, long ? `${long} skipped for being too long.` : '', already ? `${already} already marked.` : '', missed ? `${missed} not found in this PDF.` : ''].filter(Boolean).join(' '), 7000);
}
function nameKinds() { if (!customKinds().length && names[5] !== KINDS[5]) { names = COLORS.map((c, i) => KINDS[i] || c.n); drawTools(); drawKey(); saveKey().catch(() => {}) } }
$('auto').onclick = () => {
  if (!$('menu').hidden) return closeMenu(); closePop(); clearSel();
  openMenu($('auto'), `<button data-a="ask">1. Copy the prompt for ChatGPT</button><button data-a="paste">2. Paste ChatGPT's answer</button><button data-a="check">3. Copy a check for missed facts</button><hr><button data-a="full">Copy prompt with all the text</button><hr><p class="keys">${autoKinds().map(([i, n]) => `<i class="sw" style="background:${COLORS[i].h}"></i>${esc(n)}`).join('<br>')}<br><br>Rename colors in the side panel to change these. Check the results.</p><hr><button data-a="rm">Remove auto-highlights</button>`, async a => {
    closeMenu(); const me = cur;
    if (a === 'ask') { nameKinds(); copy(gptPrompt()) }
    else if (a === 'check') { nameKinds(); toast('Getting the text…', 60000); await allText(me); if (cur === me) copy(gptCheck()) }
    else if (a === 'full') { nameKinds(); toast('Getting the text…', 60000); await allText(me); if (cur === me) copy(gptPrompt() + '\n\nThe lecture:\n' + Array.from({length: me.d.pages}, (_, i) => `\nPage ${i + 1}\n${me.text[i + 1] || '(image only)'}`).join('\n')) }
    else if (a === 'paste') { $('pasteT').value = ''; $('paste').showModal(); $('pasteT').focus() }
    else { const ops = []; for (let p = 1; p <= cur.d.pages; p++) for (const [id, m] of cur.s.marks(p)) if (m.au) ops.push({p, id, a: m, b: null}); apply(ops); toast(ops.length ? 'Auto-highlights removed. Undo brings them back.' : 'There are no auto-highlights in this PDF.') }
  });
};
$('pasteNo').onclick = () => $('paste').close();
$('pasteGo').onclick = () => { const t = $('pasteT').value; $('paste').close(); if (cur) applyAnswer(t) };

/* ---------- side panel ---------- */
let tab = 'marks', off = new Set(), panelT;
const panelSoon = () => { if ($('panel').hidden) return; clearTimeout(panelT); panelT = setTimeout(listMarks, 250) };
$('side').onclick = () => { const h = $('panel').hidden = !$('panel').hidden; $('side').setAttribute('aria-expanded', !h); if (!h) showTab(tab); draw() };
function showTab(t) { tab = t; for (const b of $('tabs').children) b.setAttribute('aria-selected', b.dataset.tab === t); for (const k of ['marks', 'find', 'toc']) $('p-' + k).hidden = k !== t; if (t === 'marks') listMarks(); if (t === 'toc') listToc() }
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) { showTab(t); if (t === 'find') $('find').focus() } };
function fillPanel() { $('find').value = ''; $('findS').textContent = ''; $('flist').innerHTML = ''; $('p-toc').innerHTML = ''; off.clear(); drawKey(); if (!$('panel').hidden) showTab(tab) }
function drawKey() { $('key').innerHTML = COLORS.map((c, i) => `<div><button class="dot" data-off="${i}" style="--c:${c.h}" aria-pressed="${!off.has(i)}" aria-label="Show ${esc(names[i])} marks"></button><input id="key${i}" value="${esc(names[i])}" maxlength="40" aria-label="What ${c.n.toLowerCase()} means"><output id="cnt${i}"></output></div>`).join('') }
$('key').onclick = e => { const i = e.target.dataset.off; if (i == null) return; off.has(+i) ? off.delete(+i) : off.add(+i); e.target.setAttribute('aria-pressed', !off.has(+i)); listMarks() };
$('key').onchange = async e => { const i = +e.target.id.slice(3); names[i] = e.target.value.trim() || COLORS[i].n; e.target.value = names[i]; drawTools(); try { await saveKey() } catch { toast('The color name was not saved. Try again.') } };
const ofPage = p => cur.s.marks(p).filter(([, m]) => !off.has(num(m.c)));
const top = m => bounds(m)?.y ?? 0;
function listMarks() {
  if (!cur) return; const cnt = Array(7).fill(0); let html = '';
  for (const p of cur.s.pages()) {
    for (const [, m] of cur.s.marks(p)) cnt[num(m.c)]++;
    const all = ofPage(p).sort((a, b) => top(a[1]) - top(b[1])); if (!all.length) continue;
    const ink = all.filter(([, m]) => m.p && !m.n).length; html += `<h3>Page ${p}</h3>`;
    for (const [id, m] of all) {
      if (m.p && !m.n) continue; const c = COLORS[num(m.c)] || COLORS[0], s = esc(m.s || ({area: 'Shaded area', note: 'Note', pen: 'Pen drawing', brush: 'Marker'})[m.t] || 'Marked band');
      const tag = m.t === 'st' ? 's' : ['ul', 'sq', 'bx'].includes(m.t) ? 'u' : 'mark';
      html += `<button class="item" data-p="${p}" data-id="${esc(id)}" style="--c:${tag === 'mark' ? c.h : c.l}"><${tag}>${s}</${tag}>${m.n ? `<em>${esc(m.n)}</em>` : ''}</button>`;
    }
    if (ink) html += `<button class="item" data-p="${p}"><small>${ink} drawn stroke${ink > 1 ? 's' : ''}</small></button>`;
  }
  $('mlist').innerHTML = html || '<p class="none">Nothing marked yet. Pick a tool above and drag across some text.</p>'; $('copyAll').hidden = !html;
  cnt.forEach((n, i) => { const o = $('cnt' + i); if (o) o.textContent = n || '' });
}
$('mlist').onclick = e => { const b = e.target.closest('.item'); if (!b) return; const p = +b.dataset.p, m = cur.s.marks(p).find(x => x[0] === b.dataset.id)?.[1]; jump(p, m ? Math.max(0, top(m) - 90) : 0); if (innerWidth <= 860) $('side').click(); if (m) setTimeout(() => openMark(p, b.dataset.id), 60) };
$('copyAll').onclick = () => {
  let out = cur.d.name + '\n';
  for (const p of cur.s.pages()) { const L = ofPage(p).filter(([, m]) => m.s || m.n).sort((a, b) => top(a[1]) - top(b[1])); if (L.length) out += `\nPage ${p}\n` + L.map(([, m]) => `- [${names[num(m.c)]}] ${m.s || ''}${m.n ? `${m.s ? '\n  Note: ' : 'Note: '}${m.n}` : ''}`).join('\n') + '\n' }
  copy(out);
};
let findT, findN = 0;
$('find').oninput = () => { clearTimeout(findT); findT = setTimeout(runFind, 300) };
async function runFind() {
  const q = $('find').value.trim().toLowerCase().replace(/\s+/g, ' '), n = ++findN, me = cur; $('flist').innerHTML = ''; $('findS').textContent = '';
  if (q.length < 2) return; let hits = 0, html = '';
  for (let p = 1; p <= me.d.pages; p++) {
    const ws = await getWords(p); if (n !== findN || cur !== me) return;
    let text = ''; const at = []; ws.forEach((w, i) => { if (i && ws[i - 1].g !== w.g) text += ' '; at.push(text.length); text += w.s });
    const low = text.toLowerCase(); let k = -1;
    while (hits < 200 && low.length === text.length && (k = low.indexOf(q, k + 1)) >= 0) {
      let a = at.findIndex((s, i) => s + ws[i].s.length > k), b = a; while (b + 1 < at.length && at[b + 1] < k + q.length) b++;
      hits++; html += `<button class="item" data-p="${p}" data-a="${a}" data-b="${b}" style="--c:${COLORS[0].h}"><small>Page ${p}</small><br>${esc((k > 40 ? '…' : '') + text.slice(Math.max(0, k - 40), k))}<mark>${esc(text.slice(k, k + q.length))}</mark>${esc(text.slice(k + q.length, k + q.length + 50))}</button>`;
    }
    if (p % 10 === 0 || p === me.d.pages) { $('flist').innerHTML = html; $('findS').textContent = p < me.d.pages ? `Searching page ${p} of ${me.d.pages}` : hits ? `${hits >= 200 ? 'First 200' : hits} match${hits > 1 ? 'es' : ''}` : 'No matches. Scanned pages have no searchable text.' }
    if (hits >= 200) { p = me.d.pages - 1 }
  }
}
$('flist').onclick = e => { const b = e.target.closest('.item'); if (!b) return; const p = +b.dataset.p, ws = cur.words[p].slice(+b.dataset.a, +b.dataset.b + 1), r = toRects(ws); if (innerWidth <= 860) $('side').click(); closePop(); clearSel(); jump(p, Math.max(0, r[0].y - 90)); sel = {p, ws, r}; preview2(); openSel() };
async function listToc() {
  const me = cur, el = $('p-toc'); if (el.innerHTML || !me?.pdf) return; el.innerHTML = '<p class="none">Reading the contents…</p>';
  const out = [], walk = (a, d) => { for (const x of a) { out.push([x.title, d, x.dest]); if (x.items?.length && d < 4) walk(x.items, d + 1) } };
  walk(await me.pdf.getOutline().catch(() => null) || [], 0); if (cur !== me) return;
  el.innerHTML = out.length ? out.map(([t, d], i) => `<button class="item" data-i="${i}" style="padding-left:${10 + d * 16}px">${esc(t)}</button>`).join('') : '<p class="none">This PDF has no table of contents built in.</p>';
  el.onclick = async e => { const b = e.target.closest('.item'); if (!b) return; try { let d = out[b.dataset.i][2]; if (typeof d === 'string') d = await me.pdf.getDestination(d); const p = typeof d[0] === 'number' ? d[0] : await me.pdf.getPageIndex(d[0]); if (innerWidth <= 860) $('side').click(); jump(p + 1) } catch { toast('That entry does not point to a page.') } };
}

/* ---------- download a copy with the marks drawn in ---------- */
// The marks in the copy are the very shapes drawn on screen (svgOf), turned into PDF drawing commands, so the two cannot drift apart.
function pathOps(d) {
  const T = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [], f = v => +v.toFixed(3), out = []; let i = 0, c = '', x = 0, y = 0, sx = 0, sy = 0; const n = () => +T[i++];
  while (i < T.length) {
    if (/^[a-z]$/i.test(T[i])) c = T[i++]; const r = c === c.toLowerCase(), C = c.toUpperCase();
    if (C === 'Z') { out.push('h'); x = sx; y = sy; continue }
    if (C === 'Q') { const a = n() + (r ? x : 0), b = n() + (r ? y : 0), X = n() + (r ? x : 0), Y = n() + (r ? y : 0); out.push(`${f(x + (a - x) * 2 / 3)} ${f(y + (b - y) * 2 / 3)} ${f(X + (a - X) * 2 / 3)} ${f(Y + (b - Y) * 2 / 3)} ${f(X)} ${f(Y)} c`); x = X; y = Y; continue }
    if (C === 'H') x = n() + (r ? x : 0); else if (C === 'V') y = n() + (r ? y : 0); else if (C === 'M' || C === 'L') { const a = n(), b = n(); x = a + (r ? x : 0); y = b + (r ? y : 0) } else break;
    out.push(`${f(x)} ${f(y)} ${C === 'M' ? 'm' : 'l'}`); if (C === 'M') { sx = x; sy = y; c = r ? 'l' : 'L' }
  }
  return out.join('\n');
}
function rectPath(x, y, w, h, r) {
  const a = Math.min(r, w / 2), b = Math.min(r, h / 2), k = .44772, f = v => +v.toFixed(3), p = (...v) => v.map(f).join(' '); if (!(a > 0 && b > 0)) return `${p(x, y, w, h)} re`;
  const X = x + w, Y = y + h;
  return `${p(x + a, y)} m ${p(X - a, y)} l ${p(X - a * k, y, X, y + b * k, X, y + b)} c ${p(X, Y - b)} l ${p(X, Y - b * k, X - a * k, Y, X - a, Y)} c ${p(x + a, Y)} l ${p(x + a * k, Y, x, Y - b * k, x, Y - b)} c ${p(x, y + b)} l ${p(x, y + b * k, x + a * k, y, x + a, y)} c h`;
}
function svgOps(html, alphas) {
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = html;
  const rgb = h => [1, 3, 5].map(i => +(parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join(' '), out = [];
  for (const e of g.children) {
    const a = k => e.getAttribute(k), v = k => num(a(k)), paint = k => /^#[0-9a-f]{6}$/i.test(a(k) || '') ? a(k) : '', F = paint('fill'), S = paint('stroke'); if (!F && !S) continue;
    const o = ['q'], op = a('opacity'); if (op) { alphas.add(op); o.push(`/A${op.replace(/\D/g, '')} gs`) }
    if (F) o.push(rgb(F) + ' rg'); if (S) o.push(`${rgb(S)} RG ${v('stroke-width') || 1} w ${a('stroke-linecap') === 'round' ? 1 : 0} J ${a('stroke-linejoin') === 'round' ? 1 : 0} j`);
    o.push(e.tagName === 'rect' ? rectPath(v('x'), v('y'), v('width'), v('height'), v('rx')) : pathOps(a('d') || ''), F && S ? 'B' : F ? 'f' : 'S', 'Q'); out.push(o.join('\n'));
  }
  return out.join('\n');
}
async function markedPdf(me) {
  const L = PDFLib, doc = await L.PDFDocument.load(await me.pdf.getData()), X = doc.context, N = L.PDFName.of;
  for (const p of me.s.pages()) {
    const marks = me.s.marks(p); if (!marks.length) continue;
    const pg = doc.getPage(p - 1), v = (await me.pdf.getPage(p)).getViewport({scale: 1}), [a, b, c, d, e, f] = lib.Util.inverseTransform(v.transform), M = [a, b, c, d, e, f];
    const form = (html, box, group) => {
      const alphas = new Set(), ops = svgOps(html, alphas), gs = {}; for (const o of alphas) gs['A' + o.replace(/\D/g, '')] = {Type: 'ExtGState', ca: +o, CA: +o};
      return X.register(X.flateStream(ops, {Type: 'XObject', Subtype: 'Form', FormType: 1, BBox: box, Matrix: M, Resources: {ExtGState: gs}, ...(group ? {Group: {Type: 'Group', S: 'Transparency', CS: 'DeviceRGB', I: true}} : {})}));
    };
    let hl = '', ov = ''; const notes = [];
    for (const [, m] of marks) {
      const note = m.t === 'note', [h, o] = svgOf(note ? m : {...m, n: ''}); hl += h; if (!note) ov += o; if (!m.n) { if (note) ov += o; continue }
      const at = bounds(m), tag = note ? o : svgOf(m)[1].slice(o.length), w = note ? 20 : 10; if (at) notes.push({text: m.n, tag, x: note ? at.x : at.X + 1, y: note ? at.y : at.y - 5, w, h: note ? 20 : 10.5, c: COLORS[num(m.c)] || COLORS[0]});
    }
    const page = [0, 0, v.width, v.height], ops = [];
    if (hl) ops.push(L.pushGraphicsState(), L.setGraphicsState(pg.node.newExtGState('Mark', X.obj({Type: 'ExtGState', BM: 'Multiply', ca: 1, CA: 1}))), L.drawObject(pg.node.newXObject('Marks', form(hl, page, true))), L.popGraphicsState()); // one layer, blended once
    if (ov) ops.push(L.pushGraphicsState(), L.setGraphicsState(pg.node.newExtGState('Line', X.obj({Type: 'ExtGState', BM: 'Normal', ca: 1, CA: 1}))), L.drawObject(pg.node.newXObject('Lines', form(ov, page))), L.popGraphicsState());
    if (ops.length) pg.pushOperators(...ops);
    if (hl && !pg.node.get(N('Group'))) pg.node.set(N('Group'), X.obj({Type: 'Group', S: 'Transparency', CS: 'DeviceRGB'})); // same screen colors in every PDF reader
    // a note stays readable in PDF readers, and looks like it does here
    for (const o of notes) {
      const s = 1, box = [o.x - s, o.y - s, o.x + o.w + s, o.y + o.h + s], P = [[0, 1], [2, 3]].map(([i, j]) => v.convertToPdfPoint(box[i], box[j])), k = [1, 3, 5].map(i => parseInt(o.c.h.slice(i, i + 2), 16) / 255);
      pg.node.addAnnot(X.register(X.obj({Type: 'Annot', Subtype: 'Text', Rect: [Math.min(P[0][0], P[1][0]), Math.min(P[0][1], P[1][1]), Math.max(P[0][0], P[1][0]), Math.max(P[0][1], P[1][1])], Contents: L.PDFHexString.fromText(o.text), Name: 'Comment', C: k, F: 4, AP: {N: form(o.tag, box)}})));
    }
  }
  return doc.save();
}
async function exportPdf() {
  closePop(); const me = cur; toast('Preparing your copy…', 60000);
  try {
    if (!window.PDFLib) await script('lib/pdf-lib.min.js');
    const data = new Blob([await markedPdf(me)], {type: 'application/pdf'});
    $('toast').hidden = true;
    await downloads.save({filename: me.d.name.replace(/[\\/:*?"<>|#&]+/g, ' ').trim() + ' - marked.pdf', data});
  } catch (e) { $('toast').hidden = true; if (e?.code !== 'declined') toast(/encrypt/i.test(e?.message || '') ? 'This PDF is protected against editing, so a marked copy cannot be made.' : 'The copy could not be saved here. Try again, or use a laptop browser.', 6000) }
}

/* ---------- keys, files, start ---------- */
addEventListener('keydown', e => {
  if (!cur || /INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) { if (e.key === 'Escape') closePop(); return }
  const k = e.key.toLowerCase(), short = findKey(e);
  if (short?.k && !e.target.closest?.('select')) { e.preventDefault(); if (!e.repeat) useShortcut(short); return }
  if (e.metaKey || e.ctrlKey) {
    if (k === 'z') { e.preventDefault(); e.shiftKey ? step(redo, undo) : step(undo, redo) } else if (k === 'y') { e.preventDefault(); step(redo, undo) }
    else if (k === 'f') { e.preventDefault(); if ($('panel').hidden) $('side').click(); showTab('find'); $('find').focus() }
    else if (k === 'c' && sel) copy(toText(sel.ws)); else if (k === '=' || k === '+') { e.preventDefault(); userZoom(zoom * 1.2) } else if (k === '-') { e.preventDefault(); userZoom(zoom / 1.2) }
    return;
  }
  if (e.key === 'Escape') { stopMove(); closePop(); clearSel(); closeMenu(); setTool({tool: 'read'}) }
  else if (k >= '1' && k <= '7') { const dot = !$('pop').hidden && $('pop').querySelector(`.dot[data-c="${k - 1}"]`); if (dot) dot.click(); else setTool({color: k - 1}) } // selected text or an open mark takes the color
  else if (k === 'arrowright') jump(Math.min(cur.page + 1, cur.d.pages)); else if (k === 'arrowleft') jump(Math.max(cur.page - 1, 1));
  else if (k === 'l') setLock((lock + 1) % 3);
});
if (LOCAL) {
  $('bakAll').onclick = () => saveBackup(library); $('bakOpen').onclick = () => $('bfile').click();
  $('bfile').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; for (const x of f) await openBackup(x) };
  const ios = /iPad|iPhone/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  $('ios').hidden = !ios || matchMedia('(display-mode:standalone)').matches || !!navigator.standalone;
}
$('add').onclick = () => $('file').click();
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f) };
$('q').oninput = drawLibrary;
$('cards').onclick = e => { const o = e.target.closest('[data-open]'), m = e.target.closest('[data-more]'); if (o) go(o.dataset.open); if (m) libraryMenu(m, m.dataset.more) };
addEventListener('dragover', e => { e.preventDefault(); if (!cur) document.body.classList.add('over') });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over') });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); const f = [...(e.dataTransfer?.files || [])]; if (f.length) { if (cur) go(''); addFiles(f) } });
addEventListener('popstate', () => stayed() || route()); addEventListener('hashchange', () => stayed() || route());
addEventListener('pagehide', () => { closePop(); sendMeta() });
document.addEventListener('visibilitychange', () => { if (document.hidden && cur) { sendMeta(); for (const p in cur.s.pend) cur.s.flush(+p) } });
// tabs and Home Screen apps can stay open for days, so look for a newer version when they come back
let looked = Date.now();
async function lookForUpdate() {
  if (document.hidden || Date.now() - looked < 60000) return; looked = Date.now();
  const v = await fetch(location.pathname, {cache: 'no-store'}).then(r => r.ok ? r.text() : '').then(t => t.match(/<html[^>]*data-v="([^"]+)"/)?.[1]).catch(() => null);
  if (v && v !== HL_V) $('upd').hidden = false;
}
document.addEventListener('visibilitychange', lookForUpdate); addEventListener('pageshow', lookForUpdate); setInterval(lookForUpdate, 600000);
$('upd').onclick = () => { $('upd').hidden = true; closePop(); sendMeta(); setTimeout(() => location.reload(), 400) };
let rs; addEventListener('resize', () => { closeMenu(); clearTimeout(rs); rs = setTimeout(draw, 150) });

async function start(state) {
  const T = local.get('tool', {}); if (TOOLS[T.tool]) tool = T.tool; color = clamp(num(T.color), 0, 6); width = clamp(num(T.width ?? 1), 0, 2); if (TOOLS[T.last] && T.last !== 'erase') lastTool = T.last;
  $('reader').dataset.dock = layout.dock; setLock(clamp(num(local.get('lock', 0)), 0, 2), false);
  setPaper(local.get('paper', 'plain'));
  const slow = setTimeout(() => { $('wait').textContent = 'This is taking longer than usual. Check your connection; your library will appear as soon as it answers.' }, 10000);
  const use = n => window.claude?.use ? claude.use(n).catch(() => null) : Promise.resolve(null);
  use('downloads').then(d => downloads = d);
  [db, assets] = await Promise.all([use('db'), use('assets')]);
  if (!db) { clearTimeout(slow); $('wait').textContent = LOCAL ? 'This browser is not letting the page keep files, so PDFs cannot be saved here. Private windows often do this; try a normal window.' : 'Your library cannot be reached from here. Open this page on claude.ai while signed in to your account.'; return }
  $('add').disabled = !assets; if (assets) showRoom(); else $('add').hidden = true;
  let first = true;
  db.collection('docs').onSnapshot(s => {
    library = s.docs.map(d => ({...d.data(), id: d.id})).filter(d => okId(d.asset) && Array.isArray(d.sizes)).map(d => ({...d, name: String(d.name || 'Untitled'), pages: num(d.pages)})).sort((a, b) => num(b.opened) - num(a.opened));
    if (first && s.metadata.fromCache && !library.length) return;
    if (first) {
      first = false; clearTimeout(slow); drawLibrary();
      for (const id in backup) if (!sessions.has(id) && location.hash !== '#' + id) { if (library.some(d => d.id === id)) { const x = new Session(id); x.closed = true } }
      if (!location.hash && state?.doc) history.replaceState(null, '', '#' + state.doc);
      route(state?.doc === location.hash.slice(1) ? state : null);
    } else if (!cur) drawLibrary();
    else { const d = library.find(x => x.id === cur.id); if (d) { cur.d = {...cur.d, name: d.name}; $('name').textContent = d.name } else if (!s.metadata.fromCache) { toast('This PDF was deleted on another device.'); go('') } }
  }, () => { clearTimeout(slow); $('wait').hidden = false; $('wait').textContent = 'The connection to your library was lost. Reload the page to continue.' });
  db.doc('settings/key').onSnapshot(s => { const n = s.exists && s.data().names; if (Array.isArray(n)) { const cs = s.data().colors; COLORS.forEach((c, i) => useColor(i, Array.isArray(cs) ? cs[i] : null)); if (cur) for (const p of cur.s.pages()) drawMarks(p); names = COLORS.map((c, i) => String(n[i] || c.n).slice(0, 40)); if (cur) { drawTools(); if (!$('key').contains(document.activeElement)) { drawKey(); if (!$('panel').hidden) listMarks() } } } }, () => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => cur ? {doc: cur.id, page: cur.page, zoom, dy: cur.sheets[cur.page] ? (stage.scrollTop - cur.sheets[cur.page].offsetTop + 10) / zoom : 0} : {});
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
