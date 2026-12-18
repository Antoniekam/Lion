// ===== het dorp: hutten, veekraal, vee, herders en speerdragers =====
import { makePerson, animPerson } from './people.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeAnimal, SPECIES } from './animals.js';
import * as W from './world.js';
import { G, steer, emit, goal, passable, place } from './game.js';
import { P } from './pride.js';
import { RL } from './realm.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';

const R = rng(2468);
export const V = { x: 0, z: 0, kraal: null, pasture: null, men: [], herd: null, anger: 0, hunt: null, huntDelay: 0, spears: [], seen: false, day: 1, deathT: 0, warnT: 0 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lin = (c) => new THREE.Color(Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2));
function colored(g, c) { const n = g.attributes.position.count, cl = new Float32Array(n * 3), k = lin(c); for (let i = 0; i < n; i++) { const s = 0.88 + 0.24 * R(); cl[i * 3] = k.r * s; cl[i * 3 + 1] = k.g * s; cl[i * 3 + 2] = k.b * s; } g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }

function makeHuman(seed) {
  const P = makePerson(seed); if (P) return P;   // echt model; lukt laden niet, dan de eenvoudige pop hieronder
  const r = rng(seed), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: lin([0.3, 0.19, 0.13]), roughness: 0.8 }), cloth = new THREE.MeshStandardMaterial({ color: lin(r() < 0.7 ? [0.72, 0.1, 0.07] : [0.2, 0.25, 0.6]), roughness: 0.9 }), wood = new THREE.MeshStandardMaterial({ color: lin([0.35, 0.25, 0.15]), roughness: 0.9 });
  const add = (par, g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
  const limb = (len, rad) => { const g = new THREE.CylinderGeometry(rad, rad * 0.8, len, 6); g.translate(0, -len / 2, 0); return g; };
  add(body, new THREE.CylinderGeometry(0.17, 0.2, 0.62, 8), skin, 0, 1.22, 0);
  add(body, new THREE.CylinderGeometry(0.2, 0.3, 0.8, 8), cloth, 0, 0.98, 0);
  add(body, new THREE.SphereGeometry(0.125, 10, 8), skin, 0.01, 1.68, 0);
  const legL = add(body, limb(0.86, 0.065), skin, 0, 0.86, 0.09), legR = add(body, limb(0.86, 0.065), skin, 0, 0.86, -0.09);
  const armL = add(body, limb(0.66, 0.045), skin, 0, 1.46, 0.23), armR = add(body, limb(0.66, 0.045), skin, 0, 1.46, -0.23);
  const sg = new THREE.CylinderGeometry(0.014, 0.014, 2.1, 5); sg.rotateZ(Math.PI / 2); const spear = add(armR, sg, wood, 0.25, -0.62, 0);
  const tg = new THREE.ConeGeometry(0.035, 0.26, 5); tg.rotateZ(-Math.PI / 2); add(spear, tg, new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.4, metalness: 0.6 }), 1.16, 0, 0);
  return { root, legL, legR, armL, armR, spear, ph: r() * 6, aim: 0 };
}
function animHuman(m, dt) {
  if (m.A.person) return animPerson(m, dt);
  const A = m.A, sw = Math.min(1, m.speed / 3); A.ph += dt * (2 + m.speed * 1.5);
  const s = Math.sin(A.ph) * 0.6 * sw; A.legL.rotation.z = s; A.legR.rotation.z = -s; A.armL.rotation.z = -s * 0.7;
  A.aim = lerp(A.aim, m.wind > 0 ? 1 : 0, Math.min(1, dt * 8)); A.armR.rotation.z = lerp(s * 0.5, 2.6, A.aim); A.spear.visible = m.cd < 1.4;
}

