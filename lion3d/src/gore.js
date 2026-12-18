// ===== bloed en wonden: spatten, plassen, sporen, het opengereten karkas en bloed aan de bek =====
import * as THREE from 'three';
import * as W from './world.js';
import { G } from './game.js';
import { P } from './pride.js';
import { setGore } from './animals.js';
import { clamp, lerp } from './util.js';

export const GO = { on: true, flat: null };
const ND = 170, NP = 110;
let decals = [], di = 0, parts = [], pi = 0, tex = [], ptex = null, scene = null;
const rnd = Math.random;

function splatTex(seed) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  let s = seed * 9301 + 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const blot = (x, y, rad, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.65, `rgba(255,255,255,${a * 0.85})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); };
  blot(64, 64, 34, 1);
  for (let i = 0; i < 16; i++) { const a = r() * 6.3, d = 18 + r() * 26; blot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 7 + r() * 14, 0.95); }
  for (let i = 0; i < 22; i++) { const a = r() * 6.3, d = 40 + r() * 22; blot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 1.5 + r() * 4, 0.9); }
  const t = new THREE.CanvasTexture(c); return t;
}
export function initGore(sc) {
  scene = sc;
  for (let i = 0; i < 3; i++) tex.push(splatTex(i + 1));
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  for (let i = 0; i < ND; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0x420504, alphaMap: tex[i % 3], transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.visible = false; m.renderOrder = 2; scene.add(m); decals.push({ m, life: 0, max: 1, size: 1, grow: 0, to: 1, a: 0.9 });
  }
  { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); ptex = new THREE.CanvasTexture(c); }
  for (let i = 0; i < NP; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, color: 0x8a0a07, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); parts.push({ s, life: 0, vx: 0, vy: 0, vz: 0, size: 0.1 }); }
}
const _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// bloedvlek op de grond; grow > 0 laat de plas langzaam groter worden tot 'to'
export function decal(x, z, size, o = {}) {
  if (W.heightAt(x, z) < -0.05) return null;   // niet op het water
  const d = decals[di = (di + 1) % ND], m = d.m, y = W.groundY(x, z), e = 0.5;
  _n.set(W.groundY(x - e, z) - W.groundY(x + e, z), 2 * e, W.groundY(x, z - e) - W.groundY(x, z + e)).normalize();
  _q.setFromUnitVectors(_up, _n); _q2.setFromAxisAngle(_up, o.rot ?? rnd() * 6.3); m.quaternion.copy(_q).multiply(_q2);
  m.position.set(x, y + 0.035, z); d.size = size; d.to = o.to || size; d.grow = o.grow || 0; d.sx = o.sx || 1; d.a = o.a ?? 0.92;
  d.life = d.max = o.life || 260; m.scale.set(size * d.sx, 1, size); m.material.opacity = d.a; m.visible = true; return d;
}
export function spurt(x, y, z, n, pow = 1, dx = 0, dz = 0) {
  for (let i = 0; i < n; i++) {
    const p = parts[pi = (pi + 1) % NP], a = rnd() * 6.3, v = (0.6 + rnd() * 1.8) * pow;
    p.s.position.set(x + (rnd() - 0.5) * 0.15, y + (rnd() - 0.5) * 0.1, z + (rnd() - 0.5) * 0.15);
    p.vx = Math.cos(a) * v + dx * 2.2 * pow; p.vz = Math.sin(a) * v + dz * 2.2 * pow; p.vy = (1.2 + rnd() * 2.4) * pow; p.life = 1.4; p.size = 0.05 + rnd() * 0.09; p.s.visible = true; p.s.material.opacity = 0.95; p.s.scale.setScalar(p.size);
  }
}
// plekken op het lijf van de prooi in wereldruimte
function bodyPt(q, along, side, up) { const c = Math.cos(q.h), s = Math.sin(q.h); return { x: q.x + c * along - s * side, y: W.groundY(q.x, q.z) + up, z: q.z + s * along + c * side }; }
const scOf = (q) => (q.weak ? 0.86 : 1);
function throatPt(q, down) { const S = q.S, k = scOf(q); return down ? bodyPt(q, (S.L * 0.5 + S.chestW + S.neckLen * 0.6) * k, 0.05, 0.22) : bodyPt(q, (S.L * 0.5 + S.chestW) * k, 0, S.sh * 0.8 * k); }
function bellyPt(q) { const S = q.S, k = scOf(q); return bodyPt(q, -S.L * 0.05 * k, -0.25 * k, 0.32 * k); }

export function goreEvent(e) {
  const q = e.q; if (!q || !q.S) return;
  if (e.type === 'grab' || e.type === 'claw') { const S = q.S, pt = bodyPt(q, -S.L * 0.45, 0, S.hp * 0.8); spurt(pt.x, pt.y, pt.z, e.type === 'grab' ? 16 : 9, 1.2, -Math.cos(q.h), -Math.sin(q.h)); setGore(q.A, { claw: true, throat: false, stage: 0 }); }
  else if (e.type === 'fall') { const pt = bodyPt(q, 0, 0, 0.4); spurt(pt.x, pt.y, pt.z, 8, 0.9); decal(pt.x, pt.z, 0.7 + rnd() * 0.4); }
  else if (e.type === 'thrash') { const pt = throatPt(q, true); spurt(pt.x, pt.y, pt.z, 5 + (e.k * 7 | 0), 0.7 + 0.6 * e.k); }
}

let acc = 0, eatT = 0;
export function updateGore(dt, focus) {
  if (!scene) return;
  const p = G.player;
  // spatten
  for (const o of parts) if (o.life > 0) {
    o.life -= dt; o.vy -= 9.8 * dt; const s = o.s.position; s.x += o.vx * dt; s.y += o.vy * dt; s.z += o.vz * dt;
    const gy = W.groundY(s.x, s.z);
    if (s.y <= gy + 0.03 || o.life <= 0) { o.life = 0; o.s.visible = false; if (rnd() < 0.55) decal(s.x, s.z, 0.12 + rnd() * 0.3, { life: 200 }); }
  }
  // vlekken: groeien en vervagen
  for (const d of decals) if (d.life > 0) {
    d.life -= dt; if (d.grow > 0 && d.size < d.to) { d.size = Math.min(d.to, d.size + d.grow * dt); d.m.scale.set(d.size * d.sx, 1, d.size); }
    d.m.material.opacity = d.a * clamp(d.life / 30, 0, 1); if (d.life <= 0) d.m.visible = false;
  }
  acc += dt; const tick = acc > 0.1; if (tick) acc = 0;
  // de worsteling
  const g = G.grip;
  if (g && tick) {
    const q = g.q, S = q.S;
    setGore(q.A, { claw: true, throat: g.ph !== 'drag', stage: 0 });
    if (g.ph === 'drag') { const pt = bodyPt(q, -S.L * 0.4, 0, S.hp * 0.75); spurt(pt.x, pt.y, pt.z, 2, 0.8, -Math.cos(q.h), -Math.sin(q.h)); if (rnd() < 0.5) decal(q.x + (rnd() - 0.5), q.z + (rnd() - 0.5), 0.25 + rnd() * 0.35); }
    else {
      const pt = throatPt(q, true);
      if (g.holding && rnd() < 0.6) spurt(pt.x, pt.y, pt.z, 1, 0.5);
      if (!q.pool) q.pool = decal(pt.x, pt.z, 0.3, { to: 0.9 + S.L * 0.9, grow: 0.14, life: 400, a: 0.95 });
      if (g.holding) p.A.bloody = Math.min(1, (p.A.bloody || 0) + 0.02);
    }
  }
  // karkassen: wonden, plas, stadium van het eten
  for (const c of G.carcasses) {
    if (!c.S || !c.A || c.A.cat) continue;
    if (!c._g) { c._g = 1; const pt = throatPt(c, true); if (!c.pool) c.pool = decal(pt.x, pt.z, 0.35, { to: 0.9 + c.S.L * 0.9, grow: 0.1, life: 400, a: 0.95 }); c.blood = 0.25; }
    if (tick) {
      const m0 = c.meat0 || (c.S.meat || 80), e = c.eaten ? 1 - Math.max(0, c.meat) / m0 : 0, st = !c.eaten ? 0 : c.meat <= 0 || e > 0.8 ? 3 : e > 0.42 ? 2 : 1;
      setGore(c.A, { claw: !!c.claw, throat: true, stage: st });
      c.blood = Math.min(1, Math.max(c.blood || 0, 0.25 + e * 0.9));
      if (st >= 1 && !c.pool2) { const b = bellyPt(c); c.pool2 = decal(b.x, b.z, 0.5, { to: 1.3 + c.S.L * 0.8, grow: 0.08, life: 420, a: 0.95 }); }
    }
  }
  // eten: scheuren en spatten, bloed aan de bek
  if (p.act === 'eat' && p.carc) { eatT -= dt; if (eatT <= 0) { eatT = 0.35 + rnd() * 0.5; const s = Math.cos(p.h), z = Math.sin(p.h); spurt(p.x + s * 1.0, W.groundY(p.x, p.z) + 0.35, p.z + z * 1.0, 3, 0.55); } p.A.bloody = Math.min(1, (p.A.bloody || 0) + dt * 0.35); }
  else if (p.A.bloody > 0) p.A.bloody = Math.max(0, p.A.bloody - dt * (p.inWater || p.act === 'drink' ? 0.12 : 0.004));
  for (const l of P.lions) if (l.A && l.A.cat) { if (l.mode === 'eat') l.A.bloody = Math.min(1, (l.A.bloody || 0) + dt * 0.3); else if (l.A.bloody > 0) l.A.bloody = Math.max(0, l.A.bloody - dt * 0.005); }
  // sleepspoor
  if (p.drag) { const c = p.drag, d = Math.hypot(c.x - (c._lx ?? c.x), c.z - (c._lz ?? c.z)); if (c._lx === undefined || d > 0.7) { if (c._lx !== undefined) decal(c.x, c.z, 0.45 + rnd() * 0.3, { sx: 1.9, rot: -p.h, a: 0.8, life: 220 }); c._lx = c.x; c._lz = c.z; } }
  // bloedspoor van gewonde prooi
  if (tick) for (const q of G.prey) if (q.wound > 0.15 && q.state === 'flee' && q.vis) { const d = Math.hypot(q.x - (q._bx ?? 1e9), q.z - (q._bz ?? 1e9)); if (d > 1.6) { q._bx = q.x; q._bz = q.z; decal(q.x + (rnd() - 0.5) * 0.5, q.z + (rnd() - 0.5) * 0.5, 0.14 + rnd() * 0.3 * q.wound, { life: 240 }); setGore(q.A, { claw: true, throat: !!q.throatW, stage: 0 }); } }
  // platgetrapt, bebloed gras rond de worsteling en de karkassen het dichtst bij de camera
  if (GO.flat && tick) {
    const sp = []; if (g) sp.push({ x: g.q.x, z: g.q.z, r: 3.4 + g.q.S.L, b: g.ph === 'drag' ? 0.15 : 0.35 + 0.5 * (1 - g.life), d: 0 });
    for (const c of G.carcasses) if (c.S) sp.push({ x: c.x, z: c.z, r: 2.7 + c.S.L * 1.2, b: c.blood || 0.3, d: Math.hypot(c.x - focus.x, c.z - focus.z) });
    sp.sort((a, b) => a.d - b.d);
    for (let i = 0; i < 4; i++) { const s = sp[i], v = GO.flat[i]; if (s && s.d < 140) v.set(s.x, s.z, s.r, s.b); else v.set(0, 0, 0, 0); }
  }
}
