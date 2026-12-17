// ===== extra leven: jakhalzen bij karkassen, opvliegende watervogels, bosbrand in de droge tijd, onweer in de regentijd =====
import * as THREE from 'three';
import { makeAnimal } from './animals.js';
import * as W from './world.js';
import { G, steer, emit } from './game.js';
import { P, go, show } from './pride.js';
import { SE } from './season.js';
import { ach, logAdd } from './hero.js';
import { rng, clamp, lerp, TAU } from './util.js';

const R = rng(1357);
export const X = { jack: [], flocks: [], fire: null, fireDay: 0, fresh: null, thunderT: 12, scene: null, flames: null, scorch: [], jackDay: 0 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function birdGeo(col, leg) {
  const m = new THREE.MeshLambertMaterial({ color: col }), d = new THREE.MeshLambertMaterial({ color: 0x3a2a2a }), g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), m); body.scale.set(1.5, 0.85, 0.8); body.position.y = leg + 0.12; g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, leg * 0.9, 5), m); neck.position.set(0.24, leg + 0.2 + leg * 0.4, 0); neck.rotation.z = -0.25; g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), m); head.position.set(0.37, leg + 0.24 + leg * 0.82, 0); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 4), d); beak.rotation.z = -1.9; beak.position.set(0.45, leg + 0.2 + leg * 0.8, 0); g.add(beak);
  for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, leg, 4), d); l.position.set(0, leg / 2, s * 0.05); g.add(l); }
  const wl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.5), m), wr = wl.clone(); wl.position.set(0, leg + 0.2, 0.3); wr.position.set(0, leg + 0.2, -0.3); wl.visible = wr.visible = false; g.add(wl, wr); g.userData = { wl, wr, legs: g.children.slice(4, 6) };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return g;
}

