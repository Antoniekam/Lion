// ===== spel: jouw leeuw, prooidieren, jacht, honger en dorst =====
import { makeAnimal, animate, SPECIES } from './animals.js';
import * as W from './world.js';
import * as THREE from 'three';
import { rng, clamp, lerp, smooth, angDiff, TAU } from './util.js';
import { SE, initSeason, updateSeason, anchorOf } from './season.js';

const R = rng(777);
export const DAYLEN = 720;   // seconden per etmaal
export const G = {
  time: 7.6, day: 1, wind: { ang: 0.8, x: 1, z: 0, str: 1 }, heat: 0, shade: false, night: false,
  player: null, prey: [], herds: [], carcasses: [], events: [], fx: [], slow: 0, shake: 0, dead: false,
  grip: null, stealth: 0, spotted: false, hint: null, goals: [], chapterDone: false, kills: 0, started: false,
  chapter: 1, chapterName: 'Zwerver', marks: [], pointers: [], hooks: {}, info: '', scent: null, flags: {}, home: false, speedK: 1, scentMode: false,
  // invloed van vaardigheden, littekens en beleid (hero.js en rule.js vullen dit)
  mod: { sprint: 1, stam: 1, vis: 1, strike: 0, grip: 0, dmgOut: 1, dmgIn: 1, heal: 1, scent: 1, roar: 1, band: 1, cub: 1, lion: 0, eat: 1 },
};
const DEADINP = { mx: 0, mz: 0 };
export const emit = (type, text, o) => G.events.push({ type, text, ...o });

export function initGame(scene) {
  G.scene = scene;
  const A = makeAnimal('leeuw', 1);
  scene.add(A.root);
  G.player = { A, x: W.spawn.x, z: W.spawn.z, y: 0, h: 0.6, vx: 0, vz: 0, speed: 0, mode: 'idle', stalk: false, stamina: 100, hunger: 58, thirst: 52, health: 100, cd: 0, leap: null, lock: 0, act: null, tired: false, inWater: false, kills: 0 };
  // kuddes
  const plan = [['zebra', 4, 6, 9], ['gnoe', 4, 7, 12], ['gazelle', 5, 6, 10], ['impala', 3, 6, 9], ['zwijn', 3, 3, 4], ['buffel', 2, 5, 7], ['giraf', 2, 3, 4], ['baviaan', 2, 5, 7], ['struis', 2, 3, 5], ['stekel', 2, 1, 2]];
  for (const [kind, n, lo, hi] of plan) for (let i = 0; i < n; i++) {
    let x, z, g = 0;
    do { x = (R() - 0.5) * (W.SIZE - 300); z = (R() - 0.5) * (W.SIZE - 300); } while (g++ < 200 && (W.heightAt(x, z) < 1 || W.rockAt(x, z) > 0.1 || Math.hypot(x - W.spawn.x, z - W.spawn.z) < (g < 100 ? 90 : 60) || G.herds.some(o => Math.hypot(o.x - x, o.z - z) < (g < 120 ? 100 : 60))));
    // de eerste kudde staat dichtbij, zodat je meteen iets te besluipen hebt
    if (G.herds.length === 0) { const a = 2.2; x = W.spawn.x + Math.cos(a) * 85; z = W.spawn.z + Math.sin(a) * 85; if (W.heightAt(x, z) < 1) { x = W.spawn.x - 80; z = W.spawn.z + 40; } }
    addHerd(kind, lo + (R() * (hi - lo + 1) | 0), x, z);
  }
  initSeason(G);
  place(G.player);
}
let seed = 10;
export function mkPrey(kind, herd, x, z) {
  const A2 = makeAnimal(kind, seed++); G.scene.add(A2.root);
  const p = { kind, S: SPECIES[kind], A: A2, herd, x, z, h: R() * TAU, speed: 0, state: 'graze', timer: R() * 8, tx: 0, tz: 0, alert: 0, look: 0, delay: 0, ox: x - herd.x, oz: z - herd.z, meat: 0, vis: true, zig: R() * 10 };
  herd.members.push(p); G.prey.push(p); return p;
}
export function addHerd(kind, cnt, x, z, o) {
  const herd = { kind, x, z, tx: x, tz: z, timer: 20 + R() * 40, members: [], flee: 0, max: cnt, ...o };
  for (let j = 0; j < cnt; j++) { const a = R() * TAU, d = Math.sqrt(R()) * (4 + Math.sqrt(cnt) * 2.6); mkPrey(kind, herd, x + Math.cos(a) * d, z + Math.sin(a) * d); }
  if (cnt >= 5 && !herd.dom) mkWeak(herd);
  G.herds.push(herd); return herd;
}
// in een kudde loopt soms een zwak of jong dier: trager en makkelijker te vangen
export function mkWeak(herd) { const c = herd.members.filter(m => m.state !== 'down' && !m.weak); if (!c.length || herd.members.some(m => m.weak && m.state !== 'down')) return; const q = c[(R() * c.length) | 0]; q.weak = true; q.A.root.scale.multiplyScalar(0.86); }
export function goal(id) { const g = G.goals.find(o => o.id === id); if (g && !g.done) { g.done = true; emit('goal', g.text); if (G.goals.every(o => o.done) && !G.chapterDone) { G.chapterDone = true; emit('chapter', 'Hoofdstuk ' + G.chapter + ' voltooid'); } } }

export function place(e, dy = 0) {
  const y = W.groundY(e.x, e.z);
  const c = Math.cos(e.h), s = Math.sin(e.h), l = 0.7;
  const pitch = Math.atan2(W.groundY(e.x + c * l, e.z + s * l) - W.groundY(e.x - c * l, e.z - s * l), 2 * l);
  e.y = y;
  const r = e.A.root; r.position.set(e.x, y + dy, e.z); r.rotation.order = 'YZX'; r.rotation.y = -e.h; r.rotation.z = lerp(r.rotation.z, pitch, 0.2);
}
export function passable(x, z, r) { return W.heightAt(x, z) > -0.3 && Math.abs(x) < W.HALF - 30 && Math.abs(z) < W.HALF - 30 && !W.blocked(x, z, r); }

