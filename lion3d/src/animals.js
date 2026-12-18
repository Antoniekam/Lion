// ===== dieren: lijven opgebouwd uit vloeiende vormen, met gewrichten en loopanimatie =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, makeNoise, clamp, lerp, smooth, TAU } from './util.js';
import { CAT, makeCat, animateCat } from './cat.js';

const nzA = makeNoise(4242);
const lin = (v) => Math.pow(v, 2.2);
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }

// Vloeiende buis door doorsneden [{x,y,w,h}] in het XY-vlak (w = halve breedte in Z, h = halve hoogte).
// col(u, up, side) geeft [r,g,b]; u loopt langs de vorm, up = -1 (buik) .. 1 (rug).
export function loft(secs, col, o = {}) {
  const sub = o.sub || 5, RS = o.rs || 14, z0 = o.z || 0, shag = o.shag || 0, us = o.us || 1;
  const pts = [];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[Math.max(0, i - 1)], b = secs[i], c = secs[i + 1], d = secs[Math.min(secs.length - 1, i + 2)];
    for (let s = 0; s < sub; s++) { const t = s / sub; pts.push({ x: cr(a.x, b.x, c.x, d.x, t), y: cr(a.y, b.y, c.y, d.y, t), w: Math.max(0.002, cr(a.w, b.w, c.w, d.w, t)), h: Math.max(0.002, cr(a.h, b.h, c.h, d.h, t)) }); }
  }
  pts.push({ ...secs[secs.length - 1] });
  const M = pts.length, pos = [], nor = [], uv = [], cl = [], idx = [];
  for (let i = 0; i < M; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(M - 1, i + 1)];
    let tx = b.x - a.x, ty = b.y - a.y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const nx = -ty, ny = tx, u = i / (M - 1);
    for (let j = 0; j <= RS; j++) {
      const th = (j / RS) * TAU, c = Math.cos(th), s = Math.sin(th);
      let w = p.w, h = p.h;
      if (shag) { const k = 1 + shag * (nzA.fbm(u * 7 + c * 2.1, th * 2.2 + u * 3, 3) - 0.45) * 2; w *= k; h *= k; }
      pos.push(p.x + nx * s * h, p.y + ny * s * h, z0 + c * w);
      let ax = nx * s / h, ay = ny * s / h, az = c / w; const al = Math.hypot(ax, ay, az) || 1;
      nor.push(ax / al, ay / al, az / al); uv.push(u * us, j / RS);
      const k = col ? col(u, s, c) : [1, 1, 1]; cl.push(lin(k[0]), lin(k[1]), lin(k[2]));
    }
  }
  const W = RS + 1;
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < RS; j++) { const a = i * W + j, b = a + W; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // doppen
  for (const e of [0, M - 1]) {
    const p = pts[e], q = pts[e ? M - 2 : 1], k = col ? col(e ? 1 : 0, 0, 0) : [1, 1, 1], ci = pos.length / 3;
    let tx = p.x - q.x, ty = p.y - q.y; const l = Math.hypot(tx, ty) || 1;
    pos.push(p.x, p.y, z0); nor.push(tx / l, ty / l, 0); uv.push(e ? 1 : 0, 0.5); cl.push(lin(k[0]), lin(k[1]), lin(k[2]));
    for (let j = 0; j < RS; j++) { const a = e * W + j; if (e) idx.push(a, a + 1, ci); else idx.push(a, ci, a + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  g.setIndex(idx);
  return g;
}
function blob(x, y, z, sx, sy, sz, c, seg = 10) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(6, seg - 2)); g.scale(sx, sy, sz); g.translate(x, y, z);
  const n = g.attributes.position.count, cl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cl[i * 3] = lin(c[0]); cl[i * 3 + 1] = lin(c[1]); cl[i * 3 + 2] = lin(c[2]); }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  return g;
}
function cone(x, y, z, r, h, c, rx = 0, rz = 0, seg = 7) {
  const g = new THREE.ConeGeometry(r, h, seg); g.translate(0, h / 2, 0); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z);
  const n = g.attributes.position.count, cl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cl[i * 3] = lin(c[0]); cl[i * 3 + 1] = lin(c[1]); cl[i * 3 + 2] = lin(c[2]); }
  g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
  return g;
}
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- vachtpatronen ----------
function stripeTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), n = makeNoise(8);
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#1d1a18';
  for (let i = 0; i < 26; i++) {
    const x0 = (i + 0.5) / 26 * 512, w = 6.5 + n.n2(i * 3.1, 1) * 4;
    g.beginPath();
    for (let y = 0; y <= 256; y += 8) g.lineTo(x0 + (n.fbm(i * 2.7, y / 50, 2) - 0.5) * 22 - w / 2, y);
    for (let y = 256; y >= 0; y -= 8) g.lineTo(x0 + (n.fbm(i * 2.7, y / 50, 2) - 0.5) * 22 + w / 2 * (0.7 + 0.5 * Math.sin(y / 256 * Math.PI)), y);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
let _stripe = null;
function tube(pts, rad, c, seg = 8) {
  const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), seg, rad, 6, false), n = tg.attributes.position.count, cl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { cl[i * 3] = lin(c[0]); cl[i * 3 + 1] = lin(c[1]); cl[i * 3 + 2] = lin(c[2]); }
  tg.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return tg;
}
// vlekken (luipaard, jachtluipaard), vlakken (giraf) en lappen (wilde hond)
const _tex = {};
function coatTexture(kind) {
  if (_tex[kind]) return _tex[kind];
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), rr = rng(kind.length * 97 + 5);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
  if (kind === 'spots' || kind === 'dots') {
    const ros = kind === 'spots';
    for (let i = 0; i < (ros ? 150 : 230); i++) {
      const x = rr() * 512, y = rr() * 256, rx = (ros ? 13 : 7) * (0.7 + rr() * 0.6), ry = rx * 0.5;
      for (const ox of [-512, 0, 512]) for (const oy of [-256, 0, 256]) {
        if (ros) { g.fillStyle = 'rgba(150,95,40,0.85)'; g.beginPath(); g.ellipse(x + ox, y + oy, rx * 0.7, ry * 0.7, 0, 0, 7); g.fill(); g.fillStyle = '#1a130d'; for (let k = 0; k < 5; k++) { const a = k * 1.26 + rr(); if (rr() < 0.8) { g.beginPath(); g.ellipse(x + ox + Math.cos(a) * rx, y + oy + Math.sin(a) * ry, rx * 0.42, ry * 0.42, 0, 0, 7); g.fill(); } } }
        else { g.fillStyle = '#1a130d'; g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, 0, 0, 7); g.fill(); }
      }
    }
  } else if (kind === 'giraf') {
    g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, 512, 256);
    const nx = 9, ny = 5, cw = 512 / nx, ch = 256 / ny, P = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) P.push([(i + (rr() - 0.5) * 0.55) * cw, (j + (rr() - 0.5) * 0.55) * ch]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = [P[j * (nx + 1) + i], P[j * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i + 1], P[(j + 1) * (nx + 1) + i]], cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4;
      g.fillStyle = `rgb(${150 + rr() * 30 | 0},${88 + rr() * 22 | 0},${40 + rr() * 14 | 0})`; g.beginPath();
      for (let k = 0; k < 4; k++) { const a = q[k], b = q[(k + 1) % 4], ax = lerp(a[0], cx, 0.16), ay = lerp(a[1], cy, 0.16), bx = lerp(b[0], cx, 0.16), by = lerp(b[1], cy, 0.16); if (!k) g.moveTo((ax + bx) / 2, (ay + by) / 2); g.quadraticCurveTo(bx, by, (bx + lerp(q[(k + 2) % 4][0], cx, 0.16)) / 2, (by + lerp(q[(k + 2) % 4][1], cy, 0.16)) / 2); }
      g.fill();
    }
  } else {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 46; i++) { const x = rr() * 512, y = rr() * 256, rx = 30 + rr() * 50, ry = rx * (0.3 + rr() * 0.3); g.fillStyle = ['#17120e', '#17120e', '#efe8da', '#8a5a2a'][i % 4]; for (const ox of [-512, 0, 512]) for (const oy of [-256, 0, 256]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, rr() * 3, 0, 7); g.fill(); } }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return _tex[kind] = t;
}
const mats = {};
function matFor(key, o) {
  if (!mats[key]) {
    const m = mats[key] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, ...o });
    // zachte lichtrand: vacht licht op langs de contouren
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.2);\noutgoingLight += outgoingLight * rimF * 0.3;\n#include <opaque_fragment>'); };
  }
  return mats[key];
}

