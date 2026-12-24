// Draws public/icon-192.png (same picture as src/icon.svg) without any image library.
const zlib = require('zlib'), fs = require('fs'), N = 192, S = 4, k = 512 / N;
const cos = Math.cos(38 * Math.PI / 180), sin = Math.sin(38 * Math.PI / 180);
const shapes = [['#ffffff', [28, 0, 52, 0, 56, 34, 24, 34]], ['#ff5fa8', [28, 0, 52, 0, 53.5, 12, 27.5, 21]], ['#221748', [20, 34, 60, 34, 68, 80, 12, 80]], ['#ff5fa8', [8, 78, 72, 78, 72, 300, 8, 300]]];
const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c };
const at = (X, Y) => {
  const dx = X - 300, dy = Y - 372, u = (dx * cos + dy * sin) / 1.15 + 40, v = (dx * sin - dy * cos) / 1.15;
  for (let i = shapes.length - 1; i >= 0; i--) if (inside(shapes[i][1], u, v)) return shapes[i][0];
  return X > 96 && X < 330 && Y > 340 && Y < 404 ? '#ff8cc4' : '#ffe53d';
};
const raw = Buffer.alloc(N * (N * 3 + 1));
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const sum = [0, 0, 0];
  for (let s = 0; s < S * S; s++) { const c = at((x + (s % S + .5) / S) * k, (y + (Math.floor(s / S) + .5) / S) * k); for (let i = 0; i < 3; i++) sum[i] += parseInt(c.slice(1 + i * 2, 3 + i * 2), 16) }
  for (let i = 0; i < 3; i++) raw[y * (N * 3 + 1) + 1 + x * 3 + i] = Math.round(sum[i] / (S * S));
}
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let i = 0; i < 8; i++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0) } return ~c >>> 0 };
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]) };
const head = Buffer.alloc(13); head.writeUInt32BE(N, 0); head.writeUInt32BE(N, 4); head[8] = 8; head[9] = 2;
fs.writeFileSync('public/icon-192.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