export function hourStr() { const h = Math.floor(G.time), m = Math.floor((G.time - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }

// ---------- jouw leeuw ----------
function updatePlayer(dt, inp) {
  const p = G.player, S = p.A.S;
  p.cd -= dt; if (p.lock > 0) p.lock -= dt;
  if (G.grip) { p.lock = Math.max(p.lock, 0.15); p.stalk = false; p.act = null; p.drag = null; }
  const h0 = W.heightAt(p.x, p.z);
  const wasWater = p.inWater; p.inWater = h0 < -0.08;
  if (p.inWater && !wasWater && p.speed > 2) emit('splash');
  let wx = inp.mx, wz = inp.mz, wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; wl = 1; }
  if (p.lock > 0 || G.dead) wl = 0;
  if (G.dead) { inp = DEADINP; p.act = null; p.leap = null; }
  if (inp.stalkToggle) p.stalk = !p.stalk;
  if (wl > 0.05 && p.act) { p.act = null; }
  if (inp.restToggle && !p.leap && p.lock <= 0) p.act = p.act === 'rest' ? null : 'rest';
  // actie (E): drinken of eten
  G.hint = null;
  const nearWater = W.waterDist(p.x, p.z) < 1.6 && h0 < 0.45 && h0 > -0.5;
  let carc = null; for (const c of G.carcasses) if (c.meat > 0 && Math.hypot(c.x - p.x, c.z - p.z) < 2.3 + (c.S ? c.S.L * 0.6 : 0.3)) carc = c;
  if (!p.act && p.lock <= 0 && G.hooks.act && G.hooks.act(p, inp)) { /* de troep handelt de actie af */ }
  else if (!p.act && p.lock <= 0) {
    if (p.drag) G.hint = ['X', 'Prooi loslaten']; else if (carc) G.hint = ['E', 'Eten  ·  X slepen']; else if (nearWater) G.hint = ['E', 'Drinken'];
    if (inp.dragPressed) { if (p.drag) { p.drag = null; emit('dragend'); } else if (carc && !p.leap) { p.drag = carc; p.stalk = false; emit('info', 'Je sleept de prooi mee: breng haar naar het hol voor de troep'); } }
    if (inp.actPressed && !p.drag) { if (carc) { p.act = 'eat'; p.carc = carc; } else if (nearWater) { p.act = 'drink'; emit('drink'); } }
  }
  const sprinting = inp.sprint && wl > 0.2 && !p.tired && !p.act && !p.drag;
  if (sprinting) p.stalk = false;
  // doelwit: de dichtstbijzijnde prooi voor je neus; het spel zegt erbij wat je moet doen
  G.aim = null;
  if (!G.grip && !p.act && !p.drag && !p.leap && !G.dead) {
    let best = null, bd = 46; const cx = Math.cos(p.h), cz = Math.sin(p.h);
    for (const q of G.prey) { if (q.state === 'down' || !q.vis || q.hide > 0) continue; const ex = q.x - p.x, ez = q.z - p.z, d = Math.hypot(ex, ez); if (d < bd && (d < 6 || (ex * cx + ez * cz) / d > 0.3)) { bd = d; best = q; } }
    if (best) { G.aim = { q: best, d: bd, ok: bd <= LEAP }; const nm = best.S.name.toLowerCase(), m = ' · nog ' + Math.round(bd) + ' m';
      if (!G.hint) G.hint = bd <= LEAP ? ['Spatie', 'Aanvallen: spring op de ' + nm] : bd < 26 ? ['Shift', 'Sprint op de ' + nm + ' af' + m] : p.stalk ? ['pijltjes', 'Sluip dichter naar de ' + nm + m] : ['C', 'Sluipen: besluip de ' + nm + m]; }
  }
  // explosieve start: de eerste tellen van een sprint is een leeuw sneller dan zijn prooi
  if (sprinting && !p.wasSpr && p.stamina > 45) p.burstT = 2.4; p.wasSpr = sprinting; if (p.burstT > 0) p.burstT -= dt;
  let target = p.stalk ? 1.75 : sprinting ? S.run * G.mod.sprint * (p.burstT > 0 ? 1.3 : 1) : 4.4;
  if (p.drag) { target = Math.min(target, 2.6); if (!G.carcasses.includes(p.drag) || p.drag.meat <= 0) p.drag = null; }
  if (p.inWater) target *= h0 < -0.9 ? 0.4 : 0.6;
  if (p.hunger <= 0 || p.thirst <= 0) target *= 0.8;
  if (p.act) wl = 0;
  if (p.leap) {
    const L = p.leap; L.t += dt;
    if (L.tg && L.tg.state !== 'down' && !L.hit) { const ax = L.tg.x - p.x, az = L.tg.z - p.z, l = Math.hypot(ax, az) || 1, k = 1 - Math.exp(-dt * 12); L.dx = lerp(L.dx, ax / l, k); L.dz = lerp(L.dz, az / l, k); const n = Math.hypot(L.dx, L.dz) || 1; L.dx /= n; L.dz /= n; p.h = Math.atan2(L.dz, L.dx); }   // de sprong stuurt bij naar het doelwit
    p.x += L.dx * L.sp * dt; p.z += L.dz * L.sp * dt; p.speed = L.sp;
    const b = W.blocked(p.x, p.z, 0.5); if (b) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1; p.x = b.x + dx / d * (b.r + 0.5); p.z = b.z + dz / d * (b.r + 0.5); }
    const fx = p.x + L.dx * 0.9, fz = p.z + L.dz * 0.9;
    if (!L.hit) for (const q of G.prey) {
      if (q.state === 'down') continue;
      if (Math.hypot(q.x - fx, q.z - fz) < 1.6 + q.S.chestW * 2) { L.hit = true; strike(p, q); break; }
    }
    if (!L.hit && G.hooks.leapHit && G.hooks.leapHit(p, fx, fz)) L.hit = true;
    if (L.t >= L.dur) { p.leap = null; if (!L.hit) { p.lock = 0.28; p.vx = L.dx * 5; p.vz = L.dz * 5; } }
  } else {
    const k = 1 - Math.exp(-dt * (wl > 0 ? 7.5 : 9));
    p.vx = lerp(p.vx, wx * target, k); p.vz = lerp(p.vz, wz * target, k);
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > 0.25) { const th = Math.atan2(p.vz, p.vx); p.h += angDiff(p.h, th) * (1 - Math.exp(-dt * lerp(11, 6.5, p.speed / S.run))); }
    let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
    const b = W.blocked(nx, nz, 0.5);
    if (b) { const dx = nx - b.x, dz = nz - b.z, d = Math.hypot(dx, dz) || 1; nx = b.x + dx / d * (b.r + 0.5); nz = b.z + dz / d * (b.r + 0.5); }
    const lim = W.HALF - 36; p.x = clamp(nx, -lim, lim); p.z = clamp(nz, -lim, lim);
    // sprong
    const autoLeap = G.aim && sprinting && p.speed > 6 && G.aim.d < 9;   // hard op de prooi af rennen is ook aanvallen
    if ((inp.leapPressed || autoLeap) && p.cd <= 0 && p.stamina > 6 && !p.act && p.lock <= 0 && !p.drag) {
      let dx = Math.cos(p.h), dz = Math.sin(p.h), best = null, bd = LEAP;
      if (wl > 0.3) { dx = wx / wl; dz = wz / wl; }   // spring in de richting die je stuurt
      for (const q of (G.hooks.targets ? G.prey.concat(G.hooks.targets()) : G.prey)) {
        if (q.state === 'down' || !q.vis) continue;
        const ex = q.x - p.x, ez = q.z - p.z, d = Math.hypot(ex, ez);
        if (d < bd && (ex * dx + ez * dz) / (d || 1) > 0.3) { bd = d; best = q; }
      }
      if (!best && G.aim && G.aim.ok) { best = G.aim.q; bd = G.aim.d; }
      let sp = 21, dur = 0.42;
      if (best) {
        const t = bd / sp, ax = best.x + Math.cos(best.h) * best.speed * t - p.x, az = best.z + Math.sin(best.h) * best.speed * t - p.z, l = Math.hypot(ax, az) || 1;
        dx = ax / l; dz = az / l; dur = clamp(l / sp + 0.14, 0.25, 0.8);
      }
      p.h = Math.atan2(dz, dx); p.leap = { t: 0, dur, dx, dz, sp, tg: best && G.prey.includes(best) ? best : null, hit: false, d0: best ? bd : 0, st0: best ? best.state : '' }; p.A.pounce = dur; p.cd = 1.15; p.stamina = Math.max(0, p.stamina - 11); p.stalk = false;
      emit('leap');
    }
  }
  // energie
  const heatK = 1 + G.heat * (G.shade ? 0.25 : 0.9);
  if (G.grip) p.stamina -= (G.grip.holding ? 4.2 : 0) * dt;
  else if (sprinting && p.speed > 6) p.stamina -= 13.5 * heatK * G.mod.stam * dt;
  else p.stamina += (p.act === 'rest' ? 26 : p.speed < 0.5 ? 16 : p.stalk ? 12 : 9) * (G.home ? 1.1 : 1) * (1 - G.heat * (G.shade ? 0.1 : 0.45)) * (p.hunger > 0 ? 1 : 0.5) * dt;
  p.stamina = clamp(p.stamina, 0, 100);
  if (p.stamina <= 0.5 && !p.tired) { p.tired = true; emit('tired', 'Buiten adem'); }
  if (p.tired && p.stamina > 28) p.tired = false;
  // honger, dorst, gezondheid
  const rest = p.act === 'rest';
  p.hunger = Math.max(0, p.hunger - dt * (rest ? 0.3 : 0.095) * (sprinting ? 2 : 1) * G.diff.drain);
  p.thirst = Math.max(0, p.thirst - dt * G.diff.drain * (rest ? 0.4 : 0.13) * (1 + G.heat * (G.shade ? 0.3 : 1.1)) * (SE.dry ? (SE.severe ? 1.6 : 1.25) : 1) * (1 - 0.5 * SE.rain));
  if (p.drag) { const c = p.drag, m = catPt(p, 'mouth'), t = m && preyPt(c, 'neck');
    if (t) { const ch = Math.cos(p.h), sh = Math.sin(p.h), k = 1 - Math.exp(-dt * 6); c.h += angDiff(c.h, p.h + 0.35) * k; p.mf = lerp(p.mf ?? 1.1, m.f, k);
      c.x += (p.x + ch * p.mf - t.x) * Math.min(1, k * 2.5); c.z += (p.z + sh * p.mf - t.z) * Math.min(1, k * 2.5); p.dip = clamp((p.dip || 0) + (m.y - t.y - 0.02) * 1.6 * k, -0.2, 1.3); }
    else { c.x = p.x - Math.cos(p.h) * 1.5; c.z = p.z - Math.sin(p.h) * 1.5; c.h = p.h + 1.2; } }
  if (p.act === 'drink') { p.thirst = Math.min(100, p.thirst + 17 * dt); if (p.thirst >= 99.5) { p.act = null; } if (p.thirst > 70) goal('drink'); if (!nearWater) p.act = null; }
  if (p.act === 'eat') {
    const c = p.carc; if (!c || c.meat <= 0 || p.hunger >= 99.5) { p.act = null; if (p.hunger >= 95) goal('eat'); }
    else { const a = 10 * dt; c.meat -= a; c.eaten = true; p.hunger = Math.min(100, p.hunger + a * 1.05 * G.mod.eat); p.health = Math.min(100, p.health + 2 * G.mod.heal * dt); if (!c.A || c.A.cat || !p.A.cat) { const th = Math.atan2(c.z - p.z, c.x - p.x); p.h += angDiff(p.h, th) * 0.1; }
      feed(p, c, dt); if (p.hunger > 92) goal('eat'); }
  }
  if (p.hunger <= 0 || p.thirst <= 0) { p.health -= dt * (p.hunger <= 0 && p.thirst <= 0 ? 1.6 : 0.8); }
  else if (p.hunger > 35 && p.thirst > 35) p.health = Math.min(100, p.health + dt * (rest ? 1.6 : 0.35) * G.mod.heal);
  if (G.dead) p.health = 0;
  if (p.health <= 0 && !G.dead && G.hooks.succeed && G.hooks.succeed(false)) { }
  else if (p.health <= 0 && !G.dead) { G.dead = true; p.health = 0; emit('dead', G.deathBy ? G.deathBy : p.thirst <= 0 ? 'Je leeuw is bezweken aan de dorst' : 'Je leeuw is verhongerd'); }
  // houding
  let mode = G.dead ? 'dead' : p.act === 'rest' ? 'rest' : p.act === 'eat' ? 'eat' : p.act === 'drink' ? 'drink' : p.stalk ? 'stalk' : 'move';
  p.mode = mode;
  let jump = 0; if (p.leap) jump = Math.sin(Math.PI * clamp(p.leap.t / p.leap.dur, 0, 1)) * 0.85;
  let shake = 0;
  if (G.grip && !G.dead) { const g = G.grip; p.x = g.px; p.z = g.pz; p.h = g.phd; p.vx = p.vz = 0; p.speed = 0; mode = g.ph === 'drag' ? 'hang' : 'bite'; jump = g.dy; shake = g.ph === 'drag' ? 0.6 : g.thr; p.mode = mode; }
  else if (p.act === 'eat') shake = 0.5 + 0.5 * Math.sin(G.clock * 2.4);
  place(p, jump + (p.inWater ? Math.max(0, -h0 - 0.55) * -0.5 : 0));
  if (!G.grip && p.act !== 'eat' && !p.drag) p.dip = lerp(p.dip || 0, 0, 1 - Math.exp(-dt * 6));
  animate(p.A, dt, { speed: p.leap ? 0 : p.speed, mode, shake, dip: p.dip || 0, low: p.low || 0, rear: G.grip ? G.grip.rear : 1 });
}