// ---------- soorten ----------
const TAWNY = [0.71, 0.55, 0.35], CREAM = [0.93, 0.86, 0.72], DARK = [0.16, 0.11, 0.08];
export const SPECIES = {
  leeuw: {
    name: 'Leeuw', L: 1.3, sh: 1.12, hp: 1.05, chestW: 0.27, chestH: 0.35, bellyW: 0.235, bellyH: 0.235, hipW: 0.25, hipH: 0.265,
    neckLen: 0.34, neckAng: 0.42, neckR0: 0.2, neckR1: 0.165, legF: [0.125, 0.082, 0.064], legH: [0.165, 0.088, 0.06], paw: 0.105,
    tail: 0.95, tuft: 0.07, base: TAWNY, belly: CREAM, dark: DARK, head: 'kat', mane: true, walk: 1.5, run: 13.5, stride: [1.25, 3.6],
  },
  leeuwin: {
    name: 'Leeuwin', L: 1.12, sh: 0.98, hp: 0.94, chestW: 0.225, chestH: 0.27, bellyW: 0.215, bellyH: 0.225, hipW: 0.22, hipH: 0.235,
    neckLen: 0.33, neckAng: 0.4, neckR0: 0.165, neckR1: 0.14, legF: [0.095, 0.064, 0.052], legH: [0.135, 0.072, 0.05], paw: 0.08,
    tail: 0.85, tuft: 0.055, base: [0.79, 0.65, 0.45], belly: CREAM, dark: DARK, head: 'kat', walk: 1.5, run: 14.5, stride: [1.15, 3.4],
  },
  hyena: {
    name: 'Hyena', pl: "hyena's", L: 0.82, sh: 0.82, hp: 0.66, chestW: 0.19, chestH: 0.25, bellyW: 0.17, bellyH: 0.19, hipW: 0.15, hipH: 0.17,
    neckLen: 0.36, neckAng: 0.5, neckR0: 0.15, neckR1: 0.12, legF: [0.085, 0.05, 0.04], legH: [0.095, 0.05, 0.038], paw: 0.06,
    tail: 0.32, tuft: 0.05, base: [0.55, 0.47, 0.36], belly: [0.62, 0.55, 0.44], dark: [0.13, 0.1, 0.08], head: 'kat', crest: [0.2, 0.16, 0.12], walk: 1.4, run: 11, stride: [1.0, 2.8],
  },
  koe: {
    name: 'Koe', L: 1.25, sh: 1.22, hp: 1.2, chestW: 0.3, chestH: 0.36, bellyW: 0.34, bellyH: 0.37, hipW: 0.3, hipH: 0.32,
    neckLen: 0.42, neckAng: 0.25, neckR0: 0.2, neckR1: 0.15, legF: [0.1, 0.055, 0.045], legH: [0.14, 0.06, 0.045], paw: 0.06, hoof: true,
    tail: 0.8, tuft: 0.06, base: [0.5, 0.31, 0.19], belly: [0.82, 0.76, 0.66], dark: [0.12, 0.1, 0.08], head: 'gnoe', walk: 1.1, run: 7.6, stride: [1.2, 3.2],
  },
  zebra: {
    name: 'Zebra', L: 1.2, sh: 1.3, hp: 1.32, chestW: 0.26, chestH: 0.34, bellyW: 0.30, bellyH: 0.33, hipW: 0.28, hipH: 0.31,
    neckLen: 0.62, neckAng: 0.85, neckR0: 0.2, neckR1: 0.13, legF: [0.1, 0.055, 0.04], legH: [0.15, 0.062, 0.042], paw: 0.055, hoof: true,
    tail: 0.7, tuft: 0.06, base: [1, 1, 1], belly: [1, 1, 1], dark: [0.1, 0.09, 0.08], head: 'paard', stripes: true, crest: [0.12, 0.1, 0.09], walk: 1.3, run: 15.5, stride: [1.3, 3.8],
  },
  gnoe: {
    name: 'Gnoe', L: 1.2, sh: 1.34, hp: 1.16, chestW: 0.27, chestH: 0.4, bellyW: 0.26, bellyH: 0.3, hipW: 0.23, hipH: 0.27,
    neckLen: 0.5, neckAng: 0.3, neckR0: 0.22, neckR1: 0.15, legF: [0.095, 0.05, 0.038], legH: [0.13, 0.055, 0.038], paw: 0.052, hoof: true,
    tail: 0.85, tuft: 0.07, base: [0.5, 0.48, 0.47], belly: [0.4, 0.37, 0.35], dark: [0.09, 0.08, 0.075], head: 'gnoe', brindle: true, hump: true, crest: [0.08, 0.07, 0.065], walk: 1.3, run: 16.5, stride: [1.3, 3.9],
  },
  gazelle: {
    name: 'Gazelle', L: 0.72, sh: 0.72, hp: 0.76, chestW: 0.13, chestH: 0.18, bellyW: 0.135, bellyH: 0.17, hipW: 0.135, hipH: 0.165,
    neckLen: 0.34, neckAng: 1.0, neckR0: 0.085, neckR1: 0.058, legF: [0.05, 0.026, 0.018], legH: [0.075, 0.03, 0.019], paw: 0.026, hoof: true,
    tail: 0.2, tuft: 0.025, base: [0.80, 0.56, 0.32], belly: [0.97, 0.95, 0.9], dark: [0.12, 0.09, 0.07], head: 'gazelle', band: true, walk: 1.2, run: 19.5, stride: [0.8, 2.9],
  },
};

// afgeleide soorten: maten schalen vanaf een bestaande soort
function derive(from, f, o) {
  const B = SPECIES[from], S = { ...B, ...o };
  for (const k of ['L', 'sh', 'hp', 'chestW', 'chestH', 'bellyW', 'bellyH', 'hipW', 'hipH', 'neckLen', 'neckR0', 'neckR1', 'paw', 'tail', 'tuft']) if (o[k] === undefined) S[k] = B[k] * f;
  for (const k of ['legF', 'legH', 'stride']) if (o[k] === undefined) S[k] = B[k].map(v => v * f);
  return S;
}
Object.assign(SPECIES.gazelle, { pl: 'gazelles', meat: 45, strike: 0.93, xp: 4, mini: '#f0a04a' });
Object.assign(SPECIES.gnoe, { pl: 'gnoes', meat: 110, strike: 0.74, xp: 7, kick: [0.6, 6, 6], beard: [0.72, 0.68, 0.6], mini: '#4a403a', big: true });
Object.assign(SPECIES.zebra, { pl: "zebra's", meat: 125, strike: 0.7, xp: 8, kick: [0.6, 6, 6], mini: '#ffffff', big: true });
Object.assign(SPECIES.koe, { pl: 'vee', meat: 150, strike: 0.92, xp: 3, kick: [0.5, 5, 5], beard: [0.72, 0.68, 0.6], mini: '#8a5a3a', dom: true });
SPECIES.impala = derive('gazelle', 1.28, { name: 'Impala', pl: "impala's", base: [0.74, 0.44, 0.22], belly: [0.95, 0.9, 0.8], band: false, noFace: true, horn: 'lyre', hk: 0.62, run: 18.5, meat: 62, strike: 0.88, xp: 5, mini: '#d9773a' });
SPECIES.geit = derive('gazelle', 0.95, { name: 'Geit', pl: 'geiten', base: [0.86, 0.82, 0.74], belly: [0.95, 0.93, 0.88], band: false, noFace: true, horn: 'kort', hk: 0.6, neckAng: 0.7, chestW: 0.15, bellyW: 0.17, bellyH: 0.19, run: 9, walk: 1.0, meat: 40, strike: 0.95, xp: 2, mini: '#d8d0c0', dom: true });
SPECIES.buffel = derive('koe', 1.2, { name: 'Buffel', pl: 'buffels', base: [0.21, 0.18, 0.16], belly: [0.17, 0.15, 0.14], dark: [0.08, 0.07, 0.07], faceCol: [0.16, 0.14, 0.13], hornS: 1.7, beard: null, chestH: 0.47, chestW: 0.38, run: 13.5, walk: 1.2, meat: 240, strike: 0.62, need: 2, xp: 16, kick: [0.9, 14, 12], mini: '#2a2422', big: true, bold: true, dom: false });
SPECIES.giraf = derive('zebra', 1.25, { name: 'Giraf', pl: 'giraffen', sh: 2.85, hp: 2.45, neckLen: 2.0, neckAng: 1.22, neckR0: 0.3, neckR1: 0.13, legF: [0.14, 0.075, 0.06], legH: [0.18, 0.08, 0.06], chestH: 0.5, chestW: 0.34, bellyH: 0.4, hipH: 0.36, base: [1, 0.97, 0.9], belly: [1, 0.98, 0.94], stripes: false, tex: 'giraf', crest: [0.45, 0.28, 0.14], horn: 'knob', headTilt: -0.75, run: 14.5, walk: 1.6, stride: [2.2, 5.2], browse: true, meat: 290, strike: 0.5, need: 3, xp: 22, kick: [0.75, 16, 12], mini: '#e0b060', big: true });
SPECIES.zwijn = { name: 'Wrattenzwijn', pl: 'wrattenzwijnen', L: 0.78, sh: 0.66, hp: 0.6, chestW: 0.18, chestH: 0.2, bellyW: 0.19, bellyH: 0.2, hipW: 0.16, hipH: 0.17, neckLen: 0.2, neckAng: 0.0, neckR0: 0.16, neckR1: 0.14, legF: [0.065, 0.04, 0.032], legH: [0.085, 0.042, 0.032], paw: 0.04, hoof: true, tail: 0.35, tuft: 0.03,
  base: [0.44, 0.38, 0.33], belly: [0.5, 0.44, 0.38], dark: [0.12, 0.1, 0.09], head: 'dik', headTilt: -0.35, hd: { len: 0.42, skull: [0.13, 0.13], snout: [0.075, 0.065], tusk: [0.11, 0.014, 0.2, 0.9], wart: true, earS: 0.3 }, crest: [0.2, 0.15, 0.1], smooth: true, walk: 1.2, run: 13.5, stride: [0.7, 2.2], meat: 55, strike: 0.8, xp: 5, kick: [0.5, 5, 6], burrow: true, mini: '#7a6a5a' };
