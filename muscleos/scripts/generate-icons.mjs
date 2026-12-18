// Génère les icônes PWA et les écrans de démarrage iOS en PNG, sans dépendance (zlib natif).
// Usage : node scripts/generate-icons.mjs
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

// Style G « glacier premium » : fond nuit, anneau de progression glacier, « M » blanc.
const NUIT_HI = [0x26, 0x36, 0x45];
const NUIT_LO = [0x10, 0x18, 0x20];
const GLACIER = [0xb9, 0xdd, 0xf0];
const PERF = [0x4c, 0x9b, 0xc8];
const FG = [0xf4, 0xf8, 0xfb];

// « M » géométrique (carré 0..1), centré dans l'anneau
const M = [
  [0.355, 0.605], [0.355, 0.395], [0.42, 0.395], [0.5, 0.5], [0.58, 0.395], [0.645, 0.395],
  [0.645, 0.605], [0.588, 0.605], [0.588, 0.49], [0.5, 0.592], [0.412, 0.49], [0.412, 0.605],
];
// Anneau : centre, rayon, épaisseur, arc parcouru depuis midi (sens horaire)
const RING = { cx: 0.5, cy: 0.5, r: 0.285, w: 0.058, sweep: 0.8 };

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Couleur de l'anneau au point (u, v), ou null hors de l'anneau. */
function ringAt(u, v) {
  const dx = u - RING.cx;
  const dy = v - RING.cy;
  const d = Math.hypot(dx, dy);
  const half = RING.w / 2;
  // progression angulaire depuis midi, sens horaire, 0..1
  let t = Math.atan2(dx, -dy) / (2 * Math.PI);
  if (t < 0) t += 1;
  if (Math.abs(d - RING.r) <= half && t <= RING.sweep) return mix(PERF, GLACIER, t / RING.sweep);
  // extrémités arrondies
  for (const tc of [0, RING.sweep]) {
    const a = tc * 2 * Math.PI;
    const ex = RING.cx + Math.sin(a) * RING.r;
    const ey = RING.cy - Math.cos(a) * RING.r;
    if (Math.hypot(u - ex, v - ey) <= half) return tc === 0 ? PERF : GLACIER;
  }
  return null;
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function crc32(buf) {
  let c;
  const table = crc32.t || (crc32.t = Array.from({ length: 256 }, (_, n) => {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  }));
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(w, h, pixel) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = pixel(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // profondeur
  ihdr[9] = 2; // RGB
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Dessine le logo centré, de taille `logo` px, avec suréchantillonnage 4× (anticrénelage). */
function render(w, h, logo) {
  const ox = (w - logo) / 2;
  const oy = (h - logo) / 2;
  const S = [0.125, 0.375, 0.625, 0.875];
  return png(w, h, (x, y) => {
    // fond : dégradé nuit diagonal + halo glacier en haut à droite
    const g = Math.min(1, Math.max(0, (x / w + y / h) / 2));
    let base = mix(NUIT_HI, NUIT_LO, g);
    const hx = (x - w * 0.8) / Math.max(w, h);
    const hy = (y - h * 0.12) / Math.max(w, h);
    base = mix(base, GLACIER, Math.max(0, 0.16 - Math.hypot(hx, hy) * 0.32));
    const u0 = (x - ox) / logo;
    const v0 = (y - oy) / logo;
    if (u0 < 0.15 || u0 > 0.85 || v0 < 0.15 || v0 > 0.85) return base.map(Math.round);
    const acc = [0, 0, 0];
    for (const sx of S)
      for (const sy of S) {
        const u = (x + sx - ox) / logo;
        const v = (y + sy - oy) / logo;
        const c = inPoly(u, v, M) ? FG : ringAt(u, v) ?? base;
        for (let i = 0; i < 3; i++) acc[i] += c[i] / 16;
      }
    return acc.map(Math.round);
  });
}

const icons = [
  ['icon-192.png', 192, 192, 192],
  ['icon-512.png', 512, 512, 512],
  ['icon-maskable-512.png', 512, 512, 400], // zone sûre des icônes masquables
  ['apple-touch-icon.png', 180, 180, 180],
  ['favicon-32.png', 32, 32, 40],
];
for (const [name, w, h, logo] of icons) {
  writeFileSync(join(OUT, name), render(w, h, logo));
  console.log('✓', name);
}

// Écrans de démarrage iOS (portrait) : [largeur, hauteur, densité]
const splashes = [
  [750, 1334],
  [828, 1792],
  [1125, 2436],
  [1170, 2532],
  [1179, 2556],
  [1242, 2688],
  [1284, 2778],
  [1290, 2796],
];
for (const [w, h] of splashes) {
  const name = `splash-${w}x${h}.png`;
  writeFileSync(join(OUT, name), render(w, h, Math.round(w * 0.42)));
  console.log('✓', name);
}