// ---- raakpunten: waar zit de bek (of de voorpoten) van de leeuw echt, en waar het lijf van de prooi ----
// Gemeten aan de botten van het model, zodat de bek het dier ook echt raakt (niet geschat).
const _v = new THREE.Vector3();
export function catPt(e, what) {
  const A = e.A; if (!A || !A.cat || !A.bones) return null;
  if (!A._bp) { const f = re => A.bones.filter(b => re.test(b.name) && !/_0$/.test(b.name)); A._bp = { jaw: f(/Head_Jaw/)[0], top: f(/Head_Top/)[0], paws: f(/FrontLeg_Ankle/) }; }
  const B = A._bp; if (!B.jaw || !B.top || !B.paws.length) return null;
  A.root.updateMatrixWorld(true);
  const r = A.root.position, c = Math.cos(e.h), s = Math.sin(e.h), F = m => (m[12] - r.x) * c + (m[14] - r.z) * s;
  if (what === 'paws') { let f = 0, y = 0; for (const b of B.paws) { const m = b.matrixWorld.elements; f += F(m); y += m[13]; } return { f: f / B.paws.length, y: y / B.paws.length - 0.1 }; }
  const j = B.jaw.matrixWorld.elements, t = B.top.matrixWorld.elements;
  return { f: lerp(F(j), F(t), 0.85), y: Math.min(j[13], t[13]) - 0.04 };
}
// punt op de prooi in de wereld: 'neck' (keel), 'rump' (boven op het kruis), 'flank' (zij van het liggende lijf; side 1 = rugkant, -1 = buikkant; along -1..1 langs het lijf)
export function preyPt(q, part, side = 1, along = 0) {
  const A = q.A, S = q.S; if (!A || A.cat || !A.body || !A.neck || !S) return null;
  A.root.updateMatrixWorld(true);
  const topH = S.hp + 0.03, topS = S.sh + 0.06, hipC = topH - S.hipH, midC = lerp(topH, topS, 0.5) - 0.02 - S.bellyH;
  if (part === 'neck') A.neck.localToWorld(_v.set(S.neckLen * 0.5, 0, 0));
  else if (part === 'rump') A.body.localToWorld(_v.set(-S.L / 2 + 0.2, hipC + S.hipH * 0.85, 0));
  else if (part === 'back') A.body.localToWorld(_v.set(-S.L / 2 + Math.min(0.5, S.L * 0.4), hipC + S.hipH * 0.9, 0));
  else A.body.localToWorld(_v.set(along * S.L * 0.5, midC + side * S.bellyH * 0.55, -S.bellyW * 0.55));
  const r = A.root.position;
  return { x: _v.x - r.x + q.x, z: _v.z - r.z + q.z, y: _v.y };
}
// eten: zet de eter zo neer dat zijn bek in het karkas zit; geeft terug of het gelukt is
export function feed(e, c, dt, sd, al) {
  if (!c.S || !c.A || c.A.cat) return false;
  const bx = -Math.sin(c.h), bz = Math.cos(c.h), fx = Math.cos(c.h), fz = Math.sin(c.h), L = c.S.L;
  // het liggende lijf ligt naast het middelpunt van het dier: meet eerst waar het echt ligt
  const o = preyPt(c, 'flank', 0, 0); if (!o) return false;
  const side = sd ?? ((e.x - o.x) * bx + (e.z - o.z) * bz >= 0 ? 1 : -1), along = al ?? clamp(((e.x - o.x) * fx + (e.z - o.z) * fz) / (L * 0.5), -0.55, 0.3);
  const m = catPt(e, 'mouth'), t = preyPt(c, 'flank', side, along); if (!m || !t) return false;
  const th = Math.atan2(t.z - e.z, t.x - e.x), k = 1 - Math.exp(-dt * 4);
  e.h += angDiff(e.h, th) * Math.min(1, dt * 5); e.mf = lerp(e.mf ?? 1.05, m.f, k);
  const ex = t.x - Math.cos(th) * e.mf, ez = t.z - Math.sin(th) * e.mf;
  if (Math.hypot(ex - e.x, ez - e.z) < 5 && passable(ex, ez, 0.5)) { e.x = lerp(e.x, ex, k); e.z = lerp(e.z, ez, k); }
  e.dip = clamp((e.dip || 0) + (m.y - t.y + 0.03) * 1.6 * k, -0.2, 1.3);
  e.low = clamp((e.low || 0) + (e.dip > 1.05 ? (m.y - t.y + 0.03) * 1.2 * k : e.dip < 0.5 ? -k * 0.3 : 0), 0, 1);   // kleine prooi: de leeuw gaat erbij liggen
  return true;
}

