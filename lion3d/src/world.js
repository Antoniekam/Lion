// ===== wereld: hoogtekaart, water, bodemkaarten, plekken voor bomen en rotsen =====
import { rng, makeNoise, clamp, lerp, smooth, sstep } from './util.js';

export const SIZE = 1400, HALF = SIZE / 2, N = 353, CELL = SIZE / (N - 1);
export const MAPN = 512;
export const H = new Float32Array(N * N);       // hoogte
export const WD = new Float32Array(N * N);      // afstand tot de waterkant (m)
export const ROCK = new Float32Array(N * N);    // rotsmasker
export const COVER = new Float32Array(MAPN * MAPN); // grasdichtheid 0..1
export const holes = [];   // drinkplaatsen {x,z,r}
export const kopjes = [];  // rotsheuvels {x,z,r,h}
export const trees = [];   // {x,z,s,rot,v}
export const bushes = [];
export const rocks = [];
export const solids = [];  // botsing: {x,z,r}
export let spawn = { x: 0, z: 0 };

const R = rng(20261211);
const nz = makeNoise(7), nz2 = makeNoise(99), nz3 = makeNoise(1234);

export function riverZ(x) { return -170 + 170 * Math.sin(x / 250 + 1.3) + 70 * Math.sin(x / 93 + 0.4); }
function riverD(x, z) {
  const e = 2, s = (riverZ(x + e) - riverZ(x - e)) / (2 * e);
  return Math.abs(z - riverZ(x)) / Math.sqrt(1 + s * s);
}
function riverW(x) { return 7 + 4 * nz.n2(x / 60, 3.3); }

function carve(h, d, w, depth, bank) {
  let t;
  if (d < w) { const q = d / w; t = -depth * (1 - q * q); }
  else t = lerp(0, h, smooth((d - w) / bank));
  return Math.min(h, t);
}