SPECIES.baviaan = { name: 'Baviaan', pl: 'bavianen', L: 0.6, sh: 0.62, hp: 0.5, chestW: 0.14, chestH: 0.17, bellyW: 0.13, bellyH: 0.15, hipW: 0.12, hipH: 0.14, neckLen: 0.16, neckAng: 0.5, neckR0: 0.11, neckR1: 0.1, legF: [0.05, 0.035, 0.03], legH: [0.06, 0.036, 0.03], paw: 0.04, tail: 0.5, tuft: 0.02,
  base: [0.47, 0.44, 0.33], belly: [0.58, 0.55, 0.45], dark: [0.15, 0.13, 0.12], head: 'dik', headTilt: -0.5, hd: { len: 0.27, skull: [0.1, 0.105], snout: [0.05, 0.05], noseK: 0.45, earS: 0.2 }, smooth: true, walk: 1.2, run: 11.5, stride: [0.6, 1.9], meat: 30, strike: 0.7, xp: 4, kick: [0.4, 4, 5], alarm: true, climb: true, mini: '#8a8060' };
SPECIES.olifant = { name: 'Olifant', pl: 'olifanten', L: 2.0, sh: 2.75, hp: 2.6, chestW: 0.72, chestH: 0.85, bellyW: 0.84, bellyH: 0.9, hipW: 0.72, hipH: 0.8, neckLen: 0.5, neckAng: 0.25, neckR0: 0.55, neckR1: 0.5, legF: [0.3, 0.24, 0.22], legH: [0.33, 0.25, 0.22], paw: 0.25, hoof: true, pillar: true, tail: 1.2, tuft: 0.05,
  base: [0.46, 0.43, 0.41], belly: [0.4, 0.37, 0.35], dark: [0.3, 0.28, 0.27], head: 'dik', headTilt: -0.35, hd: { len: 0.75, skull: [0.52, 0.6], snout: [0.2, 0.22], ear: 'flap', trunk: true, tusk: [0.75, 0.05, 0.75, 0.55] }, smooth: true, walk: 1.5, run: 10.5, stride: [2.4, 4.6], mini: '#8a8480' };
SPECIES.neushoorn = { name: 'Neushoorn', pl: 'neushoorns', L: 1.9, sh: 1.62, hp: 1.55, chestW: 0.52, chestH: 0.56, bellyW: 0.6, bellyH: 0.58, hipW: 0.52, hipH: 0.52, neckLen: 0.45, neckAng: -0.1, neckR0: 0.4, neckR1: 0.33, legF: [0.2, 0.15, 0.14], legH: [0.23, 0.16, 0.14], paw: 0.16, hoof: true, pillar: true, tail: 0.6, tuft: 0.04,
  base: [0.5, 0.48, 0.44], belly: [0.43, 0.41, 0.38], dark: [0.28, 0.26, 0.24], head: 'dik', headTilt: -0.55, hd: { len: 0.85, skull: [0.3, 0.3], snout: [0.2, 0.2], nose: [0.5, 0.22], earS: 0.3 }, hump: true, smooth: true, walk: 1.4, run: 12.5, stride: [1.8, 4.0], mini: '#8a8070' };
SPECIES.nijlpaard = { name: 'Nijlpaard', pl: 'nijlpaarden', L: 1.75, sh: 1.4, hp: 1.38, chestW: 0.58, chestH: 0.58, bellyW: 0.68, bellyH: 0.62, hipW: 0.6, hipH: 0.56, neckLen: 0.35, neckAng: 0.0, neckR0: 0.48, neckR1: 0.42, legF: [0.2, 0.16, 0.15], legH: [0.22, 0.17, 0.15], paw: 0.17, hoof: true, pillar: true, tail: 0.4, tuft: 0.04,
  base: [0.42, 0.35, 0.36], belly: [0.62, 0.47, 0.46], dark: [0.25, 0.2, 0.2], head: 'dik', headTilt: -0.2, hd: { len: 0.9, skull: [0.36, 0.33], snout: [0.36, 0.26], earS: 0.16, nostril: true, noseK: 1.05 }, smooth: true, walk: 1.2, run: 9, stride: [1.6, 3.2], mini: '#806a70' };
SPECIES.krokodil = { name: 'Krokodil', pl: 'krokodillen', L: 1.7, sh: 0.38, hp: 0.36, chestW: 0.26, chestH: 0.14, bellyW: 0.31, bellyH: 0.15, hipW: 0.25, hipH: 0.13, neckLen: 0.28, neckAng: 0.0, neckR0: 0.19, neckR1: 0.16, legF: [0.07, 0.05, 0.04], legH: [0.08, 0.05, 0.04], paw: 0.06, pillar: true, tail: 1.9, tuft: 0.1, tailFlat: true,
  base: [0.3, 0.33, 0.2], belly: [0.72, 0.7, 0.5], dark: [0.12, 0.13, 0.08], head: 'dik', headTilt: 0, hd: { len: 0.78, skull: [0.2, 0.1], snout: [0.11, 0.05], teeth: true, earS: 0.01 }, smooth: true, walk: 0.8, run: 5, stride: [0.7, 1.4], mini: '#405030' };
SPECIES.struis = { name: 'Struisvogel', pl: 'struisvogels', L: 0.42, sh: 1.34, hp: 1.36, chestW: 0.22, chestH: 0.27, bellyW: 0.28, bellyH: 0.31, hipW: 0.25, hipH: 0.28, neckLen: 0.95, neckAng: 1.28, neckR0: 0.065, neckR1: 0.04, legF: [0.05, 0.03, 0.02], legH: [0.1, 0.04, 0.03], paw: 0.055, tail: 0.12, tuft: 0.03,
  base: [0.1, 0.095, 0.09], belly: [0.82, 0.66, 0.6], dark: [0.2, 0.17, 0.16], faceCol: [0.8, 0.64, 0.58], head: 'dik', headTilt: -1.15, hd: { len: 0.17, skull: [0.052, 0.05], snout: [0.03, 0.018], earS: 0.01 }, smooth: true, biped: true, plume: [0.95, 0.94, 0.9], walk: 1.4, run: 20.5, stride: [1.2, 3.3], meat: 70, strike: 0.7, xp: 8, kick: [0.75, 8, 8], mini: '#1c1c1c' };
SPECIES.stekel = { ...SPECIES.zwijn, name: 'Stekelvarken', pl: 'stekelvarkens', L: 0.5, sh: 0.34, hp: 0.36, chestW: 0.13, chestH: 0.14, bellyW: 0.16, bellyH: 0.16, hipW: 0.15, hipH: 0.15, neckLen: 0.1, neckR0: 0.11, neckR1: 0.09, legF: [0.04, 0.03, 0.025], legH: [0.045, 0.03, 0.025], paw: 0.03, tail: 0.1, tuft: 0.02, base: [0.2, 0.17, 0.15], belly: [0.26, 0.22, 0.2], crest: null, quills: 0.2,
  hd: { len: 0.2, skull: [0.085, 0.085], snout: [0.055, 0.05], earS: 0.12 }, hoof: false, walk: 0.8, run: 6.5, stride: [0.35, 0.9], meat: 30, strike: 0.95, xp: 5, kick: null, prick: 9, burrow: false, mini: '#3a3430' };
SPECIES.jakhals = derive('hyena', 0.55, { name: 'Jakhals', pl: 'jakhalzen', base: [0.74, 0.56, 0.32], belly: [0.9, 0.82, 0.66], dark: [0.16, 0.13, 0.11], crest: [0.25, 0.22, 0.2], brindle: false, bigEar: 1.7, hp: 0.4, tail: 0.38, tuft: 0.05, run: 14.5, pl: 'jakhalzen' });
SPECIES.luipaard = derive('leeuwin', 0.74, { name: 'Luipaard', pl: 'luipaarden', base: [0.9, 0.72, 0.4], tex: 'spots', tail: 0.9, tuft: 0.04, run: 14, mane: false });
SPECIES.jachtluipaard = derive('leeuwin', 0.8, { name: 'Jachtluipaard', pl: 'jachtluipaarden', base: [0.92, 0.76, 0.48], tex: 'dots', chestW: 0.15, bellyW: 0.115, bellyH: 0.13, hipW: 0.13, hipH: 0.15, legF: [0.06, 0.04, 0.034], legH: [0.085, 0.045, 0.034], paw: 0.05, tail: 0.85, tuft: 0.04, hk: 0.8, run: 22, stride: [1.1, 4.2] });
SPECIES.hond = derive('hyena', 0.88, { name: 'Wilde hond', pl: 'wilde honden', base: [0.92, 0.76, 0.5], belly: [0.92, 0.8, 0.6], tex: 'hond', crest: null, bigEar: 1.9, hp: 0.68, hipW: 0.14, hipH: 0.16, tail: 0.4, run: 13.5 });