export function initExtra(scene) {
  X.scene = scene;
  for (let i = 0; i < 3; i++) { const A = makeAnimal('jakhals', 900 + i); scene.add(A.root); A.root.visible = false; const a = R() * TAU; X.jack.push({ kind: 'jakhals', A, S: A.S, x: Math.cos(a) * 250, z: Math.sin(a) * 250, y: 0, h: R() * TAU, speed: 0, st: 'roam', mode: 'idle', look: 0, t: R() * 10, tx: 0, tz: 0, tgt: null }); }
  // vogels aan de drinkplaatsen: om en om flamingo's en zilverreigers
  W.holes.forEach((h, k) => {
    if (k % 2 && W.holes.length > 3) return; const pink = (k >> 1) % 2 === 0, n = pink ? 9 : 5, a0 = R() * TAU, fl = { h, birds: [], st: 'stand', t: 0, told: -100, pink };
    for (let i = 0; i < n; i++) { const a = a0 + (i - n / 2) * 0.16 + (R() - 0.5) * 0.1, r = h.r * (0.78 + R() * 0.2), m = birdGeo(pink ? 0xf2a0a8 : 0xf4f2ea, pink ? 0.75 : 0.5); m.scale.setScalar(pink ? 1.25 : 1); const b = { m, x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r, ph: R() * TAU, rot: R() * TAU, hy: 0 }; b.y0 = Math.max(W.groundY(b.x, b.z), -0.3); m.position.set(b.x, b.y0, b.z); m.rotation.y = b.rot; scene.add(m); fl.birds.push(b); }
    X.flocks.push(fl);
  });
  // vlammen van een bosbrand: één reeks kegels die we langs het vuurfront leggen
  const fm = new THREE.MeshBasicMaterial({ color: 0xff7a18, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }), fm2 = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), sm = new THREE.MeshBasicMaterial({ color: 0x4a4440, transparent: true, opacity: 0.1, depthWrite: false });
  X.flames = []; for (let i = 0; i < 96; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.4, 6), fm); const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2, 5), fm2); f2.position.y = -0.6; f.add(f2); const s = new THREE.Mesh(new THREE.SphereGeometry(1.7, 10, 8), sm); f.visible = s.visible = false; scene.add(f, s); X.flames.push({ f, s, o: R(), ph: R() * TAU }); }
  X.light = new THREE.PointLight(0xff7a20, 0, 160, 1.6); scene.add(X.light);
  X.scorchMat = new THREE.MeshBasicMaterial({ color: 0x1a1512, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

function updateJack(j, dt) {
  const p = G.player, dp = dist(j, p); j.t -= dt; j.look = 0;
  if (j.st === 'flee') { steer(j, Math.atan2(j.z - p.z, j.x - p.x), 13, dt, 5); j.mode = 'move'; if (j.t <= 0 || dp > 60) { j.st = 'roam'; j.t = 6; } }
  else if (j.st === 'eat') {
    const c = j.tgt; j.mode = 'eat'; j.speed = lerp(j.speed, 0, Math.min(1, dt * 6));
    if (!c || c.meat <= 0 || !G.carcasses.includes(c)) { j.st = 'roam'; j.t = 5; }
    else { c.meat -= 0.55 * dt; if (!c.wild && dp < 150 && X.jackDay !== G.day) { X.jackDay = G.day; emit('info', 'Jakhalzen pikken van je prooi: jaag ze weg of sleep de prooi naar het hol (X)'); } }
    if (dp < 13 || P.lions.some(l => dist(l, j) < 9)) { j.st = 'flee'; j.t = 7; }
  } else if (j.st === 'go') {
    const c = j.tgt; if (!c || c.meat <= 0 || !G.carcasses.includes(c)) { j.st = 'roam'; j.t = 3; return; }
    j.mode = 'move'; const d = go(j, c.x + 1.1, c.z + 0.6, 7, dt); if (dist(c, p) < 16) { j.st = 'roam'; j.t = 12; } else if (d < 1.8) j.st = 'eat';
  } else {
    if (j.t <= 0) {
      j.t = 8 + R() * 14; let best = null, bd = 260;
      for (const c of G.carcasses) if (c.meat > 6 && dist(c, p) > 22 && !P.lions.some(l => dist(l, c) < 14) && dist(c, P.den) > 30) { const d = dist(c, j); if (d < bd) { bd = d; best = c; } }
      if (best) { j.st = 'go'; j.tgt = best; } else { const a = R() * TAU, x = j.x + Math.cos(a) * 60, z = j.z + Math.sin(a) * 60; if (W.heightAt(x, z) > 0.5 && Math.abs(x) < W.HALF - 80 && Math.abs(z) < W.HALF - 80) { j.tx = x; j.tz = z; } }
    }
    if (Math.hypot(j.tx - j.x, j.tz - j.z) > 2 && (j.tx || j.tz)) { go(j, j.tx, j.tz, 3, dt); j.mode = 'move'; } else { j.speed = lerp(j.speed, 0, Math.min(1, dt * 5)); j.mode = 'idle'; }
    if (dp < 10) { j.st = 'flee'; j.t = 5; }
  }
  show(j, dt);
}

function updateFlock(fl, dt) {
  const p = G.player, d = dist(fl.h, p);
  if (d > 260) { if (fl.vis !== false) { fl.vis = false; for (const b of fl.birds) b.m.visible = false; } return; } if (fl.vis === false) { fl.vis = true; for (const b of fl.birds) b.m.visible = true; }
  if (fl.st === 'stand') {
    const near = Math.min(...fl.birds.map(b => Math.hypot(b.x - p.x, b.z - p.z)));
    for (const b of fl.birds) { b.m.rotation.x = Math.sin(G.clock * 0.7 + b.ph) * 0.04; }
    if (near < (p.stalk ? 9 : p.speed > 7 ? 34 : 20) && G.started && !G.dead) {
      fl.st = 'up'; fl.t = 38; for (const b of fl.birds) { b.m.userData.wl.visible = b.m.userData.wr.visible = true; for (const l of b.m.userData.legs) l.visible = false; }
      let n = 0; for (const hd of G.herds) if (dist(hd, fl.h) < 120) for (const m of hd.members) if (m.state !== 'down' && m.state !== 'flee') { m.alert = Math.max(m.alert, 0.62); n++; }
      if (G.clock - fl.told > 60) { fl.told = G.clock; emit('birds', n ? 'Vogels vliegen op: de dieren in de buurt zijn gewaarschuwd' : 'Vogels vliegen op', { n }); }
    }
  } else {
    fl.t -= dt; const k = clamp((38 - fl.t) / 4, 0, 1), down = clamp(fl.t / 5, 0, 1), hgt = 13 * Math.min(k, down);
    fl.birds.forEach((b, i) => { const a = G.clock * 0.55 + i * 0.7, r = (fl.h.r + 10 + i * 1.5) * Math.min(k, down); const x = lerp(b.x, fl.h.x + Math.cos(a) * r, Math.min(k, down)), z = lerp(b.z, fl.h.z + Math.sin(a) * r, Math.min(k, down)); b.m.position.set(x, b.y0 + hgt + Math.sin(a * 2) * 0.8 * Math.min(k, down), z); b.m.rotation.y = -a - Math.PI / 2; const f = Math.sin(G.clock * 14 + b.ph) * 0.7; b.m.userData.wl.rotation.x = f; b.m.userData.wr.rotation.x = -f; });
    if (fl.t <= 0) { fl.st = 'stand'; for (const b of fl.birds) { b.m.position.set(b.x, b.y0, b.z); b.m.rotation.set(0, b.rot, 0); b.m.userData.wl.visible = b.m.userData.wr.visible = false; for (const l of b.m.userData.legs) l.visible = true; } }
  }
}

// ---------- bosbrand ----------
export function startFire(x, z) {
  if (X.fire) return false; const wx = G.wind.x, wz = G.wind.z, l = Math.hypot(wx, wz) || 1;
  X.fire = { x, z, dx: wx / l, dz: wz / l, w: 55, go: 0, len: 330, sp: 4.2, near: false, hit: 0 }; X.fireDay = G.day;
  emit('fire', 'Bosbrand! Het vuur trekt met de wind mee: ga opzij of het water in'); logAdd('Een bosbrand trekt over de vlakte'); return true;
}
function updateFire(dt, tscale) {
  const f = X.fire, p = G.player; if (!f) { for (const o of X.flames) if (o.f.visible) o.f.visible = o.s.visible = false; X.light.intensity = 0; return; }
  f.go += f.sp * dt; const cx = f.x + f.dx * f.go, cz = f.z + f.dz * f.go, px = -f.dz, pz = f.dx;
  // vlammen langs het front; in het water dooft het vuur
  let lit = 0;
  X.flames.forEach((o, i) => { const u = (i / (X.flames.length - 1) - 0.5) * 2, bk = Math.sin(u * 5 + f.go * 0.05) * 6 - o.o * o.o * 11, x = cx + px * u * f.w + f.dx * bk, z = cz + pz * u * f.w + f.dz * bk, h = W.heightAt(x, z), on = h > 0.25 && Math.abs(x) < W.HALF - 10 && Math.abs(z) < W.HALF - 10; o.f.visible = o.s.visible = on; if (!on) return; lit++; const fl = (0.7 + 0.5 * Math.sin(G.clock * 9 + o.ph) * Math.sin(G.clock * 5.3 + o.ph * 2)) * (1.15 - o.o * 0.75); o.f.position.set(x, h + 1.5 * fl, z); o.f.scale.set(0.8 + 0.3 * fl, fl, 0.8 + 0.3 * fl); o.s.position.set(x - f.dx * 4, h + 7 + ((G.clock * 3 + o.o * 10) % 10), z - f.dz * 4); o.s.scale.setScalar(0.8 + ((G.clock * 3 + o.o * 10) % 10) * 0.18); });
  X.light.position.set(cx, W.groundY(cx, cz) + 6, cz); X.light.intensity = 260 * (0.8 + 0.2 * Math.sin(G.clock * 11));
  // schroeiplekken achter het front
  f.sc = (f.sc || 0) - dt; if (f.sc <= 0 && X.scorch.length < 90) { f.sc = 0.55; const u = (R() - 0.5) * 2, x = cx + px * u * f.w - f.dx * 5, z = cz + pz * u * f.w - f.dz * 5; if (W.heightAt(x, z) > 0.4) { const m = new THREE.Mesh(new THREE.CircleGeometry(7 + R() * 6, 10), X.scorchMat); m.rotation.x = -Math.PI / 2; m.position.set(x, W.heightAt(x, z) + 0.12, z); X.scene.add(m); X.scorch.push({ m, day: G.day }); } }
  // dieren vluchten voor het vuur uit
  for (const q of G.prey) if (q.state !== 'down') { const rx = q.x - cx, rz = q.z - cz, a = rx * f.dx + rz * f.dz, s = rx * px + rz * pz; if (a > -6 && a < 55 && Math.abs(s) < f.w + 15) { q.alert = 1; if (a < 2 && a > -4 && !q.dom) { q.x += f.dx * 2; q.z += f.dz * 2; } } }
  // jij: in de vlammen brand je
  const rx = p.x - cx, rz = p.z - cz, a = rx * f.dx + rz * f.dz, s = rx * px + rz * pz, dp = Math.hypot(rx, rz);
  if (dp < 140) f.near = true; if (dp < 200 && !P.duel) G.pointers.push({ x: cx, z: cz, label: 'Bosbrand' });
  if (Math.abs(a) < 3.2 && Math.abs(s) < f.w + 3 && !p.inWater && W.heightAt(p.x, p.z) > 0.25 && !p.leap) { p.health -= 16 * dt; f.hit += dt; G.deathBy = 'Je leeuw is omgekomen in de bosbrand'; G.deathT = 3; G.shake = 0.3; if (!(f.tw > G.clock)) { f.tw = G.clock + 4; emit('hurt', 'Je staat in het vuur'); } }
  if (f.go > f.len || SE.rain > 0.4 || !lit) {
    X.fire = null; X.fresh = { x: f.x + f.dx * f.go * 0.5, z: f.z + f.dz * f.go * 0.5, until: G.day + 3 };
    emit('info', 'Het vuur is gedoofd. Op de verbrande grond groeit vers gras dat kuddes aantrekt'); if (f.near && f.go > 120 && !G.dead) ach('fire');
  }
}

export function updateExtra(dt, tscale) {
  if (!G.started) return; const p = G.player;
  for (const j of X.jack) updateJack(j, dt);
  for (const fl of X.flocks) updateFlock(fl, dt);
  // bosbrand: in de droge tijd kan rond het middaguur brand uitbreken, bovenwinds van jou
  if (!X.fire && SE.dry && !G.dead && G.chapter >= 2 && G.time > 12 && G.time < 16 && X.fireDay !== G.day && X.tryDay !== G.day) {
    X.tryDay = G.day;
    if (R() < (SE.severe ? 0.75 : 0.4) && G.day - X.fireDay >= 2) { const l = Math.hypot(G.wind.x, G.wind.z) || 1, s = (R() - 0.5) * 160, x = p.x - G.wind.x / l * 190 - G.wind.z / l * s, z = p.z - G.wind.z / l * 190 + G.wind.x / l * s; if (W.heightAt(x, z) > 0.6 && Math.abs(x) < W.HALF - 60 && Math.abs(z) < W.HALF - 60 && Math.hypot(x - P.den.x, z - P.den.z) > 120) startFire(x, z); }
  }
  updateFire(dt, tscale);
  // vers gras op de verbrande grond trekt de dichtstbijzijnde kuddes aan
  if (X.fresh) { if (G.day > X.fresh.until) X.fresh = null; else if (!(X.freshT > G.clock)) { X.freshT = G.clock + 25; const hs = G.herds.filter(h => !h.dom && h.members.length && !(h.flee > 0) && !h.trek).sort((a, b) => dist(a, X.fresh) - dist(b, X.fresh)).slice(0, 3); for (const h of hs) if (dist(h, X.fresh) < 380) { h.tx = X.fresh.x + (R() - 0.5) * 70; h.tz = X.fresh.z + (R() - 0.5) * 70; h.timer = 60; } } }
  for (let i = X.scorch.length - 1; i >= 0; i--) if (G.day - X.scorch[i].day >= 3) { X.scene.remove(X.scorch[i].m); X.scorch[i].m.geometry.dispose(); X.scorch.splice(i, 1); }
  // onweer: bij zware regen bliksem en donder, de kuddes worden onrustig
  if (SE.rain > 0.6 && !G.dead) { X.thunderT -= dt; if (X.thunderT <= 0) { X.thunderT = 16 + R() * 34; const far = R(); emit('thunder', '', { delay: 0.3 + far * 2.6, vol: 1 - far * 0.6 }); for (const hd of G.herds) if (dist(hd, p) < 220 && R() < 0.4) for (const m of hd.members) if (m.state !== 'down') m.alert = Math.max(m.alert, 0.35 + (1 - far) * 0.2); } }
}
export function saveExtra() { return { fireDay: X.fireDay, fresh: X.fresh }; }
export function loadExtra(s) { if (!s) return; X.fireDay = s.fireDay || 0; X.fresh = s.fresh || null; }