const LEAP = 14;   // zo ver springt de leeuw op een prooi
// De sprong raakt: de leeuw slaat zijn klauwen in de prooi. Lukt de greep, dan begint de worsteling (G.grip):
// eerst sleurt de prooi je mee, dan gaat ze neer en moet je de keelbeet vasthouden tot ze stikt.
function strike(p, q) {
  const S = q.S, M = G.mod, help = G.hooks.helpers ? G.hooks.helpers(q) : 0;
  let base = (S.strike ?? 0.8) + (q.weak ? 0.2 : 0) + 0.15 * (q.wound || 0);
  if (S.need) base *= help >= S.need ? 1 : 0.2 + 0.22 * help; else base += Math.min(help, 2) * 0.03;
  const amb = q.state !== 'flee' || (p.leap && p.leap.st0 !== 'flee');
  const ambush = amb ? 0.2 : 0;
  const back = Math.cos(angDiff(q.h, p.h)) > 0.2 ? 0.08 : -0.05;   // van achteren of opzij is makkelijker
  const weak = (p.hunger <= 0 ? -0.12 : 0);
  const chance = base + ambush + back + weak + M.strike + (S.big ? M.grip : 0) + (G.home ? 0.04 : 0);
  if (R() < chance + 0.1) {
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 1, small = (S.meat || 80) <= 45;
    const k = q.herd.members.indexOf(q); if (k >= 0) q.herd.members.splice(k, 1); panic(q.herd, 1);
    q.state = 'grip'; q.alert = 1; q.look = 0; q.delay = 0; q.speed = small ? Math.min(q.speed, 3) : Math.max(q.speed, S.run * 0.5);
    G.grip = { q, t: 0, ph: 'drag', hold: 0.72, life: 1, chance: clamp(chance, 0.15, 1), help, T: (1.6 + (S.meat || 80) / 28) * (1 - 0.18 * Math.min(help, 3)) * (q.weak ? 0.8 : 1), dragT: small ? 0.35 : 0.8 + R() * 0.5 + (S.big ? 0.35 : 0),
      burst: 0, next: 0.5, thr: 1, holding: false, side: R() < 0.5 ? 1 : -1, px: p.x, pz: p.z, phd: p.h, dy: 0, free: 0,
      ev: { ambush: amb, cover: W.coverAt(p.x, p.z), night: G.night, help, upwind: (-dx * G.wind.x - dz * G.wind.z) / d < 0, leapD: p.leap ? p.leap.d0 : 0 } };
    G.slow = 0.4; G.shake = 0.55; p.vx = p.vz = 0; q.claw = true;
    emit('grab', '', { q });
  } else {
    q.alert = 1; q.state = 'flee'; q.delay = 0; q.speed = Math.max(q.speed, S.run * 0.7);
    p.lock = 0.45; G.shake = 0.25;
    const K = S.kick, nm = S.name.toLowerCase();
    if (K && R() < K[0] * (S.need && help < S.need ? 1.1 : 1)) { const dm = K[1] + R() * K[2]; p.health -= dm; if (dm > 12) { G.deathBy = 'Je leeuw is gedood door een ' + nm; G.deathT = 3; } emit('miss', S.need && help < S.need ? 'De ' + nm + ' is te sterk voor jou alleen' : 'De ' + nm + (S.hd && S.hd.tusk ? ' haalt uit met zijn slagtanden' : ' trapt zich los'), { hurt: true }); }
    else if (R() < 0.5) { q.wound = Math.max(q.wound || 0, 0.6); q.claw = true; emit('claw', '', { q }); emit('miss', 'Je klauwen halen de ' + nm + ' open, maar ze ontsnapt gewond'); }
    else emit('miss', 'Gemist: de ' + nm + ' ontsnapt');
    panic(q.herd, 1);
  }
}
// de worsteling: meegesleurd worden, de prooi neerhalen en de keelbeet vasthouden
function updateGrip(dt, inp) {
  const g = G.grip, q = g.q, p = G.player, S = q.S, sc = q.weak ? 0.86 : 1; g.t += dt;
  if (q.state === 'down') { G.grip = null; p.lock = 0.5; return; }   // een leeuwin maakte het af
  if (G.dead || !G.prey.includes(q)) { G.grip = null; if (q.state === 'grip') { q.state = 'flee'; q.herd.members.push(q); } return; }
  const fx = Math.cos(q.h), fz = Math.sin(q.h);
  if (g.ph === 'drag') {
    // de prooi rent door met de leeuw op haar rug, slingert en zakt door de achterpoten
    q.speed = lerp(q.speed, 0, 1 - Math.exp(-dt * 1.7)); q.h += Math.sin(g.t * 8) * 1.1 * dt * g.side;
    const nx = q.x + fx * q.speed * dt, nz = q.z + fz * q.speed * dt; if (passable(nx, nz, 0.6)) { q.x = nx; q.z = nz; } else q.speed *= 0.5;
    // de leeuw staat op zijn achterpoten, voorpoten boven op het kruis van de prooi, bek in de rug
    const kk = 1 - Math.exp(-dt * 9), c0 = catPt(p, 'paws'), m0 = catPt(p, 'mouth'), t0 = preyPt(q, 'back'); g.dy = 0; g.thr = 0.6; g.holding = true; g.phd = q.h;
    if (c0 && m0 && t0) { g.pf = lerp(g.pf ?? 1.25, m0.f, kk); g.rear = clamp((g.rear ?? 0.8) + (t0.y - 0.12 - c0.y) * 1.4 * kk, 0.12, 1); g.px = lerp(g.px, t0.x - fx * g.pf, 1 - Math.exp(-dt * 25)); g.pz = lerp(g.pz, t0.z - fz * g.pf, 1 - Math.exp(-dt * 25)); p.dip = clamp((p.dip || 0) + (m0.y - t0.y - 0.02) * 2.2 * kk, -0.2, 1.3); }
    else { const back = (S.L * 0.5 + 0.2) * sc; g.px = q.x - fx * back; g.pz = q.z - fz * back; g.dy = S.hp * 0.42 * sc; }
    if (g.t >= g.dragT) { g.ph = 'fall'; g.t = 0; G.shake = 0.45; emit('fall', '', { q }); }
    if (q.vis) { place(q); animate(q.A, dt, { speed: Math.max(q.speed, 3), mode: 'move', sag: Math.min(1, g.t / g.dragT) }); }
    return;
  }
  // de prooi ligt: de leeuw klemt haar keel dicht
  q.speed = 0;
  const reach = (S.L * 0.5 + S.chestW * 0.6 + S.neckLen * 0.55) * sc, bx = -fz, bz = fx;   // de rug van de prooi wijst naar (bx, bz)
  const thx = q.x + fx * reach + bx * 0.1, thz = q.z + fz * reach + bz * 0.1, ux = bx * 0.8 + fx * 0.6, uz = bz * 0.8 + fz * 0.6, dl = G.gripD ?? 1.25;   // de bek van de leeuw zit ruim een meter voor zijn midden
  let tx = thx + ux * dl, tz = thz + uz * dl; const k = 1 - Math.exp(-dt * 7), c1 = catPt(p, 'mouth'), t1 = preyPt(q, 'neck');
  if (c1 && t1) { g.mf = lerp(g.mf ?? 1.05, c1.f, k); tx = t1.x + ux * g.mf; tz = t1.z + uz * g.mf; p.dip = clamp((p.dip || 0) + (c1.y - t1.y - 0.03) * 1.6 * k, -0.2, 1.3); }
  g.px = lerp(g.px, tx, k); g.pz = lerp(g.pz, tz, k); g.dy = lerp(g.dy, 0, k);
  g.phd += angDiff(g.phd, Math.atan2(-uz, -ux)) * k;
  if (g.ph === 'fall' && g.t > 0.55) { g.ph = 'bite'; g.t = 0; }
  // stuiptrekkingen: de prooi vecht in vlagen voor haar leven
  g.next -= dt; if (g.burst > 0) g.burst -= dt;
  if (g.next <= 0) {
    g.burst = 0.45 + R() * 0.3; g.next = g.burst + 0.6 + R() * 1.0; emit('thrash', '', { q, k: g.life });
    const K = S.kick; if (K && g.life > 0.35 && R() < 0.3 * (1.1 - g.chance)) { p.health -= K[1] * 0.5; G.shake = 0.4; emit('hurt'); emit('info', 'De ' + S.name.toLowerCase() + ' trapt je vol in de flank'); }
  }
  g.thr = (g.burst > 0 ? 1 : 0.22) * (0.25 + 0.75 * g.life);
  g.holding = g.ph === 'bite';   // de leeuw houdt de keelbeet vanzelf vast; Spatie tikken = harder bijten
  if (g.holding && inp.leapPressed) { g.hold += 0.08; g.life -= 0.012; G.shake = Math.max(G.shake, 0.12); }
  const spent = p.stamina <= 0.5;
  if (g.ph === 'bite') {
    if (g.holding) { g.life -= dt / g.T * (spent ? 0.4 : 1); g.hold += dt * (g.burst > 0 ? -(1.5 * (1.05 - g.chance) + (S.big ? 0.2 : 0)) * (0.4 + 0.6 * g.life) : spent ? -0.12 : 0.42); g.free = 0; }
    else { g.free += dt; if (g.free > 0.35) g.hold -= dt * (0.55 + (g.burst > 0 ? 0.7 : 0)); }
  }
  g.hold = clamp(g.hold, 0, 1);
  if (q.vis) { place(q); animate(q.A, dt, { speed: 0, mode: 'thrash', thrash: g.thr }); }
  if (g.life <= 0) {
    takeDown(q); q.throat = true; p.kills++; G.kills++; p.lock = 0.7; G.grip = null; G.shake = 0.2;
    emit('kill', S.name + ' gedood', { kind: q.kind, x: q.x, z: q.z, q, ...g.ev }); goal('kill');
    if (S.prick) { p.health -= S.prick; emit('info', 'De stekels prikken in je bek: dat kost gezondheid'); }
  } else if (g.hold <= 0) {
    q.state = 'flee'; q.alert = 1; q.delay = 0; q.fleeT = 0; q.speed = S.run * 0.45; q.wound = 1; q.herd.members.push(q); q.herd.flee = 8;
    p.lock = 0.9; G.grip = null; G.shake = 0.35;
    emit('miss', 'De ' + S.name.toLowerCase() + ' rukt zich los en vlucht gewond weg');
  }
}
export function takeDown(q) {
  q.state = 'down'; q.speed = 0; q.meat = (q.S.meat || 80) * (q.weak ? 0.8 : 1); q.meat0 = q.meat; q.timer = 0; q.hide = 0; q.A.root.visible = q.vis;
  const k = q.herd.members.indexOf(q); if (k >= 0) q.herd.members.splice(k, 1); G.carcasses.push(q); panic(q.herd, 1);
}
export function panic(herd, lvl) {
  herd.flee = 8;
  for (const m of herd.members) if (m.state !== 'flee' && m.state !== 'down') { m.state = 'flee'; m.delay = R() * 0.55; m.alert = 1; }
  if (lvl) for (const o of G.herds) if (o !== herd && Math.hypot(o.x - herd.x, o.z - herd.z) < 70) for (const m of o.members) m.alert = Math.max(m.alert, 0.6);
}