export function initVillage(scene) {
  // plek: vlak land, ver van jouw hol, de rivalen en de startplek, met weinig bomen
  let best = null, bs = -1e9;
  for (let k = 0; k < 500; k++) {
    const x = (R() - 0.5) * (W.SIZE - 360), z = (R() - 0.5) * (W.SIZE - 360); let ok = true, hmin = 1e9, hmax = -1e9;
    for (let a = 0; a < 6.3 && ok; a += 0.5) for (const rr of [12, 30, 45]) { const h = W.heightAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); if (h < 1 || W.rockAt(x + Math.cos(a) * rr, z + Math.sin(a) * rr) > 0.05) ok = false; }
    if (!ok || hmax - hmin > 2.2) continue;
    const dd = Math.min(dist({ x, z }, P.den), dist({ x, z }, RL.rival.den), dist({ x, z }, W.spawn)); if (dd < 300) continue;
    const trees = W.trees.filter(t => Math.hypot(t.x - x, t.z - z) < 45).length, s = -Math.abs(dd - 400) * 0.02 - trees * 2 - (hmax - hmin) * 3;
    if (s > bs) { bs = s; best = { x, z }; }
  }
  if (!best) best = { x: -W.spawn.x, z: -W.spawn.z };
  V.x = best.x; V.z = best.z;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), parts = [];
  const put = (g, x, z, y = 0) => { g.translate(x, W.groundY(x, z) + y, z); parts.push(g); };
  // hutten in een kring
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.3, x = V.x + Math.cos(a) * 17, z = V.z + Math.sin(a) * 17, rr = 2.4 + R() * 0.7;
    put(colored(new THREE.CylinderGeometry(rr, rr * 1.04, 2.1, 14), [0.52, 0.36, 0.23]), x, z, 1.0);
    put(colored(new THREE.ConeGeometry(rr * 1.4, 2.5, 14), [0.6, 0.5, 0.28]), x, z, 3.2);
    const dg = colored(new THREE.BoxGeometry(0.25, 1.5, 0.9), [0.08, 0.06, 0.05]); dg.rotateY(-a + Math.PI); put(dg, x - Math.cos(a) * rr, z - Math.sin(a) * rr, 0.75);
    W.addSolid({ x, z, r: rr + 0.3 });
  }
  // vuurplaats en veekraal van doorntakken
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; put(colored(new THREE.IcosahedronGeometry(0.28, 0), [0.3, 0.29, 0.28]), V.x + Math.cos(a) * 1.1, V.z + Math.sin(a) * 1.1, 0.1); }
  V.kraal = { x: V.x + 34, z: V.z + 6, r: 12 };
  if (W.heightAt(V.kraal.x, V.kraal.z) < 1) V.kraal = { x: V.x - 34, z: V.z - 6, r: 12 };
  for (let i = 0; i < 110; i++) {
    const a = i / 110 * TAU; if (Math.abs(angDiff(a, Math.atan2(V.z - V.kraal.z, V.x - V.kraal.x))) < 0.22) continue;   // opening naar het dorp
    const g = new THREE.ConeGeometry(0.45 + R() * 0.35, 1.0 + R() * 0.7, 5); g.rotateX((R() - 0.5) * 0.9); g.rotateZ((R() - 0.5) * 0.9);
    put(colored(g, [0.36, 0.3, 0.22]), V.kraal.x + Math.cos(a) * (V.kraal.r + (R() - 0.5) * 0.8), V.kraal.z + Math.sin(a) * (V.kraal.r + (R() - 0.5) * 0.8), 0.5);
  }
  const mesh = new THREE.Mesh(mergeGeometries(parts), mat); mesh.geometry.computeVertexNormals(); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  // weide voor overdag
  for (let k = 0; k < 40; k++) { const a = R() * TAU, x = V.x + Math.cos(a) * 95, z = V.z + Math.sin(a) * 95; if (W.heightAt(x, z) > 1.1 && W.rockAt(x, z) < 0.05 && Math.abs(x) < W.HALF - 140 && Math.abs(z) < W.HALF - 140) { V.pasture = { x, z }; break; } }
  if (!V.pasture) V.pasture = { x: V.x, z: V.z + 60 };
  // vee
  const herd = V.herd = { kind: 'koe', x: V.kraal.x, z: V.kraal.z, tx: V.kraal.x, tz: V.kraal.z, timer: 1e9, members: [], flee: 0, max: 7, dom: true };
  for (let j = 0; j < 7; j++) {
    const A = makeAnimal('koe', 900 + j); scene.add(A.root); const a = R() * TAU, d = Math.sqrt(R()) * 8;
    const q = { kind: 'koe', S: SPECIES.koe, A, herd, x: herd.x + Math.cos(a) * d, z: herd.z + Math.sin(a) * d, h: R() * TAU, speed: 0, state: 'graze', timer: R() * 8, tx: 0, tz: 0, alert: 0, look: 0, delay: 0, ox: Math.cos(a) * d, oz: Math.sin(a) * d, meat: 0, vis: true, zig: R() * 10 };
    herd.members.push(q); G.prey.push(q);
  }
  G.herds.push(herd);
  // mensen
  for (let i = 0; i < 3; i++) { const A = makeHuman(40 + i); scene.add(A.root); V.men.push({ A, x: V.x + 4 + i * 3, z: V.z + 3, y: 0, h: 0, speed: 0, st: i === 0 ? 'herd' : 'idle', job: i === 0 ? 'herd' : 'idle', timer: R() * 5, tx: V.x, tz: V.z, cd: 0, wind: 0, i, state: 'come', vis: true, S: { chestW: 0.2 } }); }
  for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.016, 0.016, 2.1, 5); g.rotateZ(Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5a4226 })); m.visible = false; scene.add(m); V.spears.push({ m, t: 0, T: 1, on: false }); }
}
export const vilTargets = () => V.men.filter(m => m.st === 'hunt' || (m.st === 'herd' && dist(m, G.player) < 12));
export function vilLeapHit(p, fx, fz) {
  for (const m of V.men) if (m.st !== 'flee' && Math.hypot(m.x - fx, m.z - fz) < 1.5) { m.st = 'flee'; m.wind = 0; G.shake = 0.35; p.lock = 0.3; V.anger = Math.min(100, V.anger + 30); emit('manhit', 'De speerdrager vlucht naar het dorp'); return true; }
  return false;
}
export function vilKill(e) { if (!SPECIES[e.kind] || !SPECIES[e.kind].dom) return; V.anger = Math.min(100, V.anger + (e.kind === 'koe' ? 40 : 28)); emit('info', 'Het dorp is woedend om het gedode vee'); if (!V.hunt && V.huntDelay <= 0) V.huntDelay = 18; goal('cow'); }
function throwSpear(m, p) {
  const s = V.spears.find(o => !o.on); if (!s) return; const d = dist(m, p), lead = 0.55;
  s.on = true; s.t = 0; s.T = clamp(d / 24, 0.35, 0.8); s.x0 = m.x; s.z0 = m.z; s.y0 = m.y + 1.7; s.x1 = p.x + p.vx * s.T * lead; s.z1 = p.z + p.vz * s.T * lead; s.y1 = W.groundY(s.x1, s.z1) + 0.3; s.m.visible = true; s.hit = false; emit('leap');
}