export function makeAnimal(kind, seed = 1) {
  const S = SPECIES[kind], r = rng(seed * 7919 + 13);
  if (CAT.ready && (kind === 'leeuw' || kind === 'leeuwin')) { if (!CAT.tpl.leeuw) { CAT.build('leeuw', SPECIES.leeuw, [0.69, 0.53, 0.33], CREAM, DARK, [1.0, 1.04, 1.12], true); CAT.build('leeuwin', SPECIES.leeuwin, [0.78, 0.63, 0.43], CREAM, DARK, [1, 1, 1], false); } return makeCat(kind, S, seed); }
  const tone = 0.93 + r() * 0.14;
  const base = mulc(S.base, tone), belly = S.belly, dark = S.dark;
  if (S.stripes && !_stripe) _stripe = stripeTexture();
  const mat = S.stripes ? matFor('zebra', { map: _stripe }) : S.tex ? matFor(S.tex, { map: coatTexture(S.tex) }) : matFor('plain', {});
  const plain = matFor('plain', {});
  const fur = (u, up) => {
    if (S.band) { if (u < 0.2 && up < 0.55) return u < 0.13 || up < 0.2 ? belly : dark; if (up < -0.5) return belly; if (up < -0.2 && u > 0.22 && u < 0.8) return dark; if (up < -0.2) return mix3(base, belly, 0.5); return mix3(mulc(base, 1.04), mulc(base, 0.8), clamp(up, 0, 1)); }
    if (S.brindle) { const st = smooth((Math.sin(u * 46 + up * 1.4 + Math.sin(up * 3 + u * 9) * 0.8) - 0.25) * 2.2) * smooth((u - 0.42) * 6) * smooth((up + 0.75) * 2); const c0 = up < 0 ? mix3(base, belly, smooth(-up * 1.5 - 0.3)) : mix3(mulc(base, 1.12), mulc(base, 0.9), up); return mix3(mix3(c0, [0.5, 0.44, 0.38], smooth((0.45 - u) * 3) * 0.35), mulc(dark, 1.25), st * 0.8); }
    if (S.stripes) return up < -0.75 ? [0.96, 0.94, 0.9] : [1, 1, 1];
    return up < 0 ? mix3(base, belly, smooth(-up * 1.5 - 0.3)) : mix3(base, mulc(base, 0.84), up);
  };
  const legCol = (u, up) => (S.hoof && u > 0.9) ? dark : (S.stripes ? [1, 1, 1] : S.band ? mix3(base, belly, 0.25) : S.head === 'kat' ? mix3(mulc(base, 0.98), belly, clamp(u * 0.5 - 0.15, 0, 0.3)) : mix3(base, belly, 0.15 + u * 0.2));
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const hipX = -S.L / 2, shX = S.L / 2, topH = S.hp + 0.03, topS = S.sh + 0.06;
  const hipC = topH - S.hipH, shC = topS - S.chestH, midC = lerp(topH, topS, 0.5) - 0.02 - S.bellyH;
  const add = (parent, geo, m = mat) => { const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; parent.add(me); return me; };
  // romp
  add(body, loft([
    { x: hipX - S.hipW * 1.15, y: hipC + S.hipH * 0.25, w: 0.03, h: 0.04 },
    { x: hipX - S.hipW * 0.75, y: hipC + S.hipH * 0.08, w: S.hipW * 0.72, h: S.hipH * 0.78 },
    { x: hipX + 0.02, y: hipC, w: S.hipW, h: S.hipH },
    { x: 0, y: midC, w: S.bellyW, h: S.bellyH },
    { x: shX - 0.12, y: shC, w: S.chestW, h: S.chestH },
    { x: shX + S.chestW * 0.55, y: shC + S.chestH * 0.12, w: S.chestW * 0.84, h: S.chestH * 0.84 },
    { x: shX + S.chestW * 1.05, y: shC + S.chestH * 0.3, w: S.neckR0 * 0.9, h: S.neckR0 * 0.95 },
    { x: shX + S.chestW * 1.25, y: shC + S.chestH * 0.36, w: 0.03, h: 0.03 },
  ], fur, { rs: 16 }));
  // nek + kop
  const neck = new THREE.Group(); neck.position.set(shX + S.chestW * 0.55, shC + S.chestH * 0.3, 0); body.add(neck);
  const nl = S.neckLen;
  add(neck, loft([{ x: -0.16, y: -0.03, w: S.neckR0 * 0.9, h: S.neckR0 }, { x: 0, y: 0, w: S.neckR0, h: S.neckR0 * 1.08 }, { x: nl * 0.6, y: 0.01, w: lerp(S.neckR0, S.neckR1, 0.65), h: lerp(S.neckR0, S.neckR1, 0.6) }, { x: nl + 0.04, y: 0, w: S.neckR1, h: S.neckR1 }], fur, { rs: 12, us: Math.max(1, nl / 0.6) }));
  const head = new THREE.Group(); head.position.set(nl, 0, 0); neck.add(head);
  const earL = new THREE.Group(), earR = new THREE.Group();
  const extra = [];   // losse onderdelen zonder patroon
  let jawY = -0.05, headLen = 0.4;
  if (S.head === 'kat') {
    const hb = base, k = S.neckR1 / 0.165 * 1.2 * (S.hk || 1), face = mix3(base, belly, 0.3), white = [0.97, 0.94, 0.87], nose = [0.16, 0.09, 0.08];
    // schedel, snuit met donkere neusrug en lichte wangen
    add(head, loft([{ x: -0.13 * k, y: 0, w: 0.125 * k, h: 0.135 * k }, { x: 0.0, y: 0.03 * k, w: 0.18 * k, h: 0.172 * k }, { x: 0.13 * k, y: 0.02 * k, w: 0.165 * k, h: 0.145 * k }, { x: 0.23 * k, y: -0.03 * k, w: 0.118 * k, h: 0.1 * k }, { x: 0.34 * k, y: -0.05 * k, w: 0.105 * k, h: 0.088 * k }, { x: 0.4 * k, y: -0.058 * k, w: 0.07 * k, h: 0.06 * k }, { x: 0.42 * k, y: -0.06 * k, w: 0.02 * k, h: 0.02 * k }],
      (u, up, sd) => { if (u > 0.55) { if (up < -0.15) return white; if (up > 0.45 && Math.abs(sd) < 0.6) return mix3(base, [0.5, 0.36, 0.22], 0.55); return face; } return up < -0.35 ? belly : mix3(base, mulc(base, 0.9), clamp(up, 0, 1)); }, { rs: 16, sub: 6 }), plain);
    extra.push(blob(0.415 * k, -0.035 * k, 0, 0.032 * k, 0.03 * k, 0.05 * k, nose, 8));
    extra.push(blob(0.3 * k, -0.115 * k, 0, 0.085 * k, 0.035 * k, 0.065 * k, white, 8));
    for (const s of [-1, 1]) {
      extra.push(blob(0.345 * k, -0.068 * k, s * 0.05 * k, 0.062 * k, 0.046 * k, 0.052 * k, white, 8));     // snorkussen
      extra.push(blob(0.165 * k, 0.085 * k, s * 0.105 * k, 0.03 * k, 0.026 * k, 0.022 * k, [0.1, 0.06, 0.04], 8));   // oogrand
      extra.push(blob(0.178 * k, 0.085 * k, s * 0.112 * k, 0.02 * k, 0.019 * k, 0.016 * k, [0.85, 0.6, 0.18], 8));    // oog
      extra.push(blob(0.19 * k, 0.085 * k, s * 0.118 * k, 0.009 * k, 0.012 * k, 0.008 * k, [0.03, 0.02, 0.02], 6));
      extra.push(blob(0.14 * k, 0.125 * k, s * 0.085 * k, 0.06 * k, 0.03 * k, 0.045 * k, mulc(base, 0.93), 8));        // wenkbrauwboog
      const e = s < 0 ? earL : earR; e.position.set(-0.03 * k, 0.16 * k, s * 0.13 * k); if (S.bigEar) e.scale.setScalar(S.bigEar);
      add(e, mergeGeometries([blob(0, 0.035 * k, 0, 0.028 * k, 0.06 * k, 0.055 * k, mulc(base, 0.95), 8), blob(0.014 * k, 0.035 * k, 0, 0.018 * k, 0.042 * k, 0.038 * k, [0.3, 0.2, 0.15], 8), blob(-0.018 * k, 0.04 * k, 0, 0.014 * k, 0.045 * k, 0.045 * k, [0.12, 0.08, 0.06], 8)]), plain);
      head.add(e);
    }
    headLen = 0.42 * k; jawY = -0.1 * k;
    // spieren: schouders en dijen
    const mus = [];
    for (const s of [-1, 1]) {
      mus.push(blob(shX - 0.1, shC + S.chestH * 0.1, s * S.chestW * 0.74, S.chestW * 0.7, S.chestH * 0.82, S.chestW * 0.42, mulc(base, 0.98), 10));
      mus.push(blob(hipX + 0.1, hipC - S.hipH * 0.15, s * S.hipW * 0.72, S.hipW * 0.85, S.hipH * 0.95, S.hipW * 0.42, mulc(base, 0.98), 10));
    }
    if (!S.tex) add(body, mergeGeometries(mus), plain);
    if (S.mane) {
      const m0 = [0.72, 0.53, 0.29], m1 = [0.47, 0.30, 0.15], m2 = [0.17, 0.10, 0.06];
      const mcol = (t) => (t < 0.5 ? mix3(m0, m1, t * 2) : mix3(m1, m2, t * 2 - 1));
      const mc = (u, up) => mcol(clamp(0.2 + (1 - u) * 0.5 + (up < 0 ? -up * 0.45 : 0) + (nzA.n2(u * 14, up * 6) - 0.5) * 0.5, 0, 1));
      const sec = [{ x: -0.5, y: -0.2, w: 0.16, h: 0.2 }, { x: -0.3, y: -0.17, w: 0.33, h: 0.42 }, { x: 0.0, y: -0.09, w: 0.39, h: 0.48 }, { x: nl * 0.75, y: -0.01, w: 0.37, h: 0.42 }, { x: nl + 0.03, y: 0.03, w: 0.27, h: 0.3 }, { x: nl + 0.09, y: 0.03, w: 0.1, h: 0.12 }];
      add(neck, loft(sec, mc, { rs: 22, shag: 0.12, sub: 7 }), plain);
      // losse plukken geven de manen volume en een ruige rand
      const tufts = [], rr = rng(seed * 31 + 5), q = new THREE.Quaternion(), UPV = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
      const tuft = (x, y, z, dx, dy, dz, len, rad, c) => {
        const g = new THREE.ConeGeometry(rad, len, 5, 1); g.translate(0, len * 0.5, 0); dir.set(dx, dy, dz).normalize(); q.setFromUnitVectors(UPV, dir); g.applyQuaternion(q); g.translate(x - dir.x * len * 0.35, y - dir.y * len * 0.35, z - dir.z * len * 0.35);
        const n = g.attributes.position.count, cl = new Float32Array(n * 3), tip = mulc(c, 0.8);
        for (let i = 0; i < n; i++) { const t = g.attributes.uv.getY(i) > 0.5 ? c : tip; cl[i * 3] = lin(t[0]); cl[i * 3 + 1] = lin(t[1]); cl[i * 3 + 2] = lin(t[2]); }
        g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); return g.toNonIndexed();
      };
      for (let i = 0; i < 150; i++) {
        const u = rr(), th = rr() * TAU, f = u * (sec.length - 1), i0 = Math.min(sec.length - 2, f | 0), t = f - i0, A0 = sec[i0], A1 = sec[i0 + 1];
        const cx = lerp(A0.x, A1.x, t), cy = lerp(A0.y, A1.y, t), w = lerp(A0.w, A1.w, t) * 0.98, h = lerp(A0.h, A1.h, t) * 0.98, cs = Math.cos(th), sn = Math.sin(th);
        const tone = clamp(0.15 + (1 - u) * 0.55 + (sn < 0 ? -sn * 0.45 : 0) + (rr() - 0.5) * 0.35, 0, 1);
        tufts.push(tuft(cx, cy + sn * h, cs * w, -0.75 + (rr() - 0.5) * 0.3, sn * 0.5 - 0.35, cs * 0.55, 0.2 + rr() * 0.16, 0.05 + rr() * 0.035, mcol(tone)));
      }
      add(neck, mergeGeometries(tufts), plain);
      // kraag rond het gezicht
      const ruff = [];
      for (let i = 0; i < 46; i++) {
        const th = (i / 46) * TAU + rr() * 0.1, cs = Math.cos(th), sn = Math.sin(th), r1 = 0.2 * k + rr() * 0.03;
        if (sn > -0.2 || rr() < 0.8) ruff.push(tuft(0.02 * k + rr() * 0.05, 0.02 * k + sn * r1 * 1.05, cs * r1, -1.0, sn * 0.55, cs * 0.6, 0.15 + rr() * 0.08, 0.05 + rr() * 0.02, mcol(clamp(0.05 + (sn < 0 ? -sn * 0.5 : 0) + rr() * 0.25, 0, 1))));
      }
      add(head, mergeGeometries(ruff), plain);
    }
  } else {
    // hoefdier of zwaar dier: lange kop die schuin omlaag wijst
    const g = S.head === 'gazelle', w = S.head === 'gnoe', dk = S.head === 'dik', k = S.hk || (g ? 0.5 : 1), hl = dk ? S.hd.len : (w ? 0.5 : 0.46) * k;
    const hg = new THREE.Group(); hg.rotation.z = S.headTilt !== undefined ? S.headTilt : g ? -1.15 : w ? -1.0 : -0.95; head.add(hg);
    const male = r() < 0.55, horn = S.horn || (g ? 'ring' : w ? 'boog' : null), hs = S.hornS || 1;
    if (dk) {
      // dikke kop: schedel die overloopt in een brede snuit, met oren, slagtanden, slurf of hoorn
      const H = S.hd, sw = H.skull[0], sv = H.skull[1], nw = H.snout[0], nv = H.snout[1], dp = [], ivory = [0.93, 0.9, 0.8];
      const hc = (u, up) => (up < -0.45 ? mix3(base, belly, 0.6) : u > 0.82 ? mulc(base, H.noseK || 0.82) : mix3(base, mulc(base, 0.88), clamp(up, 0, 1)));
      add(hg, loft([{ x: -sw * 0.9, y: 0, w: sw * 0.55, h: sv * 0.65 }, { x: 0, y: 0, w: sw, h: sv }, { x: hl * 0.45, y: -sv * 0.1, w: lerp(sw, nw, 0.6), h: lerp(sv, nv, 0.6) }, { x: hl * 0.85, y: -sv * 0.16, w: nw, h: nv }, { x: hl, y: -sv * 0.16, w: nw * 0.55, h: nv * 0.55 }], hc, { rs: 12 }), plain);
      const ey = Math.max(0.012, sw * 0.11);
      for (const s of [-1, 1]) {
        dp.push(blob(sw * 0.35, sv * 0.5, s * sw * 0.8, ey, ey, ey * 0.8, [0.05, 0.04, 0.03], 6));
        const e = s < 0 ? earL : earR;
        if (H.ear === 'flap') { e.position.set(-sw * 0.25, sv * 0.35, s * sw * 0.85); add(e, blob(-sw * 0.15, -sv * 0.2, s * sw * 0.55, sw * 0.14, sv * 1.0, sw * 0.7, mulc(base, 0.9), 10), plain); }
        else { e.position.set(-sw * 0.5, sv * 0.75, s * sw * 0.7); e.rotation.x = s * 0.5; add(e, cone(0, 0, 0, sw * (H.earS || 0.28), sw * (H.earS || 0.28) * 2.6, mulc(base, 0.9), 0, 0, 6), plain); }
        hg.add(e);
        if (H.tusk) { const T = H.tusk; dp.push(tube([[hl * 0.6, -nv * 0.5, s * nw * 0.8], [hl * 0.6 + T[0] * 0.5, -nv * 0.5 - T[0] * T[2], s * (nw * 0.9 + T[0] * 0.25)], [hl * 0.6 + T[0], -nv * 0.5 - T[0] * T[2] * 0.6 + T[0] * T[3], s * (nw * 0.9 + T[0] * 0.3)]], T[1], ivory, 6)); }
        if (H.wart) dp.push(blob(hl * 0.5, -sv * 0.05, s * nw * 1.3, 0.025, 0.03, 0.03, mulc(base, 0.8), 6));
        if (H.teeth) for (let i = 0; i < 5; i++) dp.push(cone(hl * (0.4 + i * 0.12), -nv * 0.9, s * nw * 0.85, 0.012, -0.045, ivory, 0, 0, 4));
      }
      if (H.trunk) add(hg, loft([{ x: hl * 0.75, y: -sv * 0.25, w: nw, h: nv }, { x: hl * 1.0, y: -sv * 0.75, w: nw * 0.85, h: nv * 0.85 }, { x: hl * 1.1, y: -sv * 1.6, w: nw * 0.66, h: nv * 0.66 }, { x: hl * 1.08, y: -sv * 2.5, w: nw * 0.5, h: nv * 0.5 }, { x: hl * 1.18, y: -sv * 3.1, w: nw * 0.4, h: nv * 0.4 }, { x: hl * 1.3, y: -sv * 3.2, w: nw * 0.3, h: nv * 0.3 }], () => mulc(base, 0.92), { rs: 10 }), plain);
      if (H.nose) { dp.push(cone(hl * 0.86, nv * 0.4, 0, nw * 0.42, H.nose[0], [0.3, 0.28, 0.25], 0, -0.35, 7)); dp.push(cone(hl * 0.55, nv * 0.7, 0, nw * 0.36, H.nose[1], [0.3, 0.28, 0.25], 0, -0.2, 7)); }
      if (H.nostril) for (const s of [-1, 1]) dp.push(blob(hl * 0.92, nv * 0.55, s * nw * 0.5, nw * 0.22, nv * 0.3, nw * 0.22, mulc(base, 0.85), 6));
      if (dp.length) add(hg, mergeGeometries(dp.map(e => e.index ? e.toNonIndexed() : e)), plain);
    } else {
    const hc = (u, up) => S.stripes ? [1, 1, 1] : w ? (S.faceCol || dark) : (u > 0.8 ? mulc(dark, 2) : (up < -0.4 ? belly : base));
    add(hg, loft([{ x: -0.1 * k, y: 0.01, w: 0.09 * k, h: 0.1 * k }, { x: 0.02 * k, y: 0.0, w: 0.115 * k, h: 0.13 * k }, { x: hl * 0.55, y: -0.01 * k, w: 0.085 * k, h: 0.095 * k }, { x: hl * 0.92, y: -0.015 * k, w: (w ? 0.09 : 0.07) * k, h: 0.07 * k }, { x: hl, y: -0.015 * k, w: 0.04 * k, h: 0.04 * k }], hc, { rs: 10 }), S.stripes || S.tex ? mat : plain);
    if (S.stripes) extra.push(blob(hl * 0.97, -0.015, 0, 0.05, 0.062, 0.062, dark, 7));
    for (const s of [-1, 1]) {
      extra.push(blob(0.1 * k, 0.07 * k, s * 0.1 * k, 0.022 * k + 0.004, 0.022 * k + 0.004, 0.016 * k + 0.004, [0.05, 0.04, 0.03], 6));
      const e = s < 0 ? earL : earR; e.position.set(-0.04 * k, 0.1 * k, s * 0.09 * k); e.rotation.x = s * 0.6; e.rotation.z = 0.5;
      add(e, cone(0, 0, 0, 0.045 * k + 0.008, (g ? 0.2 : 0.17) * k + 0.03, S.stripes ? [0.9, 0.88, 0.84] : w ? dark : base, 0, 0, 6), plain);
      hg.add(e);
      if (horn === 'ring') for (let i = 0; i < 4; i++) extra.push(cone(-0.07 - i * 0.012, 0.07 + i * 0.062, s * (0.03 + i * 0.004), 0.013 - i * 0.002, 0.075, [0.1, 0.08, 0.07], 0, 0.55 - i * 0.12, 5));
      if (horn === 'lyre' && male) extra.push(tube([[-0.05 * k, 0.09 * k, s * 0.04 * k], [-0.14 * k, 0.3 * k, s * 0.16 * k], [-0.24 * k, 0.5 * k, s * 0.2 * k], [-0.2 * k, 0.72 * k, s * 0.12 * k], [-0.12 * k, 0.86 * k, s * 0.14 * k]], 0.022 * k, [0.1, 0.08, 0.07], 10));
      if (horn === 'kort') extra.push(tube([[-0.05 * k, 0.09 * k, s * 0.04 * k], [-0.14 * k, 0.24 * k, s * 0.07 * k], [-0.3 * k, 0.3 * k, s * 0.1 * k]], 0.024 * k, [0.3, 0.27, 0.22], 6));
      if (horn === 'knob') { extra.push(tube([[-0.05, 0.1, s * 0.05], [-0.07, 0.25, s * 0.055]], 0.022, [0.5, 0.36, 0.2], 3)); extra.push(blob(-0.07, 0.26, s * 0.055, 0.03, 0.03, 0.03, [0.12, 0.1, 0.08], 6)); }
      if (horn === 'boog') extra.push(tube([[-0.05, 0.1, s * 0.05], [-0.06, 0.1, s * 0.2 * hs], [-0.03, 0.17 * hs, s * 0.27 * hs], [0.02, 0.26 * hs, s * 0.2 * hs]], 0.03 * (0.6 + 0.4 * hs), [0.12, 0.12, 0.12], 8));
    }
    if (horn === 'boog' && hs > 1.2) extra.push(blob(-0.05, 0.11, 0, 0.07, 0.05, 0.13, [0.14, 0.13, 0.12], 8));
    if (extra.length) { const eg = mergeGeometries(extra.map(e => { const q = e.index ? e.toNonIndexed() : e; return q; })); eg.rotateZ(hg.rotation.z); extra.length = 0; extra.push(eg); }
    if (S.beard) add(neck, loft([{ x: 0.0, y: -0.2, w: 0.05, h: 0.1 }, { x: nl * 0.5, y: -0.22, w: 0.07, h: 0.16 }, { x: nl, y: -0.2, w: 0.05, h: 0.13 }, { x: nl + 0.08, y: -0.25, w: 0.02, h: 0.05 }], () => S.beard, { rs: 8, shag: 0.2 }), plain);
    if (g && !S.noFace) { const fs = []; for (const s of [-1, 1]) { fs.push(blob(hl * 0.5, 0.025, s * 0.036, hl * 0.42, 0.012, 0.012, [0.97, 0.95, 0.9], 6)); fs.push(blob(hl * 0.55, -0.002, s * 0.04, hl * 0.36, 0.011, 0.011, dark, 6)); } const fg = mergeGeometries(fs); add(hg, fg, plain); }
    }
    if (S.crest) add(neck, loft([{ x: -0.3, y: S.neckR0 * 0.9, w: 0.028, h: 0.05 }, { x: 0, y: S.neckR0 * 1.05, w: 0.035, h: 0.1 }, { x: nl * 0.6, y: S.neckR1 * 1.15, w: 0.035, h: 0.11 }, { x: nl + 0.03, y: S.neckR1 * 1.0, w: 0.03, h: 0.08 }, { x: nl + 0.1, y: S.neckR1 * 0.6, w: 0.015, h: 0.03 }], (u) => (S.stripes && Math.sin(u * 60) > 0.1 ? [0.92, 0.9, 0.86] : S.crest), { rs: 6, sub: 8 }), plain);
    headLen = hl; jawY = -hl * 0.8;
    const mus = [], mc = S.stripes ? [1, 1, 1] : null, top = (c) => mc || c;
    if (!S.stripes && !S.tex && !S.smooth) for (const s of [-1, 1]) {
      mus.push(blob(shX - 0.08, shC + S.chestH * 0.02, s * S.chestW * 0.7, S.chestW * 0.62, S.chestH * 0.8, S.chestW * 0.4, top(S.band ? mulc(base, 0.97) : S.brindle ? mulc(base, 1.05) : base), 10));
      mus.push(blob(hipX + 0.1, hipC - S.hipH * 0.05, s * S.hipW * 0.68, S.hipW * 0.86, S.hipH * 0.92, S.hipW * 0.42, top(S.band ? mulc(base, 0.97) : S.brindle ? mulc(base, 0.96) : base), 10));
    }
    if (S.hump) mus.push(blob(shX - 0.1, shC + S.chestH * 0.86, 0, 0.3, 0.13, S.chestW * 0.55, mulc(base, 0.8), 10));
    if (mus.length) add(body, mergeGeometries(mus), plain);
  }
  if (extra.length) add(head, mergeGeometries(extra.map(e => e.index ? e.toNonIndexed() : e)), plain);
  // poten
  const legs = [];
  const mkLeg = (front, side) => {
    const R = front ? S.legF : S.legH, px = front ? shX - 0.06 : hipX + 0.04, py = front ? shC - S.chestH * 0.25 : hipC - S.hipH * 0.15, pz = side * (front ? S.chestW * 0.6 : S.hipW * 0.62);
    const hip = new THREE.Group(); hip.position.set(px, py, pz); body.add(hip);
    const knee = new THREE.Group(); hip.add(knee);
    const span = py - S.paw * 0.55; let a, b, rest, krest;
    if (front || S.pillar) {
      a = span * 0.5; b = span * 0.5; rest = 0.0; krest = 0;
      add(hip, loft([{ x: 0, y: 0.1, w: R[0] * 0.8, h: R[0] }, { x: 0, y: -0.02, w: R[0], h: R[0] * 1.15 }, { x: 0, y: -a * 0.7, w: R[1] * 1.1, h: R[1] * 1.25 }, { x: 0, y: -a - 0.02, w: R[1], h: R[1] }].map(p => ({ x: -p.y, y: p.x, w: p.w, h: p.h })), legCol, { rs: 8, sub: 3 })).rotation.z = -Math.PI / 2;
      knee.position.set(0, -a, 0);
      add(knee, loft([{ y: 0.03, w: R[1], h: R[1] }, { y: -b * 0.5, w: R[2], h: R[2] * 1.1 }, { y: -b + 0.02, w: R[2], h: R[2] }].map(p => ({ x: -p.y, y: 0, w: p.w, h: p.h })), (u, up) => legCol(0.5 + u * 0.5, up), { rs: 8, sub: 3 })).rotation.z = -Math.PI / 2;
    } else {
      const c = span * 0.34; a = span * 0.4; b = (span - c - a * Math.cos(0.5)) / Math.cos(0.55); rest = 0.5; krest = -1.05;
      add(hip, loft([{ y: 0.12, w: R[0] * 0.7, h: R[0] * 0.9 }, { y: -0.02, w: R[0], h: R[0] * 1.35 }, { y: -a * 0.65, w: R[1] * 1.25, h: R[1] * 1.6 }, { y: -a - 0.02, w: R[1], h: R[1] * 1.1 }].map(p => ({ x: -p.y, y: 0, w: p.w, h: p.h })), legCol, { rs: 8, sub: 3 })).rotation.z = -Math.PI / 2;
      knee.position.set(0, -a, 0);
      // scheen + middenvoet (knik naar voren)
      const ex = Math.sin(0.55) * c, ey = -b - Math.cos(0.55) * c;
      add(knee, loft([{ x: 0, y: 0.03, w: R[1], h: R[1] }, { x: 0, y: -b * 0.6, w: R[2] * 1.05, h: R[2] * 1.2 }, { x: 0.01, y: -b, w: R[2], h: R[2] * 1.1 }, { x: ex * 0.6, y: lerp(-b, ey, 0.6), w: R[2] * 0.92, h: R[2] * 0.95 }, { x: ex, y: ey, w: R[2] * 0.95, h: R[2] }].map(p => ({ x: -p.y, y: p.x, w: p.w, h: p.h })), (u, up) => legCol(0.4 + u * 0.6, up), { rs: 8, sub: 3 })).rotation.z = -Math.PI / 2;
      b = { len: b, ex, ey };
    }
    const fx = front || S.pillar ? 0 : b.ex, fy = front || S.pillar ? -b : b.ey;
    const pawG = S.hoof ? blob(fx + 0.01, fy - S.paw * 0.1, 0, S.paw * 0.95, S.paw * 0.75, S.paw * 0.85, dark, 6)
      : blob(fx + S.paw * 0.45, fy - S.paw * 0.05, 0, S.paw * 1.3, S.paw * 0.62, S.paw * 1.02, mix3(base, belly, 0.3), 8);
    add(knee, pawG, plain);
    if (S.hoof) { add(knee, blob(0, 0, 0, R[1] * 1.1, R[1] * 1.2, R[1] * 1.04, S.stripes ? [1, 1, 1] : legCol(0.45, 0), 7), mat); add(knee, blob(fx, fy + S.paw * 1.2, 0, R[2] * 1.15, R[2] * 1.3, R[2] * 1.1, S.stripes ? [1, 1, 1] : legCol(0.85, 0), 6), mat); }
    const L = { hip, knee, front, side, rest, krest, len: span };
    hip.rotation.z = rest; knee.rotation.z = krest; legs.push(L); if (S.biped && front) hip.visible = false; return L;
  };
  mkLeg(true, -1); mkLeg(true, 1); mkLeg(false, -1); mkLeg(false, 1);
  if (S.quills) {   // stekels: lange zwart-witte pennen die naar achteren over de rug liggen
    const qs = [], rq = rng(seed * 17 + 3);
    for (let i = 0; i < 70; i++) { const u = rq(), x = lerp(shX - 0.05, hipX - S.hipW * 0.6, u), a = (rq() - 0.5) * 2.2, w = lerp(S.chestW, S.hipW, u), h = lerp(S.chestH, S.hipH, u), yc = lerp(shC, hipC, u), len = S.quills * (0.6 + rq() * 0.6) * (0.6 + u * 0.7); qs.push(blob(x - len * 0.6, yc + Math.cos(a) * h * 1.02 + len * 0.22, Math.sin(a) * w * 1.02, len, 0.012, 0.012, i % 3 ? [0.93, 0.9, 0.82] : [0.1, 0.09, 0.08], 5)); }
    add(body, mergeGeometries(qs), plain);
  }
  if (S.plume) {   // struisvogel: witte pluimen aan vleugel en staart
    const pl = []; for (const s of [-1, 1]) pl.push(blob(-0.02, midC + S.bellyH * 0.25, s * S.bellyW * 0.95, S.L * 0.75, S.bellyH * 0.5, 0.05, [0.12, 0.11, 0.11], 8), blob(hipX - 0.02, midC - S.bellyH * 0.1, s * S.bellyW * 0.9, S.L * 0.35, S.bellyH * 0.28, 0.05, S.plume, 8));
    pl.push(blob(hipX - S.hipW * 0.9, hipC + S.hipH * 0.25, 0, 0.2, 0.16, 0.17, S.plume, 8)); add(body, mergeGeometries(pl), plain);
  }
  // staart
  const tail = new THREE.Group(); tail.position.set(hipX - S.hipW * 0.95, hipC + S.hipH * 0.35, 0); body.add(tail);
  const tl = S.tail, tr = S.tuft;
  const tailCol = (u) => (u > 0.8 ? dark : (S.stripes ? [0.9, 0.9, 0.88] : S.crest ? S.crest : base));
  if (S.tailFlat) add(tail, loft([{ x: 0.1, y: 0, w: S.hipW * 0.8, h: S.hipH * 0.8 }, { x: -tl * 0.3, y: -0.02, w: S.hipW * 0.55, h: S.hipH * 0.7 }, { x: -tl * 0.7, y: -0.05, w: S.hipW * 0.25, h: S.hipH * 0.5 }, { x: -tl, y: -0.06, w: 0.02, h: 0.04 }], (u, up) => (up < -0.3 ? belly : mulc(base, 0.9)), { rs: 8, sub: 4 }), plain);
  else add(tail, loft([{ x: 0.05, y: 0.02, w: tr * 0.75, h: tr * 0.75 }, { x: -tl * 0.18, y: -tl * 0.12, w: tr * 0.6, h: tr * 0.6 }, { x: -tl * 0.3, y: -tl * 0.5, w: tr * 0.45, h: tr * 0.45 }, { x: -tl * 0.33, y: -tl * 0.82, w: tr * 0.42, h: tr * 0.42 }, { x: -tl * 0.3, y: -tl * 0.92, w: tr * 1.0, h: tr * 1.0 }, { x: -tl * 0.27, y: -tl * 1.02, w: tr * 0.3, h: tr * 0.3 }], tailCol, { rs: 6, sub: 4 }), plain);

  const A = { kind, S, root, body, neck, head, earL, earR, legs, tail, phase: r(), crouch: 0, lie: 0, side: 0, headPitch: 0, headYaw: 0, runF: 0, t: r() * 10, jawY, headLen, pounce: 0 };
  A.neckRest = S.neckAng; neck.rotation.z = S.neckAng; head.rotation.z = -S.neckAng * 0.75;
  return A;
}