// ---------- prooi ----------
function updateHerd(hd, dt) {
  hd.timer -= dt; if (hd.flee > 0) hd.flee -= dt;
  if (hd.timer <= 0) {
    hd.timer = 35 + R() * 60;
    for (let i = 0; i < 12; i++) {
      const an = hd.home ? anchorOf(hd) : hd, far = Math.hypot(an.x - hd.x, an.z - hd.z) > 140;
      const a = R() * TAU, d = far ? R() * 30 : 40 + R() * 120, cx = far ? an.x : lerp(hd.x, an.x, 0.35), cz = far ? an.z : lerp(hd.z, an.z, 0.35), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      hd.trek = far; if (far) hd.timer = 25;
      if (W.heightAt(x, z) > 0.9 && Math.abs(x) < W.HALF - 130 && Math.abs(z) < W.HALF - 130 && W.rockAt(x, z) < 0.1) { hd.tx = x; hd.tz = z; break; }
    }
  }
  if (hd.flee > 0 && hd.members.length) { let sx = 0, sz = 0; for (const m of hd.members) { sx += m.x; sz += m.z; } hd.x = sx / hd.members.length; hd.z = sz / hd.members.length; hd.tx = hd.x; hd.tz = hd.z; }
  else { const dx = hd.tx - hd.x, dz = hd.tz - hd.z, d = Math.hypot(dx, dz); const sp = hd.trek ? 2.5 : 1.1; if (d > 1) { hd.x += dx / d * sp * dt; hd.z += dz / d * sp * dt; } else hd.trek = false; }
}
export function steer(q, th, sp, dt, turn) {
  // zoek een vrije richting rond de gewenste koers
  const look = 3 + sp * 0.45;
  let best = th;
  for (const o of [0, 0.45, -0.45, 0.9, -0.9, 1.5, -1.5, 2.3, -2.3]) {
    const a = th + o; if (passable(q.x + Math.cos(a) * look, q.z + Math.sin(a) * look, 0.6)) { best = a; break; }
  }
  q.h += angDiff(q.h, best) * (1 - Math.exp(-dt * turn));
  q.speed = lerp(q.speed, sp, 1 - Math.exp(-dt * (sp > q.speed ? 2.6 : 3.5)));
  q.x += Math.cos(q.h) * q.speed * dt; q.z += Math.sin(q.h) * q.speed * dt;
}
function updatePrey(q, dt, cam) {
  const p = G.player, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
  const cd = Math.hypot(cam.x - q.x, cam.z - q.z);
  const vis = cd < 330; if (vis !== q.vis) { q.vis = vis; q.A.root.visible = vis; }
  if (q.state === 'down') {
    q.timer += dt; q.speed = 0;
    if (q.meat <= 0 && q.eaten && !q.taken && !q.gift && (q.bones = (q.bones || 0) + dt) < 150) { if (vis) { place(q); q.y0 = q.A.root.position.y; animate(q.A, dt, { speed: 0, mode: 'dead' }); } return; }   // het geraamte blijft een tijd liggen
    if (q.meat <= 0) { q.sink = (q.sink || 0) + dt * 0.25; q.A.root.position.y = q.y0 - q.sink; if (q.sink > 1.2) { G.scene.remove(q.A.root); G.carcasses.splice(G.carcasses.indexOf(q), 1); G.prey.splice(G.prey.indexOf(q), 1); } return; }
    if (q.timer > 240) q.meat -= dt * (0.12 + 0.2 * G.heat);   // bederf: na een tijd blijft er steeds minder over
    if (vis) { place(q); q.y0 = q.A.root.position.y; animate(q.A, dt, { speed: 0, mode: 'dead' }); }
    return;
  }
  if (q.state === 'grip') return;
  if (q.wound > 0) q.wound = Math.max(0, q.wound - dt * 0.006);
  // verstopt in een hol of boom
  if (q.hide > 0) { q.hide -= dt; q.alert = 0; if (q.hide <= 0 && d > 50) { q.x = q.herd.x + q.ox; q.z = q.herd.z + q.oz; q.state = 'graze'; q.A.root.visible = q.vis; } else if (q.hide <= 0) q.hide = 5; return; }
  // waarneming: zicht, dekking, wind
  let mode = 'idle';
  if (d < 130 && !G.dead) {
    const cover = W.coverAt(p.x, p.z);
    let v = (p.stalk ? 0.3 : p.speed > 7 ? 1.75 : p.speed > 0.5 ? 1 : 0.6) * G.mod.vis;
    if (p.act === 'rest') v = 0.3;
    v *= 1 - cover * (p.stalk ? 0.5 : 0.2); if (G.night) v *= 0.62; v *= 1 - 0.3 * SE.rain;
    const face = Math.cos(angDiff(q.h + q.look, Math.atan2(dz, dx)));
    v *= q.state === 'graze' ? 0.72 : 1; v *= face < -0.3 ? 0.6 : 1;
    const range = 44 * v;
    let rate = d < range ? (1 - d / range) * 1.0 + 0.1 : 0;
    // geur: de wind draagt jouw geur naar de prooi
    const dot = (-dx * G.wind.x - dz * G.wind.z) / (d || 1), sr = 34;
    if (dot > 0.55 && d < sr) rate += (1 - d / sr) * 0.75 * (dot - 0.55) / 0.45;
    if (d < 3.2) rate += 3;
    if (rate > 0) q.alert = Math.min(1, q.alert + rate * dt); else q.alert = Math.max(0, q.alert - dt * 0.1);
    if (d < 15 && p.stalk && q.alert < 0.95) goal('sneak');
  } else q.alert = Math.max(0, q.alert - dt * 0.1);
  if (q.alert >= 1 && q.state !== 'flee') { q.state = 'flee'; q.delay = 0.12 + R() * 0.2; q.fleeT = 0; panic(q.herd, 0); emit('spotted'); if (q.S.alarm && !(G.flags.alarmT > 0)) { G.flags.alarmT = 40; for (const o of G.herds) if (o !== q.herd && Math.hypot(o.x - q.x, o.z - q.z) < 130) for (const m of o.members) m.alert = Math.max(m.alert, 0.75); emit('info', 'De bavianen slaan alarm: alle dieren in de buurt zijn gewaarschuwd'); } }
  if (q.state === 'flee') {
    if (q.delay > 0) { q.delay -= dt; mode = 'alert'; q.look = clamp(angDiff(q.h, Math.atan2(dz, dx)), -1.1, 1.1); }
    else {
      q.look = 0; q.zig += dt; q.fleeT = (q.fleeT || 0) + dt;
      if ((q.S.burrow || q.S.climb) && q.fleeT > 5 && d > 26) { q.hide = 45 + R() * 30; q.A.root.visible = false; q.speed = 0; if (d < 60 && !(G.flags.hideT > G.clock)) { G.flags.hideT = G.clock + 90; emit('info', q.S.burrow ? 'Het wrattenzwijn verdwijnt in zijn hol' : 'De baviaan vlucht een boom in'); } return; }
      let th = Math.atan2(-dz, -dx);
      if (d > 60) th = Math.atan2(q.z - q.herd.z + Math.sin(th) * 30, q.x - q.herd.x + Math.cos(th) * 30) * 0 + th;
      if (q.kind === 'gazelle' || q.kind === 'impala') th += Math.sin(q.zig * 2.6) * 0.5; else th += Math.sin(q.zig * 1.1 + q.ox) * 0.18;
      // bij elkaar blijven
      const hx = q.herd.x - q.x, hz = q.herd.z - q.z, hdist = Math.hypot(hx, hz);
      if (hdist > 14 && d > 22) th += angDiff(th, Math.atan2(hz, hx)) * 0.3;
      steer(q, th, q.S.run * (d < 40 ? 1 : 0.8) * (q.weak ? 0.84 : 1) * (1 - 0.24 * (q.wound || 0)), dt, 4.5);
      if (d > 95 && q.herd.flee <= 0) { q.state = 'graze'; q.alert = 0.3; q.timer = 3 + R() * 4; q.ox = q.x - q.herd.x; q.oz = q.z - q.herd.z; const l = Math.hypot(q.ox, q.oz); if (l > 16) { q.ox *= 16 / l; q.oz *= 16 / l; } }
      mode = 'move';
    }
  } else if (q.alert > 0.38) {
    // argwaan: kop omhoog, kijken
    q.speed = lerp(q.speed, 0, 1 - Math.exp(-dt * 5)); mode = 'alert';
    q.look = clamp(angDiff(q.h, Math.atan2(dz, dx)), -1.1, 1.1);
    for (const m of q.herd.members) if (m !== q && m.alert < q.alert - 0.25) m.alert += dt * 0.25;
  } else {
    q.look = lerp(q.look, 0, dt * 2); q.timer -= dt;
    const tx = q.herd.x + q.ox, tz = q.herd.z + q.oz, td = Math.hypot(tx - q.x, tz - q.z);
    if (q.state === 'walk' || td > 9) {
      if (td < 1.2) { q.state = 'graze'; q.timer = 4 + R() * 9; }
      else { steer(q, Math.atan2(tz - q.z, tx - q.x), td > 25 ? q.S.walk * 2.6 : q.S.walk, dt, 2.5); mode = 'move'; q.state = 'walk'; }
    } else {
      q.speed = lerp(q.speed, 0, 1 - Math.exp(-dt * 4));
      mode = q.timer > 1.5 && !q.S.browse ? 'graze' : 'idle';
      if (q.timer <= 0) {
        if (R() < 0.6) { const a = R() * TAU, r = Math.sqrt(R()) * (4 + Math.sqrt(q.herd.members.length) * 2.6); q.ox = Math.cos(a) * r; q.oz = Math.sin(a) * r; q.state = 'walk'; }
        else q.timer = 3 + R() * 8;
      }
    }
  }
  // elkaar niet overlappen
  if (vis) for (const m of q.herd.members) {
    if (m === q) continue; const ex = q.x - m.x, ez = q.z - m.z, e2 = ex * ex + ez * ez, min = q.S.L * 0.9 + 0.5;
    if (e2 < min * min && e2 > 0.0001) { const e = Math.sqrt(e2), k = (min - e) / e * 0.5 * Math.min(1, dt * 8); q.x += ex * k; q.z += ez * k; }
  }
  if (vis) { place(q); animate(q.A, dt, { speed: q.speed, mode, lookYaw: q.look }); }
}