export function updateVillage(dt, inp, tscale) {
  const p = G.player, dv = dist(p, V), herd = V.herd, day = !G.night && G.time > 6.5 && G.time < 18;
  V.warnT -= dt;
  if (V.deathT > 0) { V.deathT -= dt; if (V.deathT <= 0) G.deathBy = null; }
  if (!V.seen && dv < 70 && G.started) { V.seen = true; emit('village', 'Mensen: hun vee is makkelijke prooi, maar ze nemen wraak'); goal('see'); }
  if (dv < 70) goal('see');
  // vee: overdag naar de weide, 's nachts in de kraal
  const tg = day ? V.pasture : V.kraal; herd.tx = tg.x; herd.tz = tg.z; herd.timer = 1e9;
  if (G.day !== V.day) { V.day = G.day; V.anger = Math.max(0, V.anger - 8); }
  // wraakjacht
  if (V.huntDelay > 0 && !V.hunt) { V.huntDelay -= dt; if (V.huntDelay <= 0 && V.anger >= 35 && !G.dead) { V.hunt = { t: 150, far: 0 }; const n = Math.max(1, (V.anger >= 75 ? 3 : 2) - (G.flags.awe ? 1 : 0) - (G.flags.vilWealth < 25 ? 1 : 0)); V.men.forEach((m, i) => { if (i >= 3 - n && m.st !== 'flee') m.st = 'hunt'; }); emit('hunt', 'Speerdragers uit het dorp komen op je af'); } }
  if (V.hunt) {
    const H = V.hunt, hunters = V.men.filter(m => m.st === 'hunt'); H.t -= dt; const nd = Math.min(...hunters.map(m => dist(m, p)), 1e9); H.far = nd > 110 && H.t < 105 ? H.far + dt : 0;
    if (H.t <= 0 || H.far > 10 || !hunters.length || G.dead) { V.hunt = null; for (const m of hunters) m.st = 'return'; if (!G.dead) { V.anger = Math.max(0, V.anger - 45); emit('escaped', 'De speerdragers geven de jacht op'); goal('survive'); } }
  }
  for (const m of V.men) {
    const dp = dist(m, p); m.cd -= dt; let mode = 'idle';
    const threat = !G.dead && (m.st === 'hunt' || (m.st === 'herd' && dp < 26) || (m.st === 'idle' && dp < 16));
    if (m.st === 'flee' || m.st === 'return') { const d = dist(m, V); if (d > 6) { steer(m, Math.atan2(V.z - m.z, V.x - m.x), m.st === 'flee' ? 6.5 : 3, dt, 5); } else { m.st = m.job; m.timer = m.st === 'flee' ? 20 : 2; } }
    else if (m.wind > 0) {
      m.speed = 0; m.h += angDiff(m.h, Math.atan2(p.z - m.z, p.x - m.x)) * Math.min(1, dt * 10); m.wind -= dt; G.marks.push({ x: m.x, y: m.y + 2.3, z: m.z, text: '!', hot: true });
      if (m.wind <= 0) { throwSpear(m, p); m.cd = 2.6; }
    } else if (threat) {
      if (m.st !== 'hunt' && dp < 26 && m.cd <= 0 && !m.warned && V.warnT <= 0) { m.warned = true; V.warnT = 40; emit('info', m.st === 'herd' ? 'De herder heeft je gezien' : 'De dorpelingen hebben je gezien'); if (m.st === 'herd') for (const q of herd.members) { q.alert = 1; } }
      if (m.st !== 'hunt' && G.flags.vilFear > 60 && dp < 22) { m.st = 'flee'; if (V.warnT <= 0) { V.warnT = 30; emit('info', 'De dorpelingen vluchten voor je: ze zijn bang geworden'); } }
      else if (dp < 15 && m.cd <= 0) m.wind = 0.85;
      else if (m.st === 'hunt' && dp > 11) steer(m, Math.atan2(p.z - m.z, p.x - m.x), V.hunt && V.hunt.t > 125 ? 5.4 : 4.1, dt, 5);
      else { m.speed = lerp(m.speed, 0, Math.min(1, dt * 6)); m.h += angDiff(m.h, Math.atan2(p.z - m.z, p.x - m.x)) * Math.min(1, dt * 5); }
    } else if (m.st === 'herd') {
      m.warned = false; const tx = herd.x + 9, tz = herd.z + 5, d = Math.hypot(tx - m.x, tz - m.z);
      if (d > 3) steer(m, Math.atan2(tz - m.z, tx - m.x), Math.min(3.2, d * 0.5 + 0.6), dt, 4); else m.speed = lerp(m.speed, 0, Math.min(1, dt * 5));
    } else {
      m.warned = false; m.timer -= dt;
      if (m.timer <= 0) { const a = R() * TAU, r = 4 + R() * 9; m.tx = V.x + Math.cos(a) * r; m.tz = V.z + Math.sin(a) * r; m.timer = 6 + R() * 14; }
      const d = Math.hypot(m.tx - m.x, m.tz - m.z); if (d > 1 && !G.night) steer(m, Math.atan2(m.tz - m.z, m.tx - m.x), 1.3, dt, 4); else m.speed = lerp(m.speed, 0, Math.min(1, dt * 5));
    }
    const vis = dp < 190 && !(G.night && m.st === 'idle' && !V.hunt); if (m.A.root.visible !== vis) m.A.root.visible = vis; m.vis = vis;
    if (vis) { place(m); m.A.root.rotation.z = 0; animHuman(m, dt); }
    if (m.st === 'hunt') { G.marks.push({ x: m.x, y: m.y + 2.3, z: m.z, text: m.wind > 0 ? '' : 'Speerdrager', hot: true }); }
  }
  if (V.hunt) { const m = V.men.filter(o => o.st === 'hunt').sort((a, b) => dist(a, p) - dist(b, p))[0]; if (m && dist(m, p) > 22) G.pointers.unshift({ x: m.x, z: m.z, label: 'Speerdragers' }); if (G.pointers.length > 3) G.pointers.length = 3; }
  // speren in de lucht
  for (const s of V.spears) {
    if (!s.on) continue; s.t += dt; const u = Math.min(1, s.t / s.T), x = lerp(s.x0, s.x1, u), z = lerp(s.z0, s.z1, u), y = lerp(s.y0, s.y1, u) + Math.sin(u * Math.PI) * 1.6;
    s.m.position.set(x, y, z); s.m.rotation.set(0, -Math.atan2(s.z1 - s.z0, s.x1 - s.x0), u < 1 ? lerp(0.35, -0.5, u) : -0.9);
    if (u >= 1 && !s.hit) { s.hit = true; if (Math.hypot(p.x - s.x1, p.z - s.z1) < 1.25 && !G.dead) { G.deathBy = 'Je leeuw is gedood door een speer uit het dorp'; V.deathT = 3; p.health -= 24; G.shake = 0.5; emit('hurt', 'Een speer raakt je'); emit('speared', 'Geraakt door een speer'); } }
    if (s.t > s.T + 6) { s.on = false; s.m.visible = false; }
  }
}
export function saveVillage() { return { anger: V.anger, seen: V.seen }; }
export function loadVillage(s) { if (!s) return; V.anger = s.anger || 0; V.seen = !!s.seen; V.day = G.day; }