// Zet de houding. st: {speed, mode: 'idle'|'move'|'stalk'|'rest'|'eat'|'drink'|'dead'|'alert', lookYaw}
export function animate(A, dt, st) {
  if (A.cat) return animateCat(A, dt, st);
  const S = A.S, sp = st.speed || 0;
  A.t += dt;
  const k = 1 - Math.exp(-dt * 7);
  const mode = st.mode;
  const tc = mode === 'stalk' ? 1 : 0, tl = mode === 'rest' ? 1 : 0, ts = mode === 'dead' || mode === 'thrash' ? 1 : 0, thr = mode === 'thrash' ? (st.thrash || 0) : 0, sag = st.sag || 0;
  A.crouch = lerp(A.crouch, tc, k); A.lie = lerp(A.lie, tl, 1 - Math.exp(-dt * 3)); A.side = lerp(A.side, ts, 1 - Math.exp(-dt * (mode === 'thrash' ? 7 : 5)));
  const runF = smooth((sp - S.walk * 1.6) / (S.run * 0.45)); A.runF = lerp(A.runF, runF, k);
  const stride = lerp(S.stride[0], S.stride[1], A.runF) * (1 - 0.25 * A.crouch);
  A.phase = (A.phase + (sp / stride) * dt) % 1;
  const moving = clamp(sp / (S.walk * 0.6), 0, 1), rf = A.runF;
  const amp = lerp(0.36, 0.72, rf) * moving * (1 - 0.2 * A.crouch);
  const lieK = smooth(A.lie), sideK = smooth(A.side);
  const P = A.phase, legLen = A.legs[0].len;
  // potenvolgorde: stap = LA, LV, RA, RV; galop = achter samen, voor samen
  const offs = (L) => {
    const w = L.front ? (L.side < 0 ? 0.25 : 0.75) : (L.side < 0 ? 0 : 0.5);
    const g = L.front ? (L.side < 0 ? 0.5 : 0.62) : (L.side < 0 ? 0 : 0.1);
    return lerp(w, g, rf);
  };
  for (const L of A.legs) {
    const p = (P + offs(L)) % 1, duty = lerp(0.62, 0.42, rf);
    let sw, lift = 0;
    if (p < duty) sw = 1 - 2 * (p / duty); else { const s = (p - duty) / (1 - duty); sw = -Math.cos(Math.PI * s); lift = Math.sin(Math.PI * s); }
    let hip = L.rest + sw * amp, knee = L.krest - lift * lerp(0.7, 1.25, rf) * moving;
    if (L.front) { hip += lift * 0.25 * moving; }
    // sluipen: door de poten zakken
    hip += A.crouch * (L.front ? 0.55 : 0.4); knee -= A.crouch * (L.front ? 1.0 : 0.5);
    // liggen
    if (lieK > 0.001) { hip = lerp(hip, L.front ? 1.38 : 1.25, lieK); knee = lerp(knee, L.front ? -0.15 : -2.2, lieK); }
    if (sideK > 0.001) { hip = lerp(hip, L.front ? 0.5 : 0.2, sideK); knee = lerp(knee, L.front ? -0.4 : -0.8, sideK); }
    if (thr > 0) { const w = A.t * 15 + (L.front ? 0 : 2.2) + L.side * 1.4; hip += Math.sin(w) * 0.8 * thr * sideK; knee -= (0.5 + 0.5 * Math.sin(w + 1.1)) * 1.0 * thr * sideK; }
    if (sag > 0 && !L.front) { hip += 0.5 * sag; knee -= 0.9 * sag; }
    L.hip.rotation.z = hip; L.knee.rotation.z = knee;
    if (A.pounce > 0) { L.hip.rotation.z = L.front ? 1.1 : -0.7; L.knee.rotation.z = L.front ? -0.3 : -0.3; }
  }
  // lijf
  const bob = moving * (lerp(0.012, 0.07, rf) * Math.abs(Math.sin(P * TAU * (rf > 0.5 ? 1 : 2))));
  const breathe = Math.sin(A.t * 1.6) * 0.006;
  const lieDrop = legLen - Math.min(S.bellyH, S.chestH) * 0.9;
  A.body.position.y = bob + breathe - A.crouch * legLen * 0.3 - lieK * lieDrop * 0.86 + sideK * (globalThis.SIDEY ?? (Math.max(S.bellyW, S.chestW) * 0.92 - (S.hp - S.bellyH) * 0.12));
  A.body.rotation.z = moving * rf * Math.sin(P * TAU + 0.6) * 0.085 + (A.pounce > 0 ? 0.25 : 0);
  A.body.rotation.x = sideK * 1.45 + Math.sin(A.t * 11) * 0.13 * thr;
  if (sag > 0) { A.body.rotation.z -= 0.16 * sag; A.body.position.y -= 0.12 * sag * legLen; A.body.rotation.x += Math.sin(A.t * 9) * 0.1 * sag; }
  // nek en kop
  let hp = 0;
  if (mode === 'eat' || mode === 'drink') hp = 1; else if (mode === 'stalk') hp = 0.38; else if (mode === 'rest') hp = 0.12; else if (mode === 'dead' || mode === 'thrash') hp = 0.5; else if (mode === 'graze') hp = 1;
  A.headPitch = lerp(A.headPitch, hp, 1 - Math.exp(-dt * 4));
  const hoof = !!S.hoof;
  const low = hoof ? -1.15 : -0.75;   // nekhoek met kop bij de grond
  const nod = (mode === 'eat' ? Math.sin(A.t * 6) * 0.06 : 0) + moving * Math.sin(P * TAU * 2) * 0.03 * (1 - rf);
  const nr = lerp(A.neckRest - rf * (hoof ? 0.35 : 0.2), low, A.headPitch) + nod + thr * (0.3 + 0.3 * Math.sin(A.t * 8));
  A.neck.rotation.z = nr;
  A.head.rotation.z = -nr * (hoof ? 0.55 : 0.8) - A.headPitch * (hoof ? 0.15 : 0.25);
  A.headYaw = lerp(A.headYaw, clamp(st.lookYaw || 0, -1.1, 1.1), 1 - Math.exp(-dt * 5));
  A.neck.rotation.y = A.headYaw * 0.55; A.head.rotation.y = A.headYaw * 0.45;
  // staart en oren
  const tw = Math.sin(A.t * 1.3) * 0.25 + Math.sin(A.t * 3.7) * 0.08;
  A.tail.rotation.y = tw * (1 - sideK); A.tail.rotation.z = rf * 0.9 + A.crouch * 0.35 - lieK * 0.3 + (mode === 'alert' ? 0.4 : 0);
  const ef = Math.max(0, Math.sin(A.t * 0.9 + 2) - 0.93) * 6;
  A.earL.rotation.y = ef; A.earR.rotation.y = -ef * 0.7;
  if (A.pounce > 0) A.pounce -= dt;
}