export const DIFF = { makkelijk: { drain: 0.9, dmg: 0.8, alert: 0.95, foe: 0.9 }, normaal: { drain: 1.15, dmg: 1.15, alert: 1.07, foe: 1.15 }, zwaar: { drain: 1.4, dmg: 1.5, alert: 1.18, foe: 1.4 } };
export function setDiff(k) { if (!DIFF[k]) k = 'normaal'; G.dk = k; G.diff = DIFF[k]; try { localStorage.setItem('lion3d-diff', k); } catch (e) { } }
{ let k = 'normaal'; try { k = new URLSearchParams(location.search).get('d') || localStorage.getItem('lion3d-diff') || 'normaal'; } catch (e) { } G.dk = DIFF[k] ? k : 'normaal'; G.diff = DIFF[G.dk]; }
export function update(dt, inp, cam) {
  if (!G.started) { animate(G.player.A, dt, { speed: 0, mode: 'idle' }); place(G.player); }
  const p = G.player; G.clock = (G.clock || 0) + dt;
  const rest = p.act === 'rest' && !G.dead;
  const tscale = rest ? 7 : 1; G.tscale = tscale;
  G.time += (dt * tscale * 24) / DAYLEN;
  if (G.time >= 24) { G.time -= 24; G.day++; }
  const was = G.night; const e = Math.sin(((G.time - 6) / 12) * Math.PI);
  G.night = e < -0.05; if (was && !G.night && G.started) {
    emit('dawn', 'Dag ' + G.day); if (G.day > 1) goal('night');
    // jongen: kuddes groeien weer aan (niet waar de wildstand is uitgeput)
    for (const hd of G.herds) if (hd.members.length < hd.max && hd.members.length > 0 && (!G.hooks.regrow || G.hooks.regrow(hd))) { mkPrey(hd.kind, hd, hd.x + R() * 4, hd.z + R() * 4); if (hd.max >= 5 && !hd.dom && R() < 0.4) mkWeak(hd); }
  }
  updateSeason(G, dt, tscale, emit);
  G.heat = smooth((e - 0.8) / 0.18) * (1 - 0.8 * SE.rain);
  G.shade = false; if (G.heat > 0) for (const t of W.trees) { if (Math.abs(t.x - p.x) < 6 && Math.abs(t.z - p.z) < 6 && Math.hypot(t.x - p.x, t.z - p.z) < 4.6 * t.s) { G.shade = true; break; } }
  G.wind.ang += (Math.sin(G.time * 1.7 + G.day) * 0.02 + 0.004) * dt * tscale;
  G.wind.x = Math.cos(G.wind.ang); G.wind.z = Math.sin(G.wind.ang);
  if (G.grip) updateGrip(dt, inp);
  if (G.started) updatePlayer(dt, inp);
  if (G.hooks.update) G.hooks.update(dt, inp, tscale); else G.pointers.length = 0;
  // geur: je ruikt kuddes in de buurt, en van veel verder als de wind van hen naar jou waait
  let sb = null, sd = 1e9;
  for (const hd of G.herds) {
    if (!hd.members.length) { hd.known = false; continue; }
    const dx = p.x - hd.x, dz = p.z - hd.z, d = Math.hypot(dx, dz) || 1, up = (dx * G.wind.x + dz * G.wind.z) / d;
    hd.known = d < (up > 0.35 ? 700 : 330) * G.mod.scent || G.flags.scout > G.day - 1; if (hd.known && d < sd && !hd.dom) { sd = d; sb = hd; }
  }
  G.scent = sb;
  if (sb && sd > 40 && G.started && !G.dead) G.pointers.push({ x: sb.x, z: sb.z, prey: true, label: 'Geur: ' + SPECIES[sb.kind].pl });
  if (G.flags.alarmT > 0) G.flags.alarmT -= dt; if (G.deathT > 0) { G.deathT -= dt; if (G.deathT <= 0) G.deathBy = null; }
  for (const h of G.herds) updateHerd(h, dt);
  let st = 0;
  for (let i = G.prey.length - 1; i >= 0; i--) { const q = G.prey[i]; updatePrey(q, dt, cam); if (q.state !== 'down' && q.vis) st = Math.max(st, q.state === 'flee' || q.state === 'grip' ? 1 : q.alert); }
  G.stealth = st;
  if (G.slow > 0) G.slow -= dt; if (G.shake > 0) G.shake -= dt;
}
