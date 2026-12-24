'use strict';
/* Storage for the public website: everything stays in this browser (IndexedDB). Nothing is uploaded.
   It offers the same calls as the Claude version (db, assets, downloads), so app.js is shared by both. */
{
let idb;
const opened = new Promise((ok, no) => {
  const r = indexedDB.open('pdf-highlighter', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files') };
  r.onsuccess = () => { idb = r.result; idb.onversionchange = () => idb.close(); ok() }; r.onerror = () => no(r.error);
});
const run = (store, mode, f) => new Promise((ok, no) => {
  const fail = e => no({code: e?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'unavailable', message: e?.message || 'Browser storage failed'});
  try { const t = idb.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => fail(t.error || q?.error) } catch (e) { fail(e) }
});
const mem = new Map(), subs = new Set();
const ready = opened.then(async () => { const [k, v] = await Promise.all([run('docs', 'readonly', s => s.getAllKeys()), run('docs', 'readonly', s => s.getAll())]); k.forEach((x, i) => mem.set(x, v[i])) });
const tabs = 'BroadcastChannel' in self ? new BroadcastChannel('pdf-highlighter') : null;
if (tabs) tabs.onmessage = async e => { await ready; const v = await run('docs', 'readonly', s => s.get(e.data)); v === undefined ? mem.delete(e.data) : mem.set(e.data, v); tell(e.data) };
const tell = p => { for (const s of [...subs]) if (s.path === p || (s.col && p.startsWith(s.path + '/') && !p.slice(s.path.length + 1).includes('/'))) s.fire() };
const merge = (a, b) => { const o = {...a}; for (const k of Object.keys(b)) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? merge(o[k], b[k]) : b[k]; return o };
const write = async (p, v) => { await ready; await run('docs', 'readwrite', s => v === undefined ? s.delete(p) : s.put(v, p)); v === undefined ? mem.delete(p) : mem.set(p, v); tell(p); tabs?.postMessage(p) };
let line = Promise.resolve();
const meta = {fromCache: false, hasPendingWrites: false};
const snap = (p, v) => ({id: p.split('/').pop(), exists: v !== undefined, data: () => v, metadata: meta});
const listen = (s, err) => { let on = true; subs.add(s); ready.then(() => on && s.fire(), e => on && err?.({code: 'unavailable', message: String(e)})); return () => { on = false; subs.delete(s) } };
const doc = p => ({
  id: p.split('/').pop(), path: p,
  get: async () => { await ready; return snap(p, mem.get(p)) },
  set: d => write(p, structuredClone(d)),
  update: d => { const go = async () => { await ready; if (!mem.has(p)) throw {code: 'invalid_argument', message: 'No such document'}; return write(p, merge(mem.get(p), structuredClone(d))) }; const q = line.then(go); line = q.catch(() => {}); return q },
  delete: () => write(p, undefined),
  onSnapshot: (next, err) => listen({path: p, fire: () => next(snap(p, mem.get(p)))}, err)
});
const collection = p => {
  const list = () => [...mem.keys()].filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).sort();
  return {
    doc: id => doc(p + '/' + id),
    get: async () => { await ready; return {docs: list().map(k => snap(k, mem.get(k)))} },
    onSnapshot: (next, err) => { let old = new Map(); return listen({path: p, col: true, fire: () => {
      const now = new Map(list().map(k => [k, mem.get(k)])), ch = [];
      for (const [k, v] of now) if (old.get(k) !== v) ch.push({type: old.has(k) ? 'modified' : 'added', doc: snap(k, v)});
      for (const [k, v] of old) if (!now.has(k)) ch.push({type: 'removed', doc: snap(k, v)});
      old = now; const docs = [...now].map(([k, v]) => snap(k, v));
      next({docs, size: docs.length, empty: !docs.length, docChanges: () => ch, metadata: meta});
    }}, err) }
  };
};
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const have = {
  db: {doc, collection},
  assets: {
    async upload(blob, o) { await ready; const id = newId(), buf = await blob.arrayBuffer(); await run('files', 'readwrite', s => s.put({buf, type: o?.type || blob.type}, id)); navigator.storage?.persist?.().catch(() => {}); return {id} },
    async open(id) { await ready; const f = await run('files', 'readonly', s => s.get(id)); if (!f) throw Error('missing'); return f },
    async list() { const e = await navigator.storage?.estimate?.() || {}; return {usage: {bytes: e.usage || 0, maxBytes: e.quota || 0}} },
    async delete(id) { await ready; await run('files', 'readwrite', s => s.delete(id)) }
  },
  downloads: {async save({filename, data}) { const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return {status: 'saved'} }}
};
window.HL_LOCAL = true;
window.claude = {use: async n => { if (!have[n]) return null; try { await ready; return have[n] } catch { return null } }};
if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === '127.0.0.1') addEventListener('load', () => navigator.serviceWorker?.register('sw.js').catch(() => {}));
}