export function generate() {
  // drinkplaatsen
  let guard = 0;
  while (holes.length < 7 && guard++ < 4000) {
    const x = (R() - 0.5) * (SIZE - 320), z = (R() - 0.5) * (SIZE - 320);
    if (riverD(x, z) < 150) continue;
    if (holes.some(o => Math.hypot(o.x - x, o.z - z) < 260)) continue;
    holes.push({ x, z, r: 11 + R() * 9 });
  }
  guard = 0;
  while (kopjes.length < 9 && guard++ < 4000) {
    const x = (R() - 0.5) * (SIZE - 260), z = (R() - 0.5) * (SIZE - 260);
    if (riverD(x, z) < 90) continue;
    if (holes.some(o => Math.hypot(o.x - x, o.z - z) < 90)) continue;
    if (kopjes.some(o => Math.hypot(o.x - x, o.z - z) < 170)) continue;
    kopjes.push({ x, z, r: 16 + R() * 16, h: 5 + R() * 8 });
  }
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const x = -HALF + ix * CELL, z = -HALF + iz * CELL, i = iz * N + ix;
    let h = 2.2 + 4.2 * nz.fbm(x / 380, z / 380, 4) + 1.1 * nz2.fbm(x / 75, z / 75, 3) + 0.18 * nz3.fbm(x / 9, z / 9, 2);
    h = Math.max(0.7, h - 1.2);
    let rock = 0;
    for (const k of kopjes) {
      const d = Math.hypot(x - k.x, z - k.z);
      if (d > k.r * 2.4) continue;
      const g = Math.exp(-(d * d) / (k.r * k.r * 0.55));
      const rid = 1 - Math.abs(nz3.fbm(x / 14 + k.x, z / 14, 3) * 2 - 1);
      const b = k.h * g * (0.45 + 0.75 * rid);
      h += b; rock = Math.max(rock, sstep(0.8, 2.2, b));
    }
    let wd = 1e9;
    const rd = riverD(x, z), rw = riverW(x);
    h = carve(h, rd, rw, 1.7, 34); wd = Math.min(wd, rd - rw);
    for (const o of holes) {
      const d = Math.hypot(x - o.x, z - o.z) * (1 + 0.25 * (nz.n2(x / 17, z / 17) - 0.5));
      h = carve(h, d, o.r, 1.5, 30); wd = Math.min(wd, d - o.r);
    }
    H[i] = h; WD[i] = wd; ROCK[i] = rock;
  }
  // bodemkaarten
  const splat = new Uint8ClampedArray(MAPN * MAPN * 4), tint = new Uint8ClampedArray(MAPN * MAPN * 4);
  for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) {
    const x = -HALF + (i + 0.5) / MAPN * SIZE, z = -HALF + (j + 0.5) / MAPN * SIZE, k = (j * MAPN + i) * 4;
    const h = heightAt(x, z), wd = grid(WD, x, z), rock = grid(ROCK, x, z);
    const moist = 1 - sstep(4, 95, wd);
    const trail = 1 - sstep(0.006, 0.022, Math.abs(nz2.fbm(x / 150 + 9, z / 150, 3) - 0.5));
    const bare = sstep(0.62, 0.74, nz3.fbm(x / 55, z / 55, 4));
    const shore = 1 - sstep(0.25, 1.1, h);
    let sand = clamp(shore * 1.1, 0, 1);
    let dirt = clamp(Math.max(trail * 0.95, bare * 0.8) + (1 - sstep(1, 9, wd)) * 0.5, 0, 1) * (1 - sand);
    const patch = nz.fbm(x / 38 + 5, z / 38, 3);
    const baseD = h < 0.35 ? 0 : clamp(1 - dirt * 1.3 - sand * 2 - rock * 1.6, 0, 1);
    const tall = sstep(0.63, 0.72, patch * 0.7 + nz2.fbm(x / 110 + 3, z / 110, 2) * 0.45 + moist * 0.1);   // plukken hoog gras = dekking
    let dens = baseD * lerp(0.4, 1, tall);
    splat[k] = dirt * 255; splat[k + 1] = sand * 255; splat[k + 2] = rock * 255; splat[k + 3] = (1 - sstep(-0.1, 0.9, h)) * 255;
    // graskleur: goud, roodbruin (rooigras) of groen bij water
    const m = clamp(moist * 0.9 + (nz2.fbm(x / 210, z / 210, 3) - 0.5) * 0.5, 0, 1);
    const red = sstep(0.55, 0.75, nz.fbm(x / 120 + 40, z / 120, 3));
    let r = lerp(lerp(214, 196, red), 128, m), g = lerp(lerp(178, 138, red), 134, m), b = lerp(lerp(98, 78, red), 70, m);
    const v = 0.86 + 0.28 * nz3.fbm(x / 26, z / 26, 3);
    tint[k] = r * v; tint[k + 1] = g * v; tint[k + 2] = b * v; tint[k + 3] = dens * 255;
    COVER[j * MAPN + i] = baseD * tall;
  }
  // bomen
  guard = 0;
  while (trees.length < 520 && guard++ < 60000) {
    const x = (R() - 0.5) * (SIZE - 30), z = (R() - 0.5) * (SIZE - 30);
    const h = heightAt(x, z), wd = grid(WD, x, z);
    if (h < 0.9 || wd < 3 || grid(ROCK, x, z) > 0.25) continue;
    const belt = 1 - sstep(10, 110, wd), clump = sstep(0.5, 0.72, nz.fbm(x / 160 + 77, z / 160, 3));
    if (R() > 0.05 + belt * 0.5 + clump * 0.45) continue;
    let ok = true;
    for (const t of trees) if (Math.abs(t.x - x) < 9 && Math.abs(t.z - z) < 9) { ok = false; break; }
    if (!ok) continue;
    const s = 0.8 + R() * 0.55;
    trees.push({ x, z, s, rot: R() * 6.283, v: (R() * 5) | 0 });
    solids.push({ x, z, r: 0.45 * s });
  }
  guard = 0;
  while (bushes.length < 1500 && guard++ < 60000) {
    const x = (R() - 0.5) * (SIZE - 20), z = (R() - 0.5) * (SIZE - 20);
    const h = heightAt(x, z), wd = grid(WD, x, z);
    if (h < 0.7 || wd < 1.5) continue;
    const belt = 1 - sstep(4, 70, wd), clump = sstep(0.45, 0.7, nz2.fbm(x / 90 + 17, z / 90, 3));
    if (R() > 0.06 + belt * 0.55 + clump * 0.5) continue;
    bushes.push({ x, z, s: 0.7 + R() * 0.9, rot: R() * 6.283, v: (R() * 3) | 0 });
  }
  // rotsen: veel op de kopjes, los verspreid over de vlakte
  for (const k of kopjes) {
    const n = 26 + (R() * 14 | 0);
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * k.r * 1.05, x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d;
      const s = (1 - d / (k.r * 1.3)) * (1.2 + R() * 2.6) + 0.5;
      rocks.push({ x, z, s, rot: R() * 6.283, v: (R() * 4) | 0, sy: 0.6 + R() * 0.6 });
      if (s > 1.3) solids.push({ x, z, r: s * 0.8 });
    }
  }
  guard = 0; let nr = 0;
  while (nr < 700 && guard++ < 20000) {
    const x = (R() - 0.5) * (SIZE - 20), z = (R() - 0.5) * (SIZE - 20);
    if (heightAt(x, z) < 0.2) continue;
    const s = 0.18 + R() * R() * 0.9;
    rocks.push({ x, z, s, rot: R() * 6.283, v: (R() * 4) | 0, sy: 0.5 + R() * 0.5 }); nr++;
    if (s > 0.8) solids.push({ x, z, r: s * 0.8 });
  }
  // startplek: bij de eerste drinkplaats, op het droge
  const o = holes[0];
  for (let a = 0; a < 6.3; a += 0.3) {
    const x = o.x + Math.cos(a) * (o.r + 34), z = o.z + Math.sin(a) * (o.r + 34);
    if (heightAt(x, z) > 1 && !blocked(x, z, 2)) { spawn = { x, z }; break; }
  }
  return { splat, tint };
}