// ---------- wonden en het opengereten karkas ----------
// Een gevangen prooi krijgt klauwhalen op de flank en een keelwond. Bij het eten gaat de buik open,
// daarna komen de ribben bloot en blijft er een geraamte met resten over. stage: 0 vers, 1 open, 2 ribben, 3 geraamte.
const RED = [0.42, 0.03, 0.02], DRED = [0.2, 0.012, 0.01], BONE = [0.86, 0.8, 0.68], GUT = [0.66, 0.36, 0.34];
export function addGore(A) {
  if (A.gore || A.cat || !A.body) return A.gore || null;
  const S = A.S, m = matFor('gore', { roughness: 0.32 }), zs = -1;   // de zijde die boven ligt als het dier op zijn zij valt
  const hipX = -S.L / 2, shX = S.L / 2, topH = S.hp + 0.03, topS = S.sh + 0.06, hipC = topH - S.hipH, shC = topS - S.chestH, midC = lerp(topH, topS, 0.5) - 0.02 - S.bellyH;
  const mk = (parent, geos) => { const me = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g)), m); me.castShadow = true; me.visible = false; parent.add(me); return me; };
  const g = A.gore = { stage: -1 };
  // klauwhalen op de bil en de flank
  const cl = []; for (let i = 0; i < 4; i++) { const b = blob(0, 0, 0, 0.016, S.hipH * 0.42, 0.012, i % 2 ? RED : DRED, 6); b.rotateZ(0.5); b.translate(hipX + 0.02 + i * 0.055, hipC + S.hipH * 0.25, zs * S.hipW * (0.93 - 0.02 * Math.abs(i - 1.5))); cl.push(b); }
  for (let i = 0; i < 3; i++) { const b = blob(0, 0, 0, 0.014, S.bellyH * 0.35, 0.01, RED, 6); b.rotateZ(0.9); b.translate(-0.12 + i * 0.05, midC + S.bellyH * 0.35, zs * S.bellyW * 0.95); cl.push(b); }
  g.claw = mk(A.body, cl);
  // keelwond
  const nr = S.neckR1, nl = S.neckLen;
  g.throat = mk(A.neck, [blob(nl * 0.62, -nr * 0.7, zs * nr * 0.35, nr * 0.75, nr * 0.5, nr * 0.7, RED, 8), blob(nl * 0.7, -nr * 0.85, zs * nr * 0.1, nr * 0.45, nr * 0.35, nr * 0.5, DRED, 8), blob(nl * 0.45, -nr * 0.6, zs * nr * 0.6, nr * 0.5, nr * 0.3, nr * 0.4, RED, 8)]);
  // open buik met ingewanden
  const bw = S.bellyW, bh = S.bellyH, L = S.L;
  const op = [blob(-L * 0.06, midC - bh * 0.2, zs * bw * 0.42, L * 0.33, bh * 0.8, bw * 0.64, RED, 12), blob(-L * 0.04, midC - bh * 0.3, zs * bw * 0.62, L * 0.22, bh * 0.52, bw * 0.47, DRED, 10), blob(L * 0.1, midC + bh * 0.1, zs * bw * 0.6, L * 0.1, bh * 0.3, bw * 0.47, mix3(RED, BONE, 0.25), 8)];
  for (let i = 0; i < 4; i++) op.push(tube([[-L * 0.2 + i * 0.09, midC - bh * 0.7, zs * bw * 0.5], [-L * 0.14 + i * 0.1, midC - bh * 1.15, zs * bw * (0.2 + 0.2 * (i % 2))], [-L * 0.02 + i * 0.07, midC - bh * 1.3, zs * bw * 0.45], [L * 0.05 + i * 0.05, midC - bh * 0.95, zs * bw * 0.7]], 0.03 + bw * 0.07, i % 2 ? GUT : mix3(GUT, RED, 0.5), 10));
  g.open = mk(A.body, op);
  // ribben, ruggengraat en resten
  const rb = []; const n = 7;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), x = lerp(-L * 0.08, shX - 0.06, t), cy = lerp(midC, shC, t), w = lerp(S.bellyW, S.chestW, t) * 0.96, h = lerp(S.bellyH, S.chestH, t) * 0.98;
    const tg = new THREE.TorusGeometry(1, 0.05, 5, 12, Math.PI * 1.15); tg.rotateZ(-Math.PI * 0.62); tg.rotateY(Math.PI / 2); tg.scale(1, h, w); tg.translate(x, cy, 0);
    const k = tg.attributes.position.count, c = new Float32Array(k * 3), col = mix3(BONE, RED, 0.25 + 0.2 * (i % 2)); for (let j = 0; j < k; j++) { c[j * 3] = lin(col[0]); c[j * 3 + 1] = lin(col[1]); c[j * 3 + 2] = lin(col[2]); } tg.setAttribute('color', new THREE.BufferAttribute(c, 3)); rb.push(tg);
  }
  rb.push(tube([[hipX, hipC + S.hipH * 0.75, 0], [0, midC + S.bellyH * 0.85, 0], [shX, shC + S.chestH * 0.8, 0]], 0.035 + S.chestW * 0.06, mix3(BONE, RED, 0.3), 8));
  g.ribs = mk(A.body, rb);
  g.rest = mk(A.body, [blob(L * 0.12, lerp(midC, shC, 0.6), 0, L * 0.26, S.chestH * 0.5, S.chestW * 0.5, DRED, 10), blob(hipX + 0.08, hipC, 0, S.hipW * 0.8, S.hipH * 0.7, S.hipW * 0.6, mix3(RED, DRED, 0.5), 10), blob(-L * 0.1, midC - bh * 0.6, zs * bw * 0.3, L * 0.2, bh * 0.3, bw * 0.4, RED, 8)]);
  g.torso = A.body.children.find(o => o.isMesh);
  return g;
}
export function setGore(A, o) {
  const g = addGore(A); if (!g) return;
  g.claw.visible = !!o.claw; g.throat.visible = !!o.throat;
  const st = o.stage || 0; if (st === g.stage) return; g.stage = st;
  g.open.visible = st >= 1 && st < 3; g.ribs.visible = st >= 2; g.rest.visible = st >= 3; if (g.torso) g.torso.visible = st < 3;
  if (st >= 2) { g.claw.visible = false; }
}
