/* Finds the answers on samplex pages.
   Step 1  readPage()  turns one PDF page into plain facts: text, ruled lines, colours, ink.
   Step 2  findAnswers() looks at all pages of a file together and returns covers.
   All coordinates are PDF points from the top left of the page, so covers never depend on zoom. */
(function (root) {
  'use strict';
  const VERSION = 13;
  let OLD = false;        // true while the version 11 rules run, see findAnswers()
  const S = 2;            // pixels per point while reading
  const DARK = 165;       // a ruled line is darker than this
  const PALE = 228;       // second look for tables drawn with pale grey lines

  /* ---------- step 1: read one page ---------- */
  /* the text that can really be seen on a page, one entry per run */
  function wordsOf(page, tc, vp, px, cw, ch, s, pdfjs) {
    const items = [];
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const t = pdfjs.Util.transform(vp.transform, it.transform);
      const h = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 8;
      if (Math.abs(t[1]) > Math.abs(t[0])) continue;       // sideways text
      let bold = false;
      try { const f = page.commonObjs.get(it.fontName); bold = !!(f && (f.bold || /bold|black|heavy/i.test(f.name || ''))); } catch (e) { /* font not ready */ }
      const o = { s: it.str, x: t[4], y: t[5] - h * 0.86, b: t[5], w: it.width, h, bold };
      const c = colours(px, cw, ch, s, o); o.bg = c.bg; o.fg = c.fg;
      if (dist(c.bg, c.fg) < 22 && /[A-Za-z0-9]/.test(o.s)) continue;                 // left over text that is cropped or painted over
      const l = items[items.length - 1];       // some exports write every glyph on its own
      if (l && l.bold === bold && Math.abs(l.b - o.b) < 0.6 && Math.abs(l.h - o.h) < 0.6 && o.x - l.x - l.w < o.h * 0.17 && o.x - l.x - l.w > -o.h * 0.2) { l.s += o.s; l.w = o.x + o.w - l.x; continue; }
      items.push(o);
    }
    return items;
  }
  /* the same, from a page that is already drawn on a canvas: used for selecting and highlighting */
  async function words(page, pdfjs, drawn) {
    const vp = page.getViewport({ scale: 1 }), s = Math.min(S, drawn.width / vp.width), c = document.createElement('canvas'); c.width = Math.round(vp.width * s); c.height = Math.round(vp.height * s);
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(drawn, 0, 0, c.width, c.height); const px = x.getImageData(0, 0, c.width, c.height).data;
    const out = wordsOf(page, await page.getTextContent(), vp, px, c.width, c.height, s, pdfjs); c.width = 0; return out.map(o => ({ s: o.s, x: o.x, b: o.b, w: o.w, h: o.h }));
  }

  async function readPage(page, pdfjs) {
    const vp = page.getViewport({ scale: 1 });
    const W = vp.width, H = vp.height;
    const s = Math.min(S, 3400 / Math.max(W, H));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(W * s); canvas.height = Math.round(H * s);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale: s }) }).promise;
    const tc = await page.getTextContent();
    const cw = canvas.width, ch = canvas.height;
    const px = ctx.getImageData(0, 0, cw, ch).data;
    const lum = new Uint8Array(cw * ch);
    for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (px[i] * 77 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;

    const items = wordsOf(page, tc, vp, px, cw, ch, s, pdfjs);

    // text on a coloured bar that runs across the page: lecture titles and year bars
    for (const o of items) {
      if (dist(o.bg, [255, 255, 255]) < 40) continue; const y = Math.max(0, Math.min(ch - 1, Math.round((o.y - 0.5) * s))); let n = 0;
      for (let k = 0; k < 40; k++) { const i = (y * cw + Math.round(cw * (0.1 + k * 0.02))) * 4; if (dist([px[i], px[i + 1], px[i + 2]], o.bg) < 45) n++; }
      o.bar = n >= 26;
    }

    // ink map, 4pt cells: is anything drawn here?
    const gw = Math.ceil(W / 4), gh = Math.ceil(H / 4), ink = new Uint8Array(gw * gh);
    let inked = 0;
    for (let y = 0; y < ch; y++) { const gy = Math.min(gh - 1, (y / s / 4) | 0) * gw; for (let x = 0, k = y * cw; x < cw; x++, k++) if (lum[k] < 236) { inked++; ink[gy + Math.min(gw - 1, (x / s / 4) | 0)] = 1; } }

    const out = { w: W, h: H, items, hs: horizontals(lum, cw, ch, s, DARK), vs: verticals(lum, cw, ch, s, DARK), hp: horizontals(lum, cw, ch, s, PALE), vp: verticals(lum, cw, ch, s, PALE), ink, gw, inked: inked / (cw * ch) };
    canvas.width = canvas.height = 0;
    return out;
  }

  function colours(px, cw, ch, s, o) {
    const x0 = Math.max(0, Math.floor(o.x * s)), x1 = Math.min(cw - 1, Math.ceil((o.x + o.w) * s));
    const y0 = Math.max(0, Math.floor(o.y * s)), y1 = Math.min(ch - 1, Math.ceil((o.b + o.h * 0.15) * s));
    const n = new Map(); const step = Math.max(1, ((x1 - x0) / 160) | 0);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x += step) {
      const i = (y * cw + x) * 4, k = (px[i] >> 4 << 8) | (px[i + 1] >> 4 << 4) | (px[i + 2] >> 4); n.set(k, (n.get(k) || 0) + 1);
    }
    let best = 0xfff, bn = 0; for (const [k, v] of n) if (v > bn) { bn = v; best = k; }
    const un = k => [(k >> 8) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17], bg = un(best);
    let fg = bg, fs = 0; for (const [k, v] of n) { if (v < 3) continue; const c = un(k), d = dist(c, bg) * Math.min(1, v / 8); if (d > fs) { fs = d; fg = c; } }
    return { bg, fg };
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function horizontals(lum, cw, ch, s, DARK) {
    const min = 24 * s, open = [], done = [];
    for (let y = 0; y < ch; y++) {
      const runs = []; let a = -1, gap = 0, row = y * cw;
      for (let x = 0; x <= cw; x++) {
        const d = x < cw && lum[row + x] < DARK;
        if (d) { if (a < 0) a = x; gap = 0; } else if (a >= 0 && ++gap > 2) { if (x - gap + 1 - a >= min) runs.push([a, x - gap + 1]); a = -1; gap = 0; }
      }
      for (let i = open.length - 1; i >= 0; i--) {
        const o = open[i]; let hit = false;
        for (const r of runs) if (!r.used && r[0] < o.x1 && r[1] > o.x0 && Math.abs(r[0] - o.x0) < 12 && Math.abs(r[1] - o.x1) < 12) { r.used = hit = true; o.y1 = y + 1; o.x0 = Math.min(o.x0, r[0]); o.x1 = Math.max(o.x1, r[1]); break; }
        if (!hit) { done.push(o); open.splice(i, 1); }
      }
      for (const r of runs) if (!r.used) open.push({ x0: r[0], x1: r[1], y0: y, y1: y + 1 });
    }
    return done.concat(open).map(o => ({ x0: o.x0 / s, x1: o.x1 / s, y0: o.y0 / s, y1: o.y1 / s }));
  }

  function verticals(lum, cw, ch, s, DARK) {
    const min = 9 * s, segs = [];
    for (let x = 0; x < cw; x++) {
      let a = -1, gap = 0;
      for (let y = 0; y <= ch; y++) {
        const d = y < ch && lum[y * cw + x] < DARK;
        if (d) { if (a < 0) a = y; gap = 0; } else if (a >= 0 && ++gap > 2) {
          const e = y - gap + 1; if (e - a >= min) segs.push({ x0: x, x1: x + 1, y0: a, y1: e }); a = -1; gap = 0;
        }
      }
    }
    // join neighbouring pixel columns, drop filled areas and pictures
    segs.sort((p, q) => p.y0 - q.y0 || p.x0 - q.x0);
    const byX = new Map(), out = [];
    for (const g of segs) { const k = g.x0; (byX.get(k) || byX.set(k, []).get(k)).push(g); }
    for (const g of segs) {
      if (g.used) continue; const o = { ...g }; let cur = g;
      for (;;) { const n = (byX.get(cur.x0 + 1) || []).find(q => !q.used && Math.min(q.y1, cur.y1) - Math.max(q.y0, cur.y0) > 0.6 * Math.max(q.y1 - q.y0, cur.y1 - cur.y0)); if (!n) break; n.used = true; o.x1 = n.x1; o.y0 = Math.min(o.y0, n.y0); o.y1 = Math.max(o.y1, n.y1); cur = n; }
      if (o.x1 - o.x0 <= 3.2 * s) out.push({ x: (o.x0 + o.x1) / 2 / s, y0: o.y0 / s, y1: o.y1 / s });
    }
    return out;
  }

  /* ---------- helpers ---------- */
  const LETTER = /^[([]?\s*[A-FX]\s*[)\].,*?/&]{0,3}\s*([A-F]\s*[*?.]?)?$/;
  const mid = i => i.x + i.w / 2, midY = i => (i.y + i.b) / 2;

  const memo = new WeakMap();
  function joinV(vs, x, tol, gap = 4) {
    let m = memo.get(vs); if (!m) memo.set(vs, m = new Map()); const k = x + '|' + tol + '|' + gap; if (!m.has(k)) m.set(k, joined(vs, x, tol, gap));
    return m.get(k).map(r => [...r]);
  }
  function joined(vs, x, tol, gap) {             // y ranges where a ruled line stands at x
    const r = vs.filter(v => Math.abs(v.x - x) <= tol).map(v => [v.y0, v.y1]).sort((a, b) => a[0] - b[0]), out = [];
    for (const q of r) { const l = out[out.length - 1]; if (l && q[0] - l[1] <= gap) l[1] = Math.max(l[1], q[1]); else out.push([...q]); }
    return out;
  }
  function overlap(a, b) { const o = []; for (const p of a) for (const q of b) { const s = Math.max(p[0], q[0]), e = Math.min(p[1], q[1]); if (e - s > 5) o.push([s, e]); } return o; }
  function textLines(items) {
    const l = []; for (const i of [...items].sort((a, b) => a.b - b.b || a.x - b.x)) { const t = l.find(q => Math.abs(q.b - i.b) < Math.min(q.h, i.h) * 0.45); if (t) { t.items.push(i); t.h = Math.max(t.h, i.h); } else l.push({ b: i.b, h: i.h, items: [i] }); }
    for (const t of l) {
      t.items.sort((a, b) => a.x - b.x); t.x = t.items[0].x; t.r = Math.max(...t.items.map(i => i.x + i.w)); t.y = Math.min(...t.items.map(i => i.y));
      let s = '', e = null; for (const i of t.items) { if (e !== null && i.x - e > i.h * 0.15) s += ' '; s += i.s; e = i.x + i.w; } t.s = s.replace(/\s+/g, ' ').trim();
    }
    return l.sort((a, b) => a.b - b.b);
  }
  function hasInk(p, x0, y0, x1, y1) {      // ignores ruled lines that run across the whole cell
    const a = Math.ceil((x0 + 2) / 4), b = Math.floor((x1 - 2) / 4);
    for (let y = Math.ceil((y0 + 2) / 4); y < Math.floor((y1 - 2) / 4); y++) { let n = 0; for (let x = a; x < b; x++) n += p.ink[y * p.gw + x]; if (n && n < (b - a) * 0.9) return true; }
    return false;
  }

  /* ---------- table layouts ---------- */
  const pale = p => p._pale || (p._pale = { ...p, isPale: true, hs: p.hp, vs: p.vp.filter(v => v.y1 - v.y0 > 24) });
  function layoutsOf(p) {
    const a = fromLetters(p, []), b = fromLetters(pale(p), a);
    const all = [...a, ...b.map(g => ({ ...g, pale: true }))];
    return all.length ? all.concat(guess(p, all)) : guess(p, all);
  }
  /* A picture of a table has no text to read, but its ruled lines still show: a narrow column between two wide ones. */
  function guess(p0, known) {
    const p = pale(p0), xs = [], out = [];
    for (const v of p.vs.filter(v => v.y1 - v.y0 > 20)) { const x = xs.find(q => Math.abs(q.x - v.x) < 2); if (x) x.n += v.y1 - v.y0; else xs.push({ x: v.x, n: v.y1 - v.y0 }); }
    xs.sort((a, b) => a.x - b.x);
    for (const l of xs) for (const r of xs) {
      if (r.x - l.x < 8 || r.x - l.x > 45 || l.n < 40 || r.n < 40) continue;
      const g = shape(p, l.x, r.x, 0, 16); if (g) g.ys = joinV(p.vs.filter(v => Math.abs(v.x - l.x) < 3 || Math.abs(v.x - r.x) < 3).map(v => ({ ...v, x: 0 })), 0, 1, 16).filter(y => g.ys.some(z => z[0] < y[1] && z[1] > y[0]));
      if (!g || g.side !== 'right' || g.L > l.x - 100 || g.R < r.x + 100) continue;
      if (!OLD && p.vs.filter(v => Math.abs(v.x - (l.x + r.x) / 2) < 110 && g.ys.some(y => v.y0 < y[1] && v.y1 > y[0])).length > 16) continue;      // graph paper, such as an ECG strip
      const ys = g.ys.filter(y => y[1] - y[0] > 18 && !known.some(k => k.ys.some(z => Math.min(z[1], y[1]) - Math.max(z[0], y[0]) > 6)) && !p.items.some(i => midY(i) > y[0] && midY(i) < y[1]));
      if (ys.length) out.push({ ...g, ys, pale: true, guess: true, n: ys.reduce((n, y) => n + y[1] - y[0], 0) });
    }
    const pick = []; for (const g of out.sort((a, b) => b.n - a.n)) { g.ys = g.ys.filter(y => !pick.some(k => k.ys.some(z => Math.min(z[1], y[1]) - Math.max(z[0], y[0]) > 6))); if (g.ys.length) pick.push(g); }
    return pick;
  }
  function fromLetters(p, known) {
    const groups = [], loose = [];
    for (const i of p.items) {
      const t = i.s.trim(); if (!LETTER.test(t)) continue;
      if (known.some(g => g.ys.some(y => midY(i) > y[0] - 2 && midY(i) < y[1] + 2))) continue;
      const cx = mid(i), cy = midY(i); let l = null, r = null; if (p.vs.filter(v => v.y0 < cy && v.y1 > cy && Math.abs(v.x - cx) < 90).length > 14) continue;
      for (const v of p.vs) { if (v.y0 > cy + 1 || v.y1 < cy - 1) continue; if (v.x < cx - 1 && (!l || v.x > l.x)) l = v; if (v.x > cx + 1 && (!r || v.x < r.x)) r = v; }
      if (l && cx - l.x < 40 && (!r || r.x - l.x > 85) && !p.virtual) loose.push({ i, x: l.x, cx });
      if (!l || !r || r.x - l.x > 85 || r.x - l.x < 7) continue;
      const row = p.items.filter(o => o !== i && Math.abs(midY(o) - cy) < 4 && mid(o) > l.x && mid(o) < r.x); if (row.some(o => o.s.trim().length > 3)) continue;
      let g = groups.find(g => Math.abs(g.xl - l.x) < 3 && Math.abs(g.xr - r.x) < 3);
      if (!g) groups.push(g = { xl: l.x, xr: r.x, letters: [] }); g.letters.push(i);
    }
    const good = [];
    for (const g of groups) {
      g.letters.sort((a, b) => a.b - b.b);
      const L = g.letters.map(i => i.s.replace(/[^A-Z]/g, '').charCodeAt(0));
      let seq = 0; for (let k = 1; k < L.length; k++) if (L[k] === L[k - 1] + 1 && g.letters[k].b - g.letters[k - 1].b < 60) seq++;
      const dotted = g.letters.filter(i => /[.)]\s*$/.test(i.s)).length;
      if (known.length && g.letters.length < 2 && !g.letters[0].bold) continue;
      if (L.length >= 3 && seq / (L.length - 1) > 0.55) continue;                       // the A. B. C. D. choice column
      if (dotted === L.length && L.length >= 2 && seq >= 1) continue;
      const f = shape(p, g.xl, g.xr, g.letters.length); if (!f) continue;
      f.ys = f.ys.filter(y => y[1] - y[0] > 14 || g.letters.some(i => midY(i) > y[0] && midY(i) < y[1] && y[1] - y[0] > i.h * 1.02));
      if (p.isPale) f.ys = f.ys.filter(y => y[1] - y[0] > 18 && !known.some(k => k.ys.some(z => Math.min(z[1], y[1]) - Math.max(z[0], y[0]) > 6)));
      if (!f.ys.length) continue;
      const inCol = p.items.filter(i => i.x > g.xl - 3 && i.x + i.w < g.xr + 3 && f.ys.some(y => midY(i) > y[0] && midY(i) < y[1]) && (OLD || g.letters.includes(i) || !LETTER.test(i.s.trim()) || /[.)]/.test(i.s)));
      if (g.letters.length / Math.max(1, inCol.length) < 0.4) continue;
      good.push(f);
    }
    // the line on the right of the letters is missing: use the left edge of the rationale text instead
    if (!good.length && !known.length && loose.length >= 2) {
      const x = loose[0].x, L = loose.filter(o => Math.abs(o.x - x) < 3 && Math.abs(o.cx - loose[0].cx) < 4);
      const right = p.items.filter(i => i.x > loose[0].cx + 4 && L.some(o => Math.abs(o.i.b - i.b) < 40)).map(i => i.x), xr = Math.min(...right) - 3;
      if (L.length >= 2 && xr > loose[0].cx + 3 && xr - x < 85) return fromLetters({ ...p, _pale: null, virtual: true, vs: p.vs.concat(joinV(p.vs, x, 2.5).map(r => ({ x: xr, y0: r[0], y1: r[1] }))) }, known).map(g => ({ ...g, virtual: true }));
    }
    return good.filter(Boolean).filter((g, i, a) => !a.some((o, j) => j !== i && o.votes > g.votes && !(g.xr < o.xl || g.xl > o.xr) ));
  }

  /* a picture that touches one border hides it for a stretch; the other border shows that the table goes on */
  function bridge(a, b) { const o = []; for (const r of a) { const l = o[o.length - 1]; if (l && b.some(q => q[0] <= l[1] + 3 && q[1] >= r[0] - 3)) l[1] = r[1]; else o.push([...r]); } return o; }
  function shape(p, xl, xr, votes, gap) {   // where the table, question and rationale columns are
    let a = joinV(p.vs, xl, 2.5, gap), b = joinV(p.vs, xr, 2.5, gap);
    if (!OLD) { const a0 = a; a = bridge(a, b); b = bridge(b, a0); }
    const ys = overlap(a, b); if (!ys.length) return null;
    const top = ys[0][0], bot = ys[ys.length - 1][1], span = ys.reduce((n, r) => n + r[1] - r[0], 0);
    let L = xl, R = xr;
    for (const h of p.hs) if (h.y1 > top - 3 && h.y0 < bot + 3 && h.x0 < xl + 8 && h.x1 > xl - 8 || h.y1 > top - 3 && h.y0 < bot + 3 && h.x0 < xr + 8 && h.x1 > xr - 8) { L = Math.min(L, h.x0); R = Math.max(R, h.x1); }
    for (const v of p.vs) if (v.y1 - v.y0 > 14 && v.y1 > top && v.y0 < bot) { L = Math.min(L, v.x); R = Math.max(R, v.x); }
    const textR = Math.max(xr, ...p.items.filter(i => i.b > top && i.y < bot && i.x > xr).map(i => i.x + i.w)); if (textR > R) R = Math.min(p.w, textR + 2);
    const strong = x => joinV(p.vs, x, 2).reduce((n, r) => n + Math.max(0, Math.min(r[1], bot) - Math.max(r[0], top)), 0) > span * 0.45;
    const cols = [...new Set(p.vs.filter(v => v.x < xl - 4 && strong(v.x)).map(v => Math.round(v.x * 2) / 2))].sort((a, b) => a - b);
    const g = { xl, xr, ys, L, R, votes };
    if (R - xr > 55) { g.side = 'right'; g.a0 = xl; const c = cols.filter(x => xl - x > 55); g.q0 = c.length ? c[c.length - 1] : L; g.q1 = xl; }
    else {
      g.side = 'last'; const c = cols.filter(x => xl - x > 80 && x - L > 80);
      if (c.length) { g.a0 = c[c.length - 1]; g.q1 = g.a0; const d = cols.filter(x => g.a0 - x > 55); g.q0 = d.length ? d[d.length - 1] : L; } else { g.a0 = xl; g.q0 = L; g.q1 = xl; }
    }
    return g;
  }

  /* ---------- rows of a table page ---------- */
  function rowsOf(p0, g) {
    const p = g.pale ? pale(p0) : g.virtual ? { ...p0, vs: p0.vs.concat(g.ys.map(r => ({ x: g.xr, y0: r[0], y1: r[1] }))) } : p0, B = [];
    for (const h of p.hs) {
      const q = h.x1 >= g.q1 - 3 && Math.min(h.x1, g.q1) - Math.max(h.x0, g.q0) > (g.q1 - g.q0) * 0.82;      // crosses the question column
      const a = (!g.pale || g.guess) && h.x0 <= g.xl + 2 && h.x1 >= g.xr - 2;                                            // or the answer letter cell
      if (g.guess ? a : q || a) { if (h.y1 - h.y0 > 5) B.push(h.y0, h.y1); else B.push((h.y0 + h.y1) / 2); }
    }
    for (const i of p.items) if (i.x < g.xl - 6 && i.x + i.w > g.xr + 6 && g.ys.some(y => i.b > y[0] - 3 && i.y < y[1] + 3)) B.push(i.y - 1.5, i.b + i.h * 0.32);   // a title that runs across the columns
    B.sort((a, b) => a - b); const cut = []; for (const y of B) if (!cut.length || y - cut[cut.length - 1] > 2.5) cut.push(y);
    const edge = [0, ...cut, p.h], rows = [];
    for (let k = 0; k + 1 < edge.length; k++) {
      let y0 = edge[k], y1 = edge[k + 1]; const zones = g.ys.map(r => [Math.max(r[0], y0), Math.min(r[1], y1)]).filter(r => r[1] - r[0] > 6);
      if (!zones.length) continue;
      if (!k) { const t = [...joinV(p.vs, g.q0, 3), ...joinV(p.vs, g.L, 3)].filter(r => r[0] <= zones[0][0] + 2 && r[1] >= zones[0][0]).map(r => r[0]); y0 = Math.min(zones[0][0], y1, ...t); }
      if (k + 2 === edge.length) y1 = zones[zones.length - 1][1];
      const zy0 = zones[0][0], zy1 = zones[zones.length - 1][1];
      let inside = p.items.filter(i => midY(i) > y0 - 0.5 && midY(i) < y1 + 0.5);
      const cross = inside.filter(i => i.x < g.xl - 6 && i.x + i.w > g.xr + 6), low = Math.max(...cross.map(i => i.b + i.h * 0.32));
      if (cross.length && inside.some(i => i.y > low - 2 && mid(i) > g.xl && mid(i) < g.xr && LETTER.test(i.s.trim())) && low < zones[0][1] - 8) {   // title and question share a band
        y0 = low; zones[0][0] = Math.max(zones[0][0], low); inside = inside.filter(i => midY(i) > low); rows.push({ head: true, y0: y0 - 1, y1: y0 });
        rows.push(...makeRows(p, g, inside, y0, y1, zones[0][0], zy1)); continue;
      }
      if (cross.length) { rows.push({ head: true, y0, y1 }); continue; }
      rows.push(...makeRows(p, g, inside, y0, y1, zy0, zy1));
    }
    return rows;
  }
  function makeRows(p, g, inside, y0, y1, zy0, zy1) {
    const q = inside.filter(i => mid(i) < g.q1), letters = inside.filter(i => midY(i) > zy0 - 1 && midY(i) < zy1 + 1 && mid(i) > g.xl && mid(i) < g.xr && LETTER.test(i.s.trim()));
    const lines = textLines(q), heads = [];
    const isNum = i => /^\d{1,3}\s*[.)]?$/.test(i.s.trim()), textX = Math.min(g.L + 45, ...q.filter(i => !isNum(i)).map(i => i.x));
    for (const i of q) if (isNum(i) && i.x + i.w <= textX + 1) heads.push({ n: +i.s.match(/\d+/)[0], y: i.y, own: true });
    const ownN = heads.length; lines.forEach((l, k) => { const m = l.s.match(/^(\d{1,3})\s*[.)](?!\d)/); if (m && l.x < g.q0 + 32 && !heads.some(h => Math.abs(h.y - l.y) < 5) && (!ownN || letters.length > 1)) heads.push({ n: +m[1], y: l.y, first: k === 0 }); });
    if (letters.length >= 2) {              // no ruled line between questions: split where number and letter start together
      const pairs = letters.map(l => ({ l, h: heads.find(h => Math.abs(h.y - l.y) < 7) }));
      if (pairs.every(o => o.h)) {
        pairs.sort((a, b) => a.l.y - b.l.y); const out = []; const cuts = pairs.map(o => Math.min(o.h.y, o.l.y) - 3);
        const part = (a, b) => inside.filter(i => midY(i) > a && midY(i) <= b);
        if (cuts[0] - zy0 > 9) out.push(row(p, g, part(zy0 - 1, cuts[0]), [], [], zy0, cuts[0], zy0, cuts[0]));
        pairs.forEach((o, k) => { const e = k + 1 < cuts.length ? cuts[k + 1] : zy1; out.push(row(p, g, part(cuts[k], e), [o.l], [o.h], cuts[k], e, cuts[k], e)); });
        return out;
      }
      const distinct = [...letters].sort((a, b) => a.b - b.b);
      const all = p.hs.concat(p.hp), cutsAt = [];      // a border that is broken or pale still separates two answers
      for (let k = 1; k < distinct.length; k++) {
        const h = heads.find(h => h.y > distinct[k - 1].y - 2 && h.y < distinct[k].b + 2 && h.y > distinct[k - 1].y + 6) , lo = distinct[k - 1].b, hi = h ? Math.min(h.y + 3, distinct[k].y + 2) : distinct[k].y;
        const c = all.filter(l => l.y0 > lo && l.y0 < hi && l.y1 - l.y0 < 5 && (l.x1 >= g.q1 - 7 && l.x0 < g.q1 - (g.q1 - g.q0) * 0.25 && l.x0 > g.L - 6 || l.x0 <= g.xl + 2 && l.x1 >= g.xr - 2 && l.x1 < g.xr + 6)).sort((a, b) => b.y0 - a.y0)[0];
        if (c) cutsAt.push((c.y0 + c.y1) / 2);
      }
      if (cutsAt.length === distinct.length - 1 && distinct.length <= 6 && heads.length >= 1) {
        const e = [y0, ...cutsAt, y1]; return e.slice(1).flatMap((b, k) => makeRows(p, g, inside.filter(i => midY(i) > e[k] - 0.5 && midY(i) < b + 0.5), e[k], b, Math.max(zy0, e[k]), Math.min(zy1, b)));
      }
      if (distinct[distinct.length - 1].b - distinct[0].b > 24) { const r = row(p, g, inside, letters, heads, y0, y1, zy0, zy1); r.flag = 'More than one answer letter in this row. Check that it holds one question only.'; return [r]; }
    }
    return [row(p, g, inside, letters, heads, y0, y1, zy0, zy1)];
  }
  function row(p, g, inside, letters, heads, y0, y1, zy0, zy1) {
    const q = inside.filter(i => mid(i) < g.q1), ans = inside.filter(i => mid(i) >= g.a0 && midY(i) > zy0 - 1);
    const right = Math.min(p.w, Math.max(g.R, ...ans.map(i => i.x + i.w + 1.5)));
    const ql = textLines(q), at = ans.map(i => i.s).join(' ').trim();
    const h = heads.find(h => h.own) || heads.find(h => h.first) || (letters.length ? heads[0] : null);
    const r = { y0, y1, x: g.a0 + 0.8, y: zy0 + 0.6, r: right, b: zy1 - 0.6, num: h ? h.n : null, letter: letters.length > 0, printed: [...letters].sort((a, b) => a.b - b.b || a.x - b.x).map(i => i.s.replace(/[\s()\[\].,:*?]+/g, '')).join(' ').trim(), ql, at, ink: at.length > 0 || (g.side === 'right' ? hasInk(p, g.xr + 2, zy0, right - 2, zy1) : hasInk(p, g.a0 + 2, zy0, g.xl - 2, zy1)) };
    const label = /^((answers?|key|correct|rationales?|explanations?|ratio|page|no\.?|item|&|and|\/|:)\s*)+$/i;
    if (!r.letter && r.num === null && !q.length && y1 - y0 < 26 && ans.length && ans.every(i => dist(i.bg, [255, 255, 255]) > 40)) r.head = true;
    if (!r.letter && (label.test(at) || (at && /^[\d\s–.-]+$/.test(at) && r.num === null))) r.head = true;
    // text that spills over the ruled line above or below stays covered too
    for (const i of ans) { if (i.b + i.h * 0.2 > r.b && i.b < y1 + 3) r.b = Math.max(r.b, Math.min(i.b + i.h * 0.22, y1 + 2)); if (i.y < r.y && i.y > y0 - 3) r.y = Math.max(y0 - 2, i.y); }
    return r;
  }

  /* ---------- choices marked by colour, bold or underline ---------- */
  const CHOICE = /^\(?([A-Fa-f])\s*[.)]\s*/;
  const MARK = /\s*(\(?\s*(correct answer|correct|answer)\s*\)?|[✓✔☑★]|\*+)\s*$/i;
  function clues(p, lines, bottom = 1e9) {
    const ch = []; let last = null;
    for (const l of lines) { const m = l.s.match(CHOICE); if (m) { last = { k: m[1].toUpperCase(), lines: [l] }; ch.push(last); } else if (last && l.b - last.lines[last.lines.length - 1].b < l.h * 2) last.lines.push(l); else last = null; }
    if (ch.length < 2) return [];
    for (const c of ch) {
      const it = c.lines.flatMap(l => l.items), n = it.reduce((a, i) => a + i.s.length, 0);
      const vote = f => { const m = new Map(); for (const i of it) { const k = JSON.stringify(f(i)); m.set(k, (m.get(k) || 0) + i.s.length); } return JSON.parse([...m].sort((a, b) => b[1] - a[1])[0][0]); };
      c.items = it; c.bg = vote(i => i.bg); c.fg = vote(i => i.fg); c.bold = it.reduce((a, i) => a + (i.bold ? i.s.length : 0), 0) / n > 0.6;
      c.under = it.reduce((a, i) => a + (p.hs.some(h => h.y0 < bottom - 4 && h.y0 > i.b - 0.5 && h.y0 < i.b + 3.5 && h.y1 - h.y0 < 2 && h.x0 < i.x + i.w * 0.15 && h.x1 > i.x + i.w * 0.85 && c.lines.some(l => l.items.includes(i) && h.x0 > l.x - 3 && h.x1 < l.r + 3)) ? i.s.length : 0), 0) / n > 0.6;
      c.mark = MARK.test(c.lines[c.lines.length - 1].s) && !/^(both|none|all)/i.test(c.lines[0].s.replace(CHOICE, ''));
    }
    const odd = new Set(), rest = (c, t) => ch.filter(o => o !== c).every(t);
    if (ch.length >= 3) for (const c of ch) {
      if (rest(c, o => dist(o.bg, c.bg) > 38) && rest(c, o => ch.filter(z => z !== c).every(z => dist(z.bg, o.bg) < 30))) odd.add(c);
      if (rest(c, o => dist(o.fg, c.fg) > 95) && Math.max(...c.fg) - Math.min(...c.fg) > 60) odd.add(c);
      if (c.bold && rest(c, o => !o.bold)) odd.add(c);
      if (c.under && rest(c, o => !o.under)) odd.add(c);
    }
    if (ch.filter(c => c.mark).length === 1) odd.add(ch.find(c => c.mark));
    // every choice of the question is redrawn the same way, so the redrawn one does not stand out
    if (odd.size) return ch.map(c => {
      const o = ch.find(z => !odd.has(z)) || c, x = Math.min(...c.items.map(i => i.x)) - 5, y = Math.min(...c.items.map(i => i.y)) - 1.2, r = Math.max(...c.items.map(i => i.x + i.w)) + 6, b = Math.max(...c.items.map(i => i.b + i.h * 0.26)) + 0.6;
      return { x, y, w: r - x, h: b - y, kind: 'clue', bg: o.bg, fg: o.fg, text: c.items.map(i => ({ s: i.s.replace(/[✓✔☑★]|\*+$/g, '').replace(/\(\s*correct( answer)?\s*\)/i, ''), x: i.x - x, y: i.b - y, w: i.bold ? 0 : i.w, h: i.h })).filter(i => i.s.trim()) };
    });
    return [];
  }

  /* ---------- tables where the rationale cell itself says "Answer: C" ---------- */
  const CELL = /^\s*(correct\s+)?(answer|ans)\s*[:.\-]\s*\(?[A-F]?\b/i;
  function answerCells(p) {
    const cols = [], all = p.vs.concat(p.vp.filter(v => v.y1 - v.y0 > 24)), hl = p.hs.concat(p.hp);
    for (const i of p.items) {
      if (!CELL.test(i.s)) continue; const cy = midY(i); let l = null, r = null;
      for (const v of all) { if (v.y0 > cy || v.y1 < cy) continue; if (v.x < i.x + 2 && (!l || v.x > l.x)) l = v; if (v.x > i.x + i.w - 2 && (!r || v.x < r.x)) r = v; }
      if (!l || !r || i.x - l.x > 40 || r.x - l.x < 60) continue;
      if (!cols.some(c => Math.abs(c.l - l.x) < 4 && Math.abs(c.r - r.x) < 4)) cols.push({ l: l.x, r: r.x });
    }
    for (const c of cols) {
      const left = all.filter(v => v.x < c.l - 60).map(v => v.x); c.q = Math.max(...cols.filter(o => o.r < c.l - 40).map(o => o.r), Math.min(...left, c.l - 150));
      c.ys = overlap(joinV(all, c.l, 2.5), joinV(all, c.r, 2.5)).filter(y => y[1] - y[0] > 12);
      c.cut = hl.filter(h => h.x0 <= c.l + 5 && h.x1 >= c.r - 5).map(h => (h.y0 + h.y1) / 2).sort((a, b) => a - b);
    }
    return cols.filter(c => c.ys.length).sort((a, b) => a.l - b.l);
  }

  /* ---------- pages without an answer column ---------- */
  const ANSWER = /^(the\s+)?(correct\s+)?(answers?|ans|key|rationales?|ratio|explanations?)\b\s*(is)?\s*[:.\-–=]/i;
  const INLINE = /\b(correct\s+answer|answer|ans)\s*(is)?\s*[:\-–=]\s*\(?[A-F]\b/i;
  const KEYHEAD = /^\s*(answers?(\s*key)?|key(\s+to\s+correction)?|answers?\s*(&|and)\s*(rationales?|explanations?)|rationales?)\s*:?\s*$/i;

  function columns(p) {
    const items = p.items.filter(i => i.b > p.h * 0.04 && i.y < p.h * 0.965), m = p.w / 2;
    const L = items.filter(i => i.x + i.w < m + 4), Rr = items.filter(i => i.x > m - 4);
    if (items.length > 12 && Rr.length > items.length * 0.25 && L.length + Rr.length > items.length * 0.97) return [{ x0: Math.min(...L.map(i => i.x)), x1: m - 2, lines: textLines(L) }, { x0: Math.min(...Rr.map(i => i.x)), x1: Math.max(...Rr.map(i => i.x + i.w)) + 4, lines: textLines(Rr) }];
    if (!items.length) return [];
    return [{ x0: Math.min(...items.map(i => i.x)), x1: Math.max(...items.map(i => i.x + i.w)) + 4, lines: textLines(items) }];
  }

  /* ---------- step 2: the whole file ---------- */
  /* Corrections made by hand are stored against question keys. Keys therefore always follow the version 11 numbering:
     a question found by both gets the old key, and one that only the newer rules find gets a key starting with r. */
  function findAnswers(pages) {
    OLD = true; let was; try { for (const p of pages) p._pale = null; was = search(pages); } finally { OLD = false; }
    for (const p of pages) p._pale = null; const now = search(pages), map = {}, used = new Set(); let n = 0;
    const at = {}; now.pages.forEach((p, k) => p.covers.forEach(c => (at[c.item] = at[c.item] || []).push([k, c])));
    for (const key in now.items) {
      let best = null, most = 0; for (const [k, c] of at[key] || []) for (const o of was.pages[k].covers) { if (used.has(o.item) || o.kind !== c.kind) continue; const h = Math.min(c.y + c.h, o.y + o.h) - Math.max(c.y, o.y), w = Math.min(c.x + c.w, o.x + o.w) - Math.max(c.x, o.x); if (h > 0 && w > 0 && h * w > most && (h > c.h * 0.5 || h > o.h * 0.5)) { most = h * w; best = o.item; } }
      if (!best && !(at[key] || []).length && was.items[key] && !used.has(key) && was.items[key].num === now.items[key].num) best = key;
      if (best) used.add(best); map[key] = best || 'r' + (++n);
    }
    const items = {}; for (const k in now.items) { items[map[k]] = now.items[k]; if (at[k]) delete now.items[k].spot; } for (const p of now.pages) for (const c of p.covers) c.item = map[c.item];
    return { version: VERSION, pages: now.pages, items };
  }
  function search(pages) {
    const out = pages.map(() => ({ covers: [], flags: [], veil: false })), items = {};
    const newItem = (pi, num, flag) => { const n = Object.keys(items).length, key = 'q' + (n + 1); items[key] = { num, page: pi, label: num === null ? 'p' + (pi + 1) : String(num) }; if (flag) out[pi].flags.push(flag); return key; };
    const own = pages.map(layoutsOf);
    const lay = pages.map((p, k) => {
      if (own[k].length) return own[k];
      for (const d of [1, -1, 2, -2, 3, -3]) for (const g of own[k - d] || []) {
        const q = g.virtual ? { ...p, vs: p.vs.concat(joinV(p.vs, g.xl, 2.5).map(r => ({ x: g.xr, y0: r[0], y1: r[1] }))) } : g.pale ? pale(p) : p;
        const s = shape(q, g.xl, g.xr, 0); if (s) { s.virtual = g.virtual; s.pale = g.pale; } if (s && s.side === g.side && s.ys.reduce((n, r) => n + r[1] - r[0], 0) > 24) return [s];
      }
      return [];
    });
    const nextRow = k => pages[k] && lay[k].length ? lay[k].flatMap(g => rowsOf(pages[k], g)).sort((a, b) => a.y0 - b.y0)[0] : null;
    let cellKey = null; const zones = {};
    let tail = null;                         // number of a question that starts under the last row of a page
    let prev = null;                         // last row of the previous page: {key,row,page}
    let state = { key: null, num: null, mode: 'q', open: false };
    pages.forEach((p, pi) => {
      const o = out[pi], chars = p.items.reduce((n, i) => n + i.s.trim().length, 0);
      if (chars < 40 && p.inked > 0.03 && !lay[pi].length) { o.veil = true; state = { key: null, num: null, mode: 'q', open: false }; o.flags.push('This page is a scan or picture, so its text can\u2019t be read. Add covers by hand.'); prev = null; return; }
      const cells = lay[pi].length ? [] : answerCells(p);
      if (cells.length) {
        prev = null; tail = null;
        for (const c of cells) {
          const e = [0, ...c.cut, p.h];
          for (let k = 0; k + 1 < e.length; k++) for (const y of c.ys) {
            const y0 = Math.max(e[k], y[0]), y1 = Math.min(e[k + 1], y[1]); if (y1 - y0 < 7) continue;
            const a = p.items.filter(i => mid(i) > c.l && mid(i) < c.r && midY(i) > y0 && midY(i) < y1); if (!a.length || /^(rationale|answers?|explanation|&|and|\s)+$/i.test(a.map(i => i.s).join(' '))) continue;
            const ql = textLines(p.items.filter(i => mid(i) > c.q && mid(i) < c.l && midY(i) > y0 && midY(i) < y1)), m = ql.length && ql[0].s.match(/^(\d{1,3})\s*[.)]/);
            const key = !m && !a.some(i => CELL.test(i.s)) && cellKey ? cellKey : newItem(pi, m ? +m[1] : null); cellKey = key;
            o.covers.push({ x: c.l + 0.8, y: y0 + 0.6, w: c.r - c.l - 1.6, h: y1 - y0 - 1.2, item: key, kind: 'ans' });
            { const t = a.map(i => i.s).join(' ').match(/\b(?:answer|ans)\s*[:.\-]\s*\(?([A-F])\b/i); if (t && !items[key].printed) items[key].printed = t[1].toUpperCase(); }
            for (const z of clues(p, ql, y1)) o.covers.push({ ...z, item: key, qy: y0 + 2 });
          }
          zones[pi] = (zones[pi] || []).concat(c.ys);
        }
        return;
      }
      cellKey = null;
      if (!lay[pi].length) { prev = null; tail = null; state = freeText(p, pi, o, items, newItem, state); return; }
      state = { key: null, num: null, mode: 'q', open: false };
      const rows = lay[pi].flatMap(g => rowsOf(p, g).map(r => ({ ...r, g }))).sort((a, b) => a.y0 - b.y0);
      let first = true, last = null;
      for (const r of rows) {
        if (r.head) { first = false; last = null; continue; }
        const text = r.ql.map(l => l.s).join(' '); let key = null;
        if (first && r.num === null && tail !== null && (r.letter || r.ink)) r.num = tail;
        if (r.g.guess) { if (r.ink) o.covers.push({ x: r.x, y: r.y, w: r.r - r.x, h: r.b - r.y, item: newItem(pi, null, 'The questions here are inside a picture. The covers were placed from the table lines alone, so check them.'), kind: 'ans' }); first = false; last = null; continue; }
        if (first && prev) {
          if (r.num === null && !r.letter) key = prev.key;
          else if (r.letter && !prev.row.letter && (prev.row.num === null) !== (r.num === null)) key = prev.key;
          else if (r.letter && !prev.row.letter && r.num === null && prev.row.num === null && /^([a-z]|[B-F]\s*[.)])/.test(text)) key = prev.key;
        }
        // an empty question cell at the foot of a page: its question stands in the middle of the cell on the next page
        const ahead = !OLD && r === rows[rows.length - 1] && !first && r.ink && r.num === null && !r.letter && !r.ql.length && nextRow(pi + 1);
        const starts = ahead && !ahead.head && ahead.num !== null && ahead.ql.length && ahead.ql[0].y - ahead.y0 > 25;
        if (!starts && !key && last && r.num === null && !(r.letter && last.group.letter) && last.group.num !== null && (text.replace(CHOICE, '').length < 25 || CHOICE.test(text))) key = last.key;
        if (key && r.num !== null && items[key].num === null) { items[key].num = r.num; items[key].label = String(r.num); }
        if (!key) {
          if (!r.letter && !r.ink && r.num === null) { first = false; last = null; continue; }
          let flag = null;
          if (r.flag) flag = r.flag;
          else if (r.num === null && !r.letter && !starts) flag = 'A row here has no question number and no answer letter.';
          key = newItem(pi, r.num, flag);
        }
        if (r.ink) o.covers.push({ x: r.x, y: r.y, w: r.r - r.x, h: r.b - r.y, item: key, kind: 'ans' });
        else if (r.num !== null && !items[key].spot && r.b - r.y > 12) items[key].spot = { p: pi, x: +r.x.toFixed(2), y: +r.y.toFixed(2), w: +(r.r - r.x).toFixed(2), h: +(r.b - r.y).toFixed(2) };      // the answer cell is empty
        if (r.printed && !items[key].printed) items[key].printed = r.printed;
        for (const c of clues(p, r.ql, r.y1)) o.covers.push({ ...c, item: key, qy: r.y0 + 2 });
        first = false; const same = last && last.key === key ? last.group : null;
        last = { key, row: r, page: pi, group: { num: r.num !== null ? r.num : same ? same.num : items[key].num, letter: r.letter || !!(same && same.letter) } };
      }
      prev = last;
      const g0 = lay[pi][lay[pi].length - 1], end = rows.length ? Math.max(...rows.map(r => r.y1)) : 1e9; tail = null;
      for (const i of p.items) if (i.y > end - 1 && i.y < p.h * 0.93 && i.x < g0.L + 40 && i.x > g0.L - 2 && /^\d{1,3}\s*[.)]?$/.test(i.s.trim())) tail = +i.s.match(/\d+/)[0];
      // join touching covers of the same question
      o.covers.sort((a, b) => a.y - b.y);
      for (let k = 0; k < o.covers.length; k++) { const a = o.covers[k]; if (a.kind !== 'ans') continue; for (let j = k + 1; j < o.covers.length; j++) { const b = o.covers[j]; if (b.kind === 'ans' && b.item === a.item && Math.abs(a.x - b.x) < 3 && b.y - a.y - a.h < 5) { const e = Math.max(a.y + a.h, b.y + b.h); a.w = Math.max(a.w, b.w); a.h = e - a.y; o.covers.splice(j--, 1); } } }
      // anything that looks like an answer letter in a narrow cell but is not covered
      const covered = i => o.covers.some(c => mid(i) > c.x && mid(i) < c.x + c.w && midY(i) > c.y && midY(i) < c.y + c.h);
      if (lay[pi].some(g => p.items.some(i => LETTER.test(i.s.trim()) && mid(i) > g.xl && mid(i) < g.xr && g.ys.some(y => midY(i) > y[0] && midY(i) < y[1]) && !covered(i)))) o.flags.push('An answer letter may be showing on this page.');
    });
    const tables = lay.some(l => l.length), keyed = Object.keys(items).some(k => items[k].keyed);
    pages.forEach((p, k) => {
      const o = out[k];
      if (!o.covers.length && !o.veil && !(keyed && !tables) && p.items.filter(i => CHOICE.test(i.s.trim())).length >= 3) {
        if (tables) { o.veil = true; o.flags.push('Questions were found on this page, but the answers could not be placed. The page stays hidden until you check it.'); }
        else o.flags.push('Questions were found on this page, but no answers.');
      }
      const zone = y => (zones[k] || []).some(z => y > z[0] - 2 && y < z[1] + 2) || lay[k].some(g => g.ys.some(z => y > z[0] - 2 && y < z[1] + 2));
      if (tables && !o.veil) { const out = p.items.filter(i => !zone(midY(i))); const near = out.some(q => /^\d{1,3}\s*[.)](?!\d)/.test(q.s.trim()) && q.x < p.w * 0.25 && ['B', 'C', 'D'].every(c => out.some(i => i.y > q.y && i.y < q.y + 190 && CHOICE.test(i.s.trim()) && i.s.trim().replace('(', '')[0].toUpperCase() === c)));
        if (near) { o.veil = true; o.flags.push('Some questions on this page have no cover. The page stays hidden until you check it.'); } }
      for (const b of pictures(p, o.covers, zone)) {
        if (!OLD && p.vp.filter(v => v.x > b.x && v.x < b.x + b.w && v.y0 < b.y + b.h && v.y1 > b.y).length > 40) continue;      // an ECG on graph paper belongs to the question
        o.covers.push({ ...b, kind: 'ans', item: newItem(k, null, 'A wide picture on this page may hold questions and answers. It stays covered until you check it.') }); }
    });
    // number the unnumbered ones by their place on the page
    const seen = {}; for (const k in items) if (items[k].num === null) { const p = items[k].page; seen[p] = (seen[p] || 0) + 1; items[k].label = 'p' + (p + 1) + '-' + seen[p]; }
    for (const o of out) o.flags = [...new Set(o.flags)];
    return { version: VERSION, pages: out, items };
  }

  function pictures(p, covers, zone) {            // wide drawn areas that hold no readable text and are not covered
    const out = []; let y0 = -1, L = 1e9, R = 0; const gh = p.ink.length / p.gw;
    for (let y = 0; y <= gh; y++) {
      let a = -1, b = -1, n = 0; if (y < gh) for (let x = 0; x < p.gw; x++) if (p.ink[y * p.gw + x]) { if (a < 0) a = x; b = x; n++; }
      const Y = y * 4 + 2, busy = y < gh && n > 0 && b - a > p.gw * 0.6 && !p.items.some(i => Y > i.y - 3 && Y < i.b + 5) && !covers.some(c => Y > c.y && Y < c.y + c.h) && !zone(Y);
      const blank = y < gh && n === 0;
      if (busy) { if (y0 < 0) { y0 = y; L = a; R = b; } L = Math.min(L, a); R = Math.max(R, b); out.end = y; }
      else if (y0 >= 0 && !(y < gh && y - out.end < 6 && (blank || n && !p.items.some(i => Y > i.y - 3 && Y < i.b + 5)))) { if (out.end - y0 > 18) out.push({ x: L * 4 - 2, y: y0 * 4 - 2, w: (R - L + 1) * 4 + 4, h: (out.end - y0 + 1) * 4 + 4 }); y0 = -1; L = 1e9; R = 0; }
    }
    return out;
  }

  function freeText(p, pi, o, items, newItem, st) {
    const cols = columns(p); let asked = 0, found = 0;
    if (cols.reduce((n, c) => n + c.lines.filter(l => /^\d{1,3}\s*[.):]\s*(answer|ans)\b/i.test(l.s)).length, 0) >= 3) st = { key: null, num: null, mode: 'key', open: false, y0: null };
    for (const c of cols) {
      const L = c.lines; let q = null;
      const close = (y) => { if (st.open && st.y0 !== null && y - st.y0 > 4) { if (st.mode === 'key' && st.minX < st.x0 - 1 && st.b1 > st.y0 && y - st.b1 > 3) { o.covers.push({ x: st.minX - 3, y: st.b1, w: c.x1 - st.minX + 3, h: y - st.b1, item: st.key, kind: 'ans' }); y = st.b1; } o.covers.push({ x: st.x0, y: st.y0, w: c.x1 - st.x0, h: y - st.y0, item: st.key, kind: 'ans' }); found++; } st.y0 = null; };
      const endQ = has => { if (q) { const k = clues(p, q.lines); for (const x of k) { if (!st.key) st.key = newItem(pi, q.num); o.covers.push({ ...x, item: st.key, qy: q.y }); found++; }
        if (!OLD && !has && !st.key && q.lines.filter(l => CHOICE.test(l.s)).length >= 2) { st.key = newItem(pi, q.num); items[st.key].spot = { p: pi, x: +c.x0.toFixed(2), y: +(q.y - 2).toFixed(2), w: +(c.x1 - c.x0).toFixed(2), h: +(q.lines[q.lines.length - 1].b - q.y + 6).toFixed(2), beside: true }; }      // no answer printed
        q = null; } };
      if (st.open && L.length) { st.y0 = L[0].y - 2; st.x0 = c.x0 - 3; }
      L.forEach((l, k) => {
        const top = l.y - 2, up = L[k - 1];
        if (st.mode === 'key' && st.open && up && l.y - up.b > 26) { close(up.b + up.h * 0.35); st.open = false; }
        if (KEYHEAD.test(l.s) && l.s.length < 40) { endQ(); close(top); st.open = false; st.mode = 'key'; st.num = null; st.key = null; return; }
        if (/^\s*questions?\s*:?\s*$/i.test(l.s)) { endQ(); close(top); st = { key: null, num: null, mode: 'q', open: false, y0: null }; return; }
        const m = l.s.match(/^(\d{1,3})\s*[.)\-:]\s*(.*)$/), n = m ? +m[1] : null;
        if (st.mode === 'key') {
          const many = [...l.s.matchAll(/(\d{1,3})\s*[.)\-:]?\s*([A-F])(?![a-z])/g)];
          if (many.length > 1) {
            close(top); st.open = false; st.minX = 1e9; const cw = (l.r - l.x) / l.s.length;
            many.forEach((e, j) => { const key = link(items, pi, +e[1], newItem), x = l.x + (e.index + e[1].length) * cw + 1, r = j + 1 < many.length ? l.x + many[j + 1].index * cw - 2 : l.r + 4; o.covers.push({ x, y: top, w: r - x, h: l.b + l.h * 0.25 - top, item: key, kind: 'ans' }); found++; });
            o.flags.push('Answers sit side by side on one line here. Check that each cover matches its number.'); return;
          }
          if (m && (st.num === null || n > st.num && n <= st.num + 3)) {
            close(top); st.num = n; st.key = link(items, pi, n, newItem); { const t = m[2].match(/^(?:answer\s*[:.\-]?\s*)?\(?([A-F])(?![A-Za-z])/i); if (t && !items[st.key].printed) items[st.key].printed = t[1].toUpperCase(); } st.open = true; st.y0 = top; st.minX = 1e9; st.b1 = l.b + l.h * 0.3;
            const f = l.items[0], own = /^\d{1,3}\s*[.)\-:]?\s*$/.test(f.s); st.x0 = own ? f.x + f.w + 2 : f.x + f.w * (String(n).length + 1.6) / f.s.length;
          }
          else if (st.open) st.minX = Math.min(st.minX, l.x);
          return;
        }
        if (m && m[2] && (st.num === null || n === st.num + 1 || n === 1) && !(st.open && n !== st.num + 1)) { endQ(); close(top); st.open = false; st.num = n; st.key = null; asked++; q = { num: n, y: l.y, lines: [] }; return; }
        if (ANSWER.test(l.s) || INLINE.test(l.s)) {
          if (st.open) return; if (q) endQ(true); if (!st.key) st.key = newItem(pi, st.num);
          { const t = l.s.match(/\b(?:answer|ans|key)\s*(?:is)?\s*[:.\-\u2013=]\s*\(?([A-F])\b/i); if (t && !items[st.key].printed) items[st.key].printed = t[1].toUpperCase(); }
          const at = ANSWER.test(l.s) ? 0 : l.s.search(INLINE); st.open = true; st.x0 = c.x0 - 3; st.y0 = top;
          if (at > 0) { const x = l.x + (l.r - l.x) * at / l.s.length - 2; o.covers.push({ x, y: top, w: c.x1 - x, h: l.b + l.h * 0.25 - top, item: st.key, kind: 'ans' }); found++; st.y0 = L[k + 1] ? L[k + 1].y - 2 : null; }
          return;
        }
        if (q && !st.open) q.lines.push(l);
      });
      endQ(); if (L.length) { const e = L[L.length - 1]; close(e.b + e.h * 0.35); }
    }
    if (asked && !found) { o.asked = asked; }
    return st;
  }
  function link(items, pi, n, newItem) { const k = Object.keys(items).filter(k => items[k].num === n && items[k].page <= pi).pop(); return k && !items[k].keyed ? (items[k].keyed = true, k) : (() => { const z = newItem(pi, n); items[z].keyed = true; return z; })(); }

  /* ---------- outline: where each year and each lecture starts ---------- */
  const YEAR = /(?:^|[^\d])(20[1-4]\d)(?!\d)/;
  const tidy = t => t.replace(/\s+/g, ' ').replace(/^[\s\-\u2013\u2014:|,.]+|[\s\-\u2013\u2014:|,]+$/g, '').trim();
  function outline(pages, marks) {
    if (marks && marks.some(m => YEAR.test(m.title))) return marks.map(m => {
      const y = m.title.match(YEAR), big = y && pages[m.p] && pages[m.p].items.find(i => i.h > 17 && i.s.trim() === y[1]);
      return { year: y ? +y[1] : null, label: tidy(y ? m.title.replace(y[1], '') : m.title), p: m.p, y: big ? Math.max(0, big.y - 16) : m.y || 0 };
    });
    const out = []; let last = '';
    pages.forEach((p, k) => {
      const big = p.items.filter(i => i.h > 17 && /^20[1-4]\d$/.test(i.s.trim()) && i.x < p.w * 0.4), lines = textLines(p.items.filter(i => i.bar && !big.includes(i))), here = [];
      for (const b of big) here.push({ year: +b.s.trim(), label: tidy(lines.filter(l => l.b > b.y - 2 && l.b < b.b + 8).map(l => l.s).join(', ')), y: b.y - 16 });
      for (const l of lines) {
        if (big.some(b => l.b > b.y - 2 && l.b < b.b + 8)) continue;
        const t = tidy(l.s.replace(/\b(questions?( *(&|and) *choices)?|choices|answers?( *(&|and) *rationales?)?|rationales?|explanations?|key)\b\s*$/ig, '')), y = t.match(YEAR);
        if (t.replace(/[^A-Za-z]/g, '').length < 3 && !y || /^(legend|exam coverage|coverage|topics?|item no|questions?|answers?|rationale|choices|no\.?|sources?|reference|table of contents)\b|\b(coverage|topics)$|title of lecture/i.test(t) || t.length > 130 || /^\d{1,3}\s*[.)]/.test(t)) continue;
        here.push({ year: y ? +y[1] : null, label: y ? tidy(t.replace(y[1], '').replace(/^\W*\(\s*\)/, '')) : t, y: l.y - 8 });
      }
      here.sort((a, b) => a.y - b.y);
      for (let i = 1; i < here.length; i++) {            // a title that wraps onto a second line, or a year named twice
        const a = here[i - 1], b = here[i]; if (!b.year && !a.year && b.y - a.y < 19) { a.label = tidy(a.label + ' ' + b.label); here.splice(i--, 1); } else if (b.year && b.year === a.year && !b.label && b.y - a.y < 90) here.splice(i--, 1);
      }
      for (const h of here) { if (h.label.replace(/[^A-Za-z]/g, '').length < 4) h.label = ''; const id = h.year + h.label; if (id === last) continue; last = id; out.push({ ...h, p: k, y: Math.max(0, h.y) }); }
    });
    if (out.length < 2 && marks && marks.length > 1) return marks.map(m => ({ year: null, label: tidy(m.title), p: m.p, y: m.y || 0 }));
    return out;
  }

  root.Detect = { VERSION, words, readPage, findAnswers, outline, _t: { layoutsOf, shape, rowsOf, LETTER, fromLetters, guess, pale } };
})(typeof window !== 'undefined' ? window : globalThis);