function grid(A, x, z) {
  let fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001);
  const ix = fx | 0, iz = fz | 0; fx -= ix; fz -= iz;
  const i = iz * N + ix;
  return A[i] * (1 - fx) * (1 - fz) + A[i + 1] * fx * (1 - fz) + A[i + N] * (1 - fx) * fz + A[i + N + 1] * fx * fz;
}
export const heightAt = (x, z) => grid(H, x, z);
export const waterDist = (x, z) => grid(WD, x, z);
export const rockAt = (x, z) => grid(ROCK, x, z);
export const groundY = (x, z) => Math.max(heightAt(x, z), -0.55); // dieren waden, zinken niet
export function coverAt(x, z) {
  const i = clamp(((x + HALF) / SIZE * MAPN) | 0, 0, MAPN - 1), j = clamp(((z + HALF) / SIZE * MAPN) | 0, 0, MAPN - 1);
  return COVER[j * MAPN + i];
}
let SG = null; const SGC = 16, SGN = Math.ceil(SIZE / SGC);
export function addSolid(s) { solids.push(s); if (SG) { const k = ((s.z + HALF) / SGC | 0) * SGN + ((s.x + HALF) / SGC | 0); (SG.get(k) || SG.set(k, []).get(k)).push(s); } }
export function blocked(x, z, r) {
  if (!SG) { SG = new Map(); for (const s of solids) { const k = ((s.z + HALF) / SGC | 0) * SGN + ((s.x + HALF) / SGC | 0); (SG.get(k) || SG.set(k, []).get(k)).push(s); } }
  const cx = (x + HALF) / SGC | 0, cz = (z + HALF) / SGC | 0;
  for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
    const L = SG.get(j * SGN + i); if (!L) continue;
    for (const s of L) { const dx = x - s.x, dz = z - s.z, rr = r + s.r; if (dx * dx + dz * dz < rr * rr) return s; }
  }
  return null;
}
export function nearestHole(x, z) {
  let b = null, bd = 1e9;
  for (const o of holes) { const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = o; } }
  return b;
}
