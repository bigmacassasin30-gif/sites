/* Builds the corrected PDF: a copy of the original with each correction written into empty space in its answer area.
   Nothing on the page is removed. A note that does not fit goes on a page added at the end. */
{
'use strict';
const RED = [0.70, 0.15, 0.12], INK = [0.09, 0.1, 0.11], GREY = [0.38, 0.4, 0.43];
const script = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => { s.remove(); no(new Error('library')); }; document.head.append(s); });
const grab = async u => { const r = await fetch(u); if (!r.ok) throw new Error('font'); return r.arrayBuffer(); };

/* notes: {p, rect, beside, covers:[{p,x,y,w,h}], num, tag, answer, why, printed, changed}; all rects in points from the top left */
async function make(bytes, view, notes, title, step) {
  await script('lib/pdf-lib.min.js'); await script('lib/fontkit.umd.min.js');
  const { PDFDocument, rgb, degrees } = PDFLib, col = c => rgb(...c);
  const doc = await PDFDocument.load(bytes, { updateMetadata: false }); doc.registerFontkit(fontkit);
  const [reg, bold] = await Promise.all(['fonts/DejaVuSansCondensed.ttf', 'fonts/DejaVuSansCondensed-Bold.ttf'].map(async u => doc.embedFont(await grab(u), { subset: true })));
  const known = new Set(reg.getCharacterSet()), clean = t => [...String(t || '').normalize('NFC').replace(/\t/g, '  ').replace(/\r\n?/g, '\n')].map(c => c === '\n' || known.has(c.codePointAt(0)) ? c : /\p{Extended_Pictographic}|\p{M}|\u200d|\ufe0f/u.test(c) ? '' : '?').join('');
  const wrap = (t, font, size, w) => { const out = []; for (const para of clean(t).split('\n')) { let line = ''; for (let word of para.split(/ +/)) { while (font.widthOfTextAtSize(word, size) > w) { let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > w) n--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n); if (!word) break; } if (!word) continue; const next = line ? line + ' ' + word : word; if (font.widthOfTextAtSize(next, size) > w) { out.push(line); line = word; } else line = next; } out.push(line); } while (out.length && !out[out.length - 1]) out.pop(); return out; };

  const pages = doc.getPages(), cache = new Map(), taken = new Map(), later = [];
  async function look(p) {                       // pixels, text and coordinates of one page
    if (cache.has(p)) return cache.get(p);
    const page = await view.getPage(p + 1), v1 = page.getViewport({ scale: 1 }), s = 2, v = page.getViewport({ scale: s }), c = document.createElement('canvas'); c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: x, viewport: v }).promise;
    const text = (await page.getTextContent()).items.filter(i => i.str.trim()).map(i => { const t = pdfjsLib.Util.transform(v1.transform, i.transform), h = Math.hypot(t[2], t[3]); return { s: i.str.trim(), x: t[4], b: t[5], w: i.width, h }; });
    const o = { s, W: v1.width, H: v1.height, px: x.getImageData(0, 0, c.width, c.height), v1, text, used: taken.get(p) || taken.set(p, []).get(p), turn: (page.rotate || 0) % 360, out: pages[p] }; c.width = 0; cache.clear(); cache.set(p, o); return o;
  }
  const ink = (o, x, y, bg) => { const i = (Math.round(y * o.s) * o.px.width + Math.round(x * o.s)) * 4, d = o.px.data; return Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 60; };
  const ground = (o, r) => { const n = new Map(), d = o.px.data; for (let y = r.y + 2; y < r.y + r.h - 2; y += 3) for (let x = r.x + 2; x < r.x + r.w - 2; x += 3) { const i = (Math.round(y * o.s) * o.px.width + Math.round(x * o.s)) * 4, k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; n.set(k, (n.get(k) || 0) + 1); } let b = '255,255,255', m = 0; for (const [k, v] of n) if (v > m) { m = v; b = k; } return b.split(',').map(Number); };
  /* the widest column of the answer area, without the narrow letter column, and its empty stretches */
  function room(o, r) {
    const bg = ground(o, r), edges = [r.x]; for (let x = r.x + 3; x < r.x + r.w - 3; x += 0.5) { let n = 0, t = 0; for (let y = r.y + 3; y < r.y + r.h - 3; y += 1.5) { t++; if (ink(o, x, y, bg)) n++; } if (t && n / t > 0.9) edges.push(x); } edges.push(r.x + r.w);
    let a = r.x, b = r.x + r.w, w = 0; for (let i = 1; i < edges.length; i++) if (edges[i] - edges[i - 1] > w) { w = edges[i] - edges[i - 1]; a = edges[i - 1]; b = edges[i]; }
    a += 4; b -= 4; const gaps = []; let from = null;
    for (let y = r.y + 2; y <= r.y + r.h - 1.5; y += 0.5) { let busy = y > r.y + r.h - 2; for (let x = a; x < b && !busy; x += 0.5) busy = ink(o, x, y, bg); for (const u of o.used) if (y > u.y - 2 && y < u.y + u.h + 2 && u.x < b && u.x + u.w > a) busy = true; if (!busy) { if (from === null) from = y; } else if (from !== null) { gaps.push({ y: from + 1.5, h: y - from - 3 }); from = null; } }
    return { x: a, w: b - a, gaps };
  }
  /* drawing in top-left points, also right on rotated pages */
  const at = (o, x, y) => o.v1.convertToPdfPoint(x, y);
  function box(o, x, y, w, h, fill, line) { const [x0, y0] = at(o, x, y), [x1, y1] = at(o, x + w, y + h); o.out.drawRectangle({ x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0), color: fill && col(fill), borderColor: line && col(line), borderWidth: line ? 1 : 0 }); }
  function say(o, t, x, y, size, font, c, extra = 0) { const [px, py] = at(o, x, y); o.out.drawText(t, { x: px, y: py, size, font, color: col(c), rotate: degrees(o.turn + extra) }); }
  const head = n => n.answer ? `${n.tag}: ${clean(n.answer)}` : n.tag;
  function card(n, w, size) { const H = wrap(head(n), bold, size + 1, w - 10), B = n.why ? wrap(n.why, reg, size, w - 10) : []; return { H, B, size, h: 6 + H.length * (size + 1) * 1.25 + B.length * size * 1.28 + (B.length ? 2 : 0) + 2 }; }
  function put(o, x, y, w, c) { box(o, x, y, w, c.h, [1, 1, 1], RED); let b = y + 4; for (const l of c.H) { b += (c.size + 1) * 1.25; say(o, l, x + 5, b - 2.2, c.size + 1, bold, RED); } if (c.B.length) b += 2; for (const l of c.B) { b += c.size * 1.28; if (l) say(o, l, x + 5, b - 1.8, c.size, reg, INK); } o.used.push({ x, y, w, h: c.h }); }

  notes = [...notes].sort((a, b) => a.p - b.p || a.rect.y - b.rect.y);
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i]; if (step) step(i, notes.length); const o = await look(n.p); let r = { ...n.rect };
    if (n.beside) { const right = Math.max(r.x + 60, ...o.text.filter(t => t.b > r.y && t.b - t.h < r.y + r.h && t.x < o.W * 0.9).map(t => t.x + t.w)) + 6; r = { x: right, y: r.y, w: o.W - 14 - right, h: Math.max(r.h, 40) }; }
    r.x = Math.max(1, r.x); r.y = Math.max(1, r.y); r.w = Math.min(r.w, o.W - r.x - 2); r.h = Math.min(r.h, o.H - r.y - 2);
    const areas = []; if (r.w > 50 && r.h > 12) areas.push(room(o, r));
    if (!n.beside && r.x > 110) { const left = room(o, { x: 8, y: r.y, w: r.x - 9, h: r.h }); if (left.w > 120) { const low = Math.max(r.y, ...o.text.filter(t => t.x > left.x - 4 && t.x < left.x + left.w && t.b > r.y && t.b - t.h < r.y + r.h).map(t => t.b + 6)); left.gaps = left.gaps.filter(g => g.y + g.h > low).map(g => g.y < low ? { y: low, h: g.h - (low - g.y) } : g); areas.push(left); } }      // below the choices, in the question's own cell
    const fit = (x, sizes, min) => { for (const q of areas) for (const size of sizes) { if (q.w < min) break; const c = card(x, Math.min(q.w, 330), size), g = q.gaps.find(g => g.h >= c.h); if (g) { put(o, q.x, g.y, Math.min(q.w, 330), c); return true; } } return false; };
    let done = fit(n, [8.5, 8, 7.5, 7], 90);
    if (!done) {                                  // not enough space: a short label here, the full note at the end
      later.push(n); const short = { ...n, tag: n.tag, why: `See note ${later.length} at the end.` };
      done = fit(short, [8, 7, 6.5], 60);
      if (!done) {                                // no empty space at all: along the edge of the page
        const t = `${head(n)}  (note ${later.length})`, size = 7.5, long = Math.min(o.H - 8, bold.widthOfTextAtSize(t, size) + 10); let y = Math.max(4, Math.min(r.y, o.H - long - 4)); for (const u of o.used) if (u.edge && y < u.y + u.h + 3 && y + long > u.y) y = Math.min(o.H - long - 4, u.y + u.h + 3);
        const busy = x0 => { let c = 0; for (let yy = y; yy < y + long; yy += 1) for (let x = x0; x < x0 + 13; x += 1) if (ink(o, x, yy, [255, 255, 255])) c++; return c; }, x = busy(o.W - 15) > busy(2) ? 2 : o.W - 15;      // the emptier edge
        box(o, x, y, 13, long, [1, 1, 1], RED); say(o, t, x + 9, y + long - 5, size, bold, RED, 90); o.used.push({ x, y, w: 13, h: long, edge: true });
      }
    }
    if (n.changed) for (const c of n.covers) {     // a line through the printed letter, which stays readable
      const k = c.p === n.p ? o : await look(c.p); const L = k.text.filter(t => t.b > c.y - 1 && t.b < c.y + c.h + 1 && t.x > c.x - 2 && t.x < c.x + c.w && /^[([]?[A-FX][)\].,*?/]{0,2}$/.test(t.s)).sort((a, b) => a.x - b.x)[0];
      if (L && n.printed && L.s.includes(n.printed[0])) { const [x0, y0] = at(k, L.x - 2, L.b - L.h * 0.34), [x1, y1] = at(k, L.x + L.w + 2, L.b - L.h * 0.34); k.out.drawLine({ start: { x: x0, y: y0 }, end: { x: x1, y: y1 }, thickness: 1.3, color: col(RED) }); break; }
    }
  }
  if (later.length) {                             // the notes that did not fit
    const { W, H } = { W: pages[0].getWidth(), H: pages[0].getHeight() }; let pg, y; const M = 48, fresh = () => { pg = doc.addPage([W, H]); y = H - M; }, line = (t, f, s, c, x = M) => { if (y < M) fresh(); if (t) pg.drawText(t, { x, y, size: s, font: f, color: col(c) }); y -= s * 1.38; };
    fresh(); line('Corrections', bold, 18, INK); y -= 2; for (const l of wrap(title, reg, 9, W - 2 * M)) line(l, reg, 9, GREY); y -= 10;
    later.forEach((n, i) => { if (y < M + 60) fresh(); for (const l of wrap(`Note ${i + 1}. ${n.num ? 'Question ' + n.num + ', p' : 'P'}age ${n.p + 1}`, bold, 10.5, W - 2 * M)) line(l, bold, 10.5, INK); for (const l of wrap(head(n) + (n.changed && n.printed ? ` (printed: ${n.printed})` : ''), bold, 10, W - 2 * M)) line(l, bold, 10, RED); for (const l of wrap(n.why, reg, 9.5, W - 2 * M)) line(l, reg, 9.5, INK); y -= 9; });
  }
  return { bytes: await doc.save(), added: later.length };
}
window.CorrectedPDF = { make };
}
