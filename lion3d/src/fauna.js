// ===== overige dieren: gevaarlijke reuzen, krokodillen, luipaard, jachtluipaard, wilde honden, aaseters en gieren =====
import * as THREE from 'three';
import { makeAnimal, animate, SPECIES } from './animals.js';
import * as W from './world.js';
import { G, steer, emit, place, passable, takeDown, addHerd } from './game.js';
import { P, go, show } from './pride.js';
import { D } from './dynasty.js';
import { V } from './village.js';
import { SE } from './season.js';
import { denCount } from './den.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';

const R = rng(31337);
export const F = { brutes: [], crocs: [], cats: [], packs: [], vult: [], goats: null, hippoDay: 0, seen: {}, scene: null, leoNight: 0 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BR = {
  olifant: { warn: 26, charge: 17, sp: 10.5, dmg: 34, txt: 'De olifant klappert met zijn oren: ga uit de buurt' },
  neushoorn: { warn: 21, charge: 15, sp: 12.5, dmg: 30, txt: 'De neushoorn snuift en schraapt met zijn poot' },
  nijlpaard: { warn: 15, charge: 11, sp: 9, dmg: 36, txt: 'Het nijlpaard spert zijn bek open: blijf uit de buurt' },
};
const ent = (kind, seed, x, z, o) => { const A = makeAnimal(kind, seed); F.scene.add(A.root); A.root.visible = false; return { kind, A, S: A.S, x, z, y: 0, h: R() * TAU, speed: 0, st: 'roam', t: R() * 10, mode: 'idle', look: 0, tx: x, tz: z, home: { x, z }, state: 'come', vis: false, cd: 0, ...o }; };
function freeSpot(minD, pred) {
  for (let n = 0; n < 400; n++) {
    const x = (R() - 0.5) * (W.SIZE - 320), z = (R() - 0.5) * (W.SIZE - 320);
    if (W.heightAt(x, z) < 1.1 || W.rockAt(x, z) > 0.08 || W.blocked(x, z, 4)) continue;
    if (dist({ x, z }, W.spawn) < minD || dist({ x, z }, P.den) < minD || dist({ x, z }, V) < 170) continue;
    if (pred && !pred(x, z)) continue;
    return { x, z };
  }
  return { x: clamp(-W.spawn.x, -500, 500), z: clamp(-W.spawn.z, -500, 500) };
}
// een dier dat geen prooi was wordt een karkas waar je van kunt eten
export function makeCarcass(e, meat, wild) {
  const q = { kind: e.kind, S: e.S, A: e.A, herd: { members: [], x: e.x, z: e.z, flee: 0 }, x: e.x, z: e.z, h: e.h, y: 0, speed: 0, state: 'down', timer: wild ? 30 : 0, meat, vis: true, alert: 0, look: 0, zig: 0, ox: 0, oz: 0, wild: !!wild };
  e.A.root.visible = true; G.prey.push(q); G.carcasses.push(q); return q;
}
function mound(x, z, col) {
  const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 1 }));
  m.scale.set(3.2, 1.1, 2.8); m.castShadow = true; m.receiveShadow = true; g.add(m);
  const h = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x0a0806 })); h.scale.set(0.9, 0.7, 0.5); h.position.set(0, 0.35, 2.5); g.add(h);
  g.position.set(x, W.groundY(x, z) - 0.15, z); F.scene.add(g); return g;
}
function makeVulture() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x15120f, side: THREE.DoubleSide });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 5), mat); body.scale.set(0.5, 0.14, 0.16); g.add(body);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute([0.25, 0, 0, -0.25, 0, 0, -0.05, 0, 1.35, 0.25, 0, 0, -0.05, 0, 1.35, 0.3, 0, 1.2], 3));
  const wl = new THREE.Mesh(wg, mat), wr = new THREE.Mesh(wg, mat); wr.scale.z = -1; g.add(wl); g.add(wr);
  g.visible = false; F.scene.add(g); return { g, wl, wr, a: R() * TAU, r: 7 + R() * 5, hh: 13 + R() * 8, c: null };
}

export function initFauna(scene) {
  F.scene = scene; let seed = 2000;
  // olifanten: twee volwassen dieren en een kalf
  const eh = freeSpot(230);
  for (let i = 0; i < 2; i++) F.brutes.push(ent('olifant', seed++, eh.x + i * 9, eh.z + i * 5, { home: eh }));
  const calf = ent('olifant', seed++, eh.x + 4, eh.z - 5, { home: eh, calf: true, mother: F.brutes[0] }); calf.A.root.scale.setScalar(0.42); F.brutes.push(calf);
  for (let i = 0; i < 2; i++) { const s = freeSpot(200, (x, z) => dist({ x, z }, eh) > 250); F.brutes.push(ent('neushoorn', seed++, s.x, s.z, {})); }
  // nijlpaarden in de grootste drinkplaats die ver genoeg van de start ligt
  const holes = W.holes.filter(h => dist(h, W.spawn) > 200 && dist(h, P.den) > 120).sort((a, b) => b.r - a.r), hh = holes[0] || W.holes[0];
  if (hh) for (let i = 0; i < 3; i++) F.brutes.push(ent('nijlpaard', seed++, hh.x + Math.cos(i * 2.1) * hh.r * 0.35, hh.z + Math.sin(i * 2.1) * hh.r * 0.35, { home: { x: hh.x, z: hh.z, r: hh.r }, wx: Math.cos(i * 2.1) * hh.r * 0.35, wz: Math.sin(i * 2.1) * hh.r * 0.35 }));
  // krokodillen in de rivier
  for (let x = -520, n = 0; x < 540 && n < 5; x += 55) { const z = W.riverZ(x); if (W.heightAt(x, z) < -0.5 && dist({ x, z }, W.spawn) > 120) { F.crocs.push(ent('krokodil', seed++, x, z, { st: 'wait', wind: 0 })); n++; x += 170; } }
  // katten
  const lt = W.trees.filter(t => dist(t, P.den) > 170 && dist(t, W.spawn) > 170 && dist(t, V) > 200 && Math.abs(t.x) < 560 && Math.abs(t.z) < 560)[40] || W.trees[0];
  F.cats.push(ent('luipaard', seed++, lt.x + 2, lt.z + 2, { home: { x: lt.x + 2, z: lt.z + 2 }, st: 'idle' }));
  const cs = freeSpot(200); F.cats.push(ent('jachtluipaard', seed++, cs.x, cs.z, { home: cs, st: 'idle', t: 60 + R() * 60 }));
  // roedels met een eigen hol
  for (const [kind, n, col] of [['hond', 5, 0x7a6248], ['hyena', 3, 0x6e5c48]]) {
    const den = freeSpot(260, (x, z) => F.packs.every(p => dist(p.den, { x, z }) > 300) && dist({ x, z }, eh) > 150);
    const pk = { kind, den, mesh: mound(den.x, den.z, col), list: [], st: 'den', t: 40 + R() * 60, fear: 0, tgt: null, deadUntil: 0, seen: false, n, huntT: 200 + R() * 100, told: 0 };
    for (let i = 0; i < n; i++) pk.list.push(ent(kind, seed++, den.x + Math.cos(i * 1.3) * 5, den.z + Math.sin(i * 1.3) * 5, { home: den, i, st: 'idle', pack: pk }));
    F.packs.push(pk);
  }
  for (let i = 0; i < 6; i++) F.vult.push(makeVulture());
  // geiten bij het dorp
  F.goats = addHerd('geit', 5, V.kraal.x - 6, V.kraal.z + 6, { dom: true, timer: 1e9 });
}

export const fauTargets = () => {
  const out = [];
  for (const b of F.brutes) if (b.calf && b.st !== 'gone' && b.vis) out.push(b);
  for (const c of F.cats) if (c.vis && c.st !== 'flee') out.push(c);
  for (const pk of F.packs) if (pk.st !== 'den' && pk.st !== 'off') for (const m of pk.list) if (m.vis && m.st !== 'flee') out.push(m);
  return out;
};
const helpers = (e) => (P.owned ? P.lions.filter(l => !l.child && dist(l, e) < 35).length : 0);
export function fauLeapHit(p, fx, fz) {
  const near = (e, r = 1.6) => Math.hypot(e.x - fx, e.z - fz) < r;
  for (const b of F.brutes) if (b.calf && b.st !== 'gone' && near(b, 1.9)) {
    const m = b.mother, h = helpers(b); p.lock = 0.4; G.shake = 0.4;
    if (R() < 0.22 + 0.3 * h) { b.st = 'gone'; makeCarcass(b, 150); G.kills++; p.kills++; emit('kill', 'Olifantenkalf gevangen', { kind: 'olifant', x: b.x, z: b.z, q: b, help: h, big: true }); }
    else emit('miss', 'Het kalf rukt zich los');
    for (const o of F.brutes) if (o.kind === 'olifant' && !o.calf) { o.st = 'charge'; o.t = 6; o.rage = 2; } emit('brute', 'De olifanten zijn razend', { kind: 'olifant' });
    return true;
  }
  for (const c of F.cats) if (c.vis && c.st !== 'flee' && near(c)) { c.st = 'flee'; c.t = 30; p.lock = 0.3; G.shake = 0.35; emit('predhit', c.S.name + ' verjaagd', { kind: c.kind }); return true; }
  for (const pk of F.packs) if (pk.st !== 'den' && pk.st !== 'off') for (const m of pk.list) if (m.vis && m.st !== 'flee' && near(m)) {
    m.st = 'flee'; pk.fear += 0.4; p.lock = 0.3; G.shake = 0.35; emit('hyhit', m.S.name + ' geraakt'); return true;
  }
  return false;
}
// E bij een verlaten hol: vernietigen
export function fauAct(p, inp) {
  for (const pk of F.packs) {
    if (pk.st === 'off' || dist(pk.den, p) > 6) continue;
    const home = pk.list.filter(m => m.st !== 'flee' && dist(m, pk.den) < 40).length;
    if (home && pk.fear < 1) return false;
    G.hint = ['E', 'Vernietig het hol van de ' + SPECIES[pk.kind].pl];
    if (inp.actPressed) {
      pk.st = 'off'; pk.deadUntil = G.day + 4; pk.mesh.scale.y = 0.35; p.lock = 2.2; G.shake = 0.4; for (const m of pk.list) { m.A.root.visible = false; m.vis = false; }
      if (pk.kind === 'hyena') G.flags.hyQuiet = G.day + 4;
      emit('denkill', 'Het hol is vernietigd: de ' + SPECIES[pk.kind].pl + ' blijven een dag of vier weg', { kind: pk.kind });
    }
    return true;
  }
  return false;
}

function vis(e, dt, dy = 0, r = 330) {
  const v = dist(e, G.player) < r; if (e.A.root.visible !== v) e.A.root.visible = v; e.vis = v;
  if (v) { place(e, dy); animate(e.A, dt, { speed: e.speed, mode: e.mode, lookYaw: e.look }); }
  return v;
}
function hurt(dmg, by, vx, vz) { const p = G.player; p.health -= dmg; G.deathBy = 'Je leeuw is gedood door ' + by; G.deathT = 3; p.vx += vx; p.vz += vz; G.shake = 0.6; emit('hurt', 'Je wordt geraakt'); }

function updateBrute(b, dt, inp) {
  const p = G.player, B = BR[b.kind], dp = dist(b, p); b.cd -= dt; b.look = 0;
  if (b.st === 'gone') return;
  if (b.calf) {
    const m = b.mother, tx = m.x - Math.cos(m.h) * 4 + 2, tz = m.z - Math.sin(m.h) * 4 + 2, d = Math.hypot(tx - b.x, tz - b.z);
    if (d > 2.5) { steer(b, Math.atan2(tz - b.z, tx - b.x), Math.min(9, d * 1.2), dt, 4); b.mode = 'move'; } else { b.speed = lerp(b.speed, 0, Math.min(1, dt * 5)); b.mode = 'idle'; }
    vis(b, dt); return;
  }
  const hippo = b.kind === 'nijlpaard', inWater = hippo && !G.night && b.st === 'roam';
  if (b.st === 'roam') {
    b.t -= dt;
    if (inWater) { b.tx = b.home.x + b.wx; b.tz = b.home.z + b.wz; }
    else if (b.t <= 0) { b.t = 25 + R() * 50; const a = R() * TAU, r = (hippo ? b.home.r + 15 : 20) + R() * 60; const x = b.home.x + Math.cos(a) * r, z = b.home.z + Math.sin(a) * r; if (W.heightAt(x, z) > 0.9 && Math.abs(x) < W.HALF - 120 && Math.abs(z) < W.HALF - 120 && !(G.home && Math.hypot(x - G.home.x, z - G.home.z) < 110)) { b.tx = x; b.tz = z; } }
    const d = Math.hypot(b.tx - b.x, b.tz - b.z);
    if (d > 2) { steer(b, Math.atan2(b.tz - b.z, b.tx - b.x), b.S.walk, dt, 2); b.mode = 'move'; } else { b.speed = lerp(b.speed, 0, Math.min(1, dt * 4)); b.mode = inWater || b.kind === 'olifant' ? 'idle' : 'graze'; }
    const wr = B.warn * (p.stalk ? 0.6 : 1);
    if (dp < wr && !G.dead && G.started && b.cd <= 0) { b.st = 'warn'; b.t = 3.2; if (!(G.flags.bruteT > 0) && !(b.toldT > G.clock)) { G.flags.bruteT = 12; b.toldT = G.clock + 90; emit('brute', B.txt, { kind: b.kind }); } }
  } else if (b.st === 'warn') {
    b.speed = lerp(b.speed, 0, Math.min(1, dt * 6)); b.mode = 'alert'; b.h += angDiff(b.h, Math.atan2(p.z - b.z, p.x - b.x)) * Math.min(1, dt * 3); b.t -= dt;
    G.marks.push({ x: b.x, y: b.y + b.S.sh + 1.2, z: b.z, text: '!', hot: true });
    if (dp > B.warn + 8) { b.st = 'roam'; b.cd = 4; } else if (b.t <= 0) { if (dp < B.charge + 4) { b.st = 'charge'; b.t = 4.5; } else { b.st = 'roam'; b.cd = 3; } }
  } else if (b.st === 'charge') {
    b.t -= dt; b.mode = 'move';
    const th = Math.atan2(p.z - b.z, p.x - b.x); b.h += clamp(angDiff(b.h, th), -1.5 * dt, 1.5 * dt);
    b.speed = lerp(b.speed, B.sp * (b.rage ? 1.12 : 1), Math.min(1, dt * 2.2)); b.x += Math.cos(b.h) * b.speed * dt; b.z += Math.sin(b.h) * b.speed * dt;
    G.marks.push({ x: b.x, y: b.y + b.S.sh + 1.2, z: b.z, text: '!', hot: true });
    if (dp < 1.6 + b.S.chestW * 2 && !p.leap && !G.dead) { hurt(B.dmg, 'een ' + b.S.name.toLowerCase(), Math.cos(b.h) * 14, Math.sin(b.h) * 14); emit('trample', 'Omvergelopen door ' + (b.kind === 'nijlpaard' ? 'het ' : 'de ') + b.S.name.toLowerCase(), { kind: b.kind }); b.st = 'cool'; b.t = 7; }
    else if (b.t <= 0 || dp > 60) { if (b.rage > 1 && dp < 45) { b.rage--; b.t = 4; } else { b.st = 'cool'; b.t = 6; b.rage = 0; } }
  } else {
    b.t -= dt; const d = go(b, b.home.x, b.home.z, b.S.walk * 1.6, dt, 2); b.mode = 'move'; if (b.t <= 0 || d < 8) { b.st = 'roam'; b.cd = 5; b.t = 0; }
  }
  const wet = hippo && W.heightAt(b.x, b.z) < -0.3;
  if (vis(b, dt, wet ? -0.35 : 0, 230) && dp < 60 && b.st === 'roam' && !wet) G.marks.push({ x: b.x, y: b.y + b.S.sh + 0.9, z: b.z, text: b.S.name, hot: false });
}

function updateCroc(c, dt) {
  const p = G.player, dp = dist(c, p), pw = p.inWater || W.heightAt(p.x, p.z) < 0.15; c.cd -= dt; c.mode = 'idle';
  if (c.wind > 0) {
    c.wind -= dt; c.h += angDiff(c.h, Math.atan2(p.z - c.z, p.x - c.x)) * Math.min(1, dt * 8); G.marks.push({ x: c.x, y: 1.4, z: c.z, text: '!', hot: true });
    if (c.wind <= 0) { c.cd = 7; c.x += Math.cos(c.h) * 1.6; c.z += Math.sin(c.h) * 1.6; if (dist(c, p) < 2.9 && !p.leap && !G.dead) { hurt(22, 'een krokodil', -Math.cos(c.h) * 3, -Math.sin(c.h) * 3); emit('trample', 'Een krokodil bijt toe', { kind: 'krokodil' }); } }
  } else if (dp < 22 && pw && !G.dead) {
    if (!c.told) { c.told = true; emit('brute', 'Krokodil in het water: steek ergens anders over', { kind: 'krokodil' }); }
    const th = Math.atan2(p.z - c.z, p.x - c.x); c.h += angDiff(c.h, th) * Math.min(1, dt * 3);
    const nx = c.x + Math.cos(c.h) * 3.6 * dt, nz = c.z + Math.sin(c.h) * 3.6 * dt; if (W.heightAt(nx, nz) < 0.1) { c.x = nx; c.z = nz; c.speed = 3.6; } else c.speed = 0;
    if (dp < 3 && c.cd <= 0) c.wind = 0.65;
  } else {
    c.speed = 0; if (dp > 60) c.told = false;
    if (dist(c, c.home) > 3 && dp > 30) { const th = Math.atan2(c.home.z - c.z, c.home.x - c.x); c.h += angDiff(c.h, th) * Math.min(1, dt * 2); c.x += Math.cos(c.h) * 1.5 * dt; c.z += Math.sin(c.h) * 1.5 * dt; c.speed = 1.5; }
  }
  const deep = W.heightAt(c.x, c.z) < -0.25;
  if (vis(c, dt, deep ? 0.42 : 0, 150) && dp < 30) G.marks.push({ x: c.x, y: 1.1, z: c.z, text: 'Krokodil', hot: true });
}

function smallUnguarded(c, own) {
  const p = G.player;
  return c.meat > 10 && c.timer > 25 && !c.gift && !c.taken && c !== p.drag && dist(c, p) > 45 && !P.lions.some(l => dist(l, c) < 25) && (!own || true);
}
function updateLeopard(c, dt) {
  const p = G.player, dp = dist(c, p); c.t -= dt; c.look = 0;
  if (c.st === 'flee') { const d = go(c, c.home.x, c.home.z, 12, dt, 4); c.mode = 'move'; if (d < 3 || c.t <= 0) { c.st = 'idle'; c.t = 90; } }
  else if (c.st === 'steal') {
    const k = c.tgt; if (!k || k.meat <= 0 || !G.carcasses.includes(k)) { c.st = 'idle'; c.t = 30; }
    else { const d = go(c, k.x, k.z, 6, dt, 4); c.mode = d < 12 ? 'stalk' : 'move';
      if (dp < 14 || P.lions.some(l => dist(l, c) < 12)) { c.st = 'flee'; c.t = 30; emit('predhit', 'Je jaagt een luipaard weg bij je prooi', { kind: 'luipaard' }); }
      else if (d < 2) { k.meat = 0; k.taken = true; c.st = 'flee'; c.t = 40; emit('thief', 'Een luipaard heeft je ' + k.S.name.toLowerCase() + ' een boom in gesleept'); } }
  } else if (c.st === 'cubs') {
    const d = go(c, P.den.x, P.den.z, 5.5, dt, 4); c.mode = d < 40 ? 'stalk' : 'move';
    if (d < 9 || dp < 16) {
      const guard = denCount('oppas') + denCount('wachter') > 0 || dp < 28;
      if (guard || !D.cubs.length) emit('predhit', dp < 28 ? 'Je verjaagt een luipaard bij het hol' : 'Je troep verjaagt een luipaard bij de welpen', { kind: 'luipaard', quiet: dp >= 28 });
      else { const cub = D.cubs[0]; cub.hp -= 70; emit('raid', 'Een luipaard heeft ' + cub.name + ' gegrepen: het hol was onbewaakt'); }
      c.st = 'flee'; c.t = 60;
    }
  } else {
    // rusten bij zijn boom, 's nachts rondsluipen
    const d = dist(c, c.home); if (d > 3 && !G.night) { go(c, c.home.x, c.home.z, 3, dt, 3); c.mode = 'move'; } else { c.speed = lerp(c.speed, 0, Math.min(1, dt * 5)); c.mode = G.night ? 'idle' : 'rest'; }
    if (c.t <= 0) {
      c.t = 6; let best = null, bd = 260;
      for (const k of G.carcasses) if ((k.S.meat || 99) <= 62 && smallUnguarded(k)) { const dd = dist(k, c); if (dd < bd) { bd = dd; best = k; } }
      if (best) { c.st = 'steal'; c.tgt = best; }
      else if (G.night && P.owned && G.chapter >= 5 && D.cubs.length && F.leoNight !== G.day) { F.leoNight = G.day; if (R() < 0.4) c.st = 'cubs'; }
    }
  }
  if (vis(c, dt) && dp < 45 && c.st !== 'flee') G.marks.push({ x: c.x, y: c.y + 1.5, z: c.z, text: 'Luipaard', hot: c.st !== 'idle' });
}
function updateCheetah(c, dt) {
  const p = G.player, dp = dist(c, p); c.t -= dt; c.look = 0;
  if (c.st === 'flee') { steer(c, Math.atan2(c.z - p.z, c.x - p.x), 15, dt, 4); c.mode = 'move'; if (c.t <= 0 || dp > 120) { c.st = 'idle'; c.t = 120 + R() * 120; c.home = { x: c.x, z: c.z }; } }
  else if (c.st === 'eat') {
    const k = c.tgt; c.speed = 0; c.mode = 'eat';
    if (!k || k.meat <= 0) { c.st = 'idle'; c.t = 200 + R() * 150; }
    else { k.meat -= 0.35 * dt; c.h += angDiff(c.h, Math.atan2(k.z - c.z, k.x - c.x)) * Math.min(1, dt * 4);
      if (dp < 20 || P.lions.some(l => dist(l, c) < 14)) { c.st = 'flee'; c.t = 25; k.stolen = true; emit('scav', 'Het jachtluipaard laat zijn prooi voor je achter', { kind: k.kind }); } }
  } else if (c.st === 'hunt') {
    const h = c.tgt, q = c.q && c.q.state !== 'down' && h.members.includes(c.q) ? c.q : h.members[0];
    if (!q) { c.st = 'idle'; c.t = 60; }
    else {
      c.q = q; const d = dist(q, c);
      if (c.run) { c.run -= dt; steer(c, Math.atan2(q.z + Math.sin(q.h) * q.speed * 0.4 - c.z, q.x + Math.cos(q.h) * q.speed * 0.4 - c.x), 22, dt, 5); c.mode = 'move'; if (q.state !== 'flee') { q.state = 'flee'; q.delay = 0; q.alert = 1; h.flee = 8; for (const m of h.members) if (m.state !== 'flee') { m.state = 'flee'; m.delay = R() * 0.4; m.alert = 1; } }
        if (d < 1.8) { if (R() < 0.65) { takeDown(q); q.wild = true; q.timer = 30; c.st = 'eat'; c.tgt = q; c.run = 0; if (dp < 160) emit('info', 'Een jachtluipaard slaat een ' + q.S.name.toLowerCase()); } else { c.st = 'idle'; c.t = 90; c.run = 0; } }
        else if (c.run <= 0) { c.st = 'idle'; c.t = 100; c.run = 0; } }
      else { go(c, q.x, q.z, d > 60 ? 6 : 2, dt, 4); c.mode = d > 60 ? 'move' : 'stalk'; if (d < 24) c.run = 6; else if (c.t < -90) { c.st = 'idle'; c.t = 60; } }
    }
  } else {
    const d = dist(c, c.home); if (d > 4) { go(c, c.home.x, c.home.z, 2.5, dt, 3); c.mode = 'move'; } else { c.speed = lerp(c.speed, 0, Math.min(1, dt * 5)); c.mode = G.heat > 0.3 ? 'rest' : 'idle'; }
    if (c.t <= 0 && !G.night) { let best = null, bd = 380; for (const h of G.herds) if ((h.kind === 'gazelle' || h.kind === 'impala') && h.members.length > 3) { const dd = dist(h, c); if (dd < bd) { bd = dd; best = h; } } if (best) { c.st = 'hunt'; c.tgt = best; c.q = null; c.run = 0; c.t = 0; } else c.t = 60; }
    if (dp < 14 && !G.dead) { c.st = 'flee'; c.t = 12; }
  }
  if (vis(c, dt) && dp < 55) G.marks.push({ x: c.x, y: c.y + 1.5, z: c.z, text: 'Jachtluipaard', hot: false });
}

function updatePack(pk, dt, inp) {
  const p = G.player, n = pk.list.length, name = SPECIES[pk.kind].pl, dog = pk.kind === 'hond', dden = dist(pk.den, p);
  if (pk.st === 'off') { if (G.day >= pk.deadUntil) { pk.st = 'den'; pk.t = 120; pk.fear = 0; pk.mesh.scale.y = 1; for (const m of pk.list) { m.x = pk.den.x + Math.cos(m.i) * 5; m.z = pk.den.z + Math.sin(m.i) * 5; m.st = 'idle'; } emit('info', 'De ' + name + ' zijn terug en graven een nieuw hol'); } return; }
  if (!pk.seen && dden < 60) { pk.seen = true; emit('info', 'Je vindt het hol van de ' + name + '. Verjaag ze en vernietig het met E'); }
  pk.t -= dt; pk.fear = Math.max(0, pk.fear - dt * 0.03);
  let c = pk.tgt; const lead = pk.list[0];
  if (inp.roarPressed && dist(lead, p) < 40 && pk.st !== 'den' && pk.st !== 'flee') pk.fear += 0.42 * G.mod.roar;
  const active = dog ? !G.night : G.night || G.time > 17 || G.time < 7;
  if (pk.st === 'den') {
    if (pk.t <= 0) {
      pk.t = 6; let best = null, bd = active ? 330 : 120;
      for (const k of G.carcasses) if (k.meat > 12 && k.timer > 20 && !k.gift && k !== p.drag && dist(k, P.den) > 30) { const d = dist(k, pk.den); if (d < bd) { bd = d; best = k; } }
      if (best) { pk.st = 'go'; pk.tgt = best; pk.fear = 0; pk.wait = 0; }
      else if (dog && active) { pk.huntT -= 6; if (pk.huntT <= 0) { pk.huntT = 260 + R() * 160; let hb = null, hd = 320; for (const h of G.herds) if (!h.dom && h.members.length > 4 && !SPECIES[h.kind].need && h.kind !== 'baviaan') { const d = dist(h, pk.den); if (d < hd && dist(h, p) > 80) { hd = d; hb = h; } } if (hb) { pk.st = 'hunt'; pk.tgt = hb; pk.wait = 0; } } }
    }
    // het hol verdedigen
    if (dden < 20 && !G.dead && pk.fear < 1) { pk.st = 'harass'; pk.tgt = null; pk.defend = true; if (pk.told !== G.day) { pk.told = G.day; emit('pack', 'De ' + name + ' verdedigen hun hol. Brul (R) of spring om ze te verjagen', { kind: pk.kind }); } }
  } else if (pk.st === 'hunt') {
    const h = pk.tgt, d = dist(lead, h); pk.wait += dt;
    if (d < 22 || pk.wait > 120) { const q = h.members[h.members.length - 1]; if (q && R() < 0.55 && d < 22) { for (const m of h.members) { m.state = 'flee'; m.delay = R() * 0.4; m.alert = 1; } h.flee = 8; takeDown(q); q.wild = true; q.timer = 25; pk.st = 'go'; pk.tgt = q; pk.wait = 0; } else { pk.st = 'home'; } }
  } else if (pk.st === 'go' || pk.st === 'lurk' || pk.st === 'eat') {
    if (!c || c.meat <= 0 || !G.carcasses.includes(c)) { pk.st = 'home'; }
    else {
      const dl = dist(lead, c), dpc = dist(p, c), lions = P.owned ? P.lions.filter(l => !l.child && dist(l, c) < 30).length : 0, str = lions + (dpc < 30 && !G.dead ? 1.5 : 0);
      if (pk.st === 'go' && dl < 26) { pk.st = str >= n * 0.6 ? 'lurk' : dpc < 30 && !G.dead ? 'harass' : 'eat'; pk.wait = 0; if (dpc < 60 && pk.told !== G.day) { pk.told = G.day; emit('pack', pk.st === 'lurk' ? 'De ' + name + ' loeren op je prooi, maar durven niet dichterbij' : pk.st === 'harass' ? 'De ' + name + ' willen je prooi: brul (R) of spring om ze te verjagen' : 'De ' + name + ' vreten van een prooi', { kind: pk.kind }); } }
      else if (pk.st === 'lurk') { pk.wait += dt; if (str < n * 0.6) pk.st = dpc < 30 && !G.dead ? 'harass' : 'eat'; else if (pk.wait > 28) pk.st = 'home'; }
      else if (pk.st === 'eat') { if (pk.list.some(m => dist(m, c) < 3)) c.meat -= 0.55 * n * dt; if (str >= n * 0.6) pk.st = 'lurk'; else if (dpc < 24 && !G.dead) pk.st = 'harass'; }
    }
  } else if (pk.st === 'harass') {
    if (c && c.meat > 0 && pk.list.some(m => dist(m, c) < 3)) c.meat -= 0.3 * n * dt;
    const far = dist(lead, p) > 55; if (G.dead || (far && !pk.defend) || (pk.defend && dden > 45) || (c && c.meat <= 0 && !pk.defend)) { pk.st = pk.defend ? 'den' : 'home'; pk.defend = false; pk.t = 8; }
    if (P.owned && P.lions.filter(l => !l.child && dist(l, p) < 25).length >= n * 0.6) pk.fear += dt * 0.35;
  } else if (pk.st === 'home' || pk.st === 'flee') {
    if (dist(lead, pk.den) < 12 || pk.list.every(m => dist(m, pk.den) < 25)) { pk.st = 'den'; pk.t = pk.st === 'flee' ? 150 : 60; pk.t = 90; pk.tgt = null; pk.defend = false; for (const m of pk.list) m.st = 'idle'; }
  }
  if (pk.fear >= 1 && pk.st !== 'flee' && pk.st !== 'den') { pk.st = 'flee'; pk.fear = 3; pk.defend = false; for (const m of pk.list) m.st = 'idle'; emit('predhit', 'De ' + name + ' druipen af', { kind: pk.kind, pack: true }); }
  // leden
  c = pk.tgt; if ((pk.st === 'go' || pk.st === 'lurk' || pk.st === 'eat' || pk.st === 'hunt') && !c) pk.st = 'home';
  for (const m of pk.list) {
    const dp = dist(m, p); m.cd -= dt; m.look = 0; let tx = pk.den.x + Math.cos(m.i * 1.3) * 5, tz = pk.den.z + Math.sin(m.i * 1.3) * 5, sp = 2;
    if (m.st === 'flee' || pk.st === 'flee') { sp = 11; if (m.st === 'flee' && dist(m, pk.den) < 15 && pk.st !== 'flee') m.st = 'idle'; }
    else if (pk.st === 'hunt') { tx = pk.tgt.x + Math.cos(m.i) * 6; tz = pk.tgt.z + Math.sin(m.i) * 6; sp = 7.5; }
    else if (pk.st === 'go') { tx = c.x + Math.cos(m.i * 1.3) * 3; tz = c.z + Math.sin(m.i * 1.3) * 3; sp = 7; }
    else if (pk.st === 'lurk') { const a = Math.atan2(m.z - c.z, m.x - c.x) + 0.25; tx = c.x + Math.cos(a) * 22; tz = c.z + Math.sin(a) * 22; sp = 2.2; }
    else if (pk.st === 'eat') { tx = c.x + Math.cos(m.i * 1.3) * 1.6; tz = c.z + Math.sin(m.i * 1.3) * 1.6; sp = 5; }
    else if (pk.st === 'harass') {
      const eater = c && c.meat > 0 && m.i >= 3 - 1 + (dog ? 1 : 0) && dist(p, c) > 4;
      if (eater) { tx = c.x + Math.cos(m.i * 1.3) * 1.6; tz = c.z + Math.sin(m.i * 1.3) * 1.6; sp = 5; }
      else { const a = G.time * 40 + m.i * TAU / n, r = m.cd > 0.8 ? 6 : 1.2; tx = p.x + Math.cos(a) * r; tz = p.z + Math.sin(a) * r; sp = 8.5;
        if (dp < 1.8 && m.cd <= 0 && !p.leap && !G.dead) { m.cd = 2.8 + R() * 1.6; p.health -= dog ? 3 : 5; G.deathBy = 'Je leeuw is gedood door ' + name; G.deathT = 3; G.shake = 0.25; emit('hurt', ''); } }
    } else if (pk.st === 'home') sp = 6;
    const d = Math.hypot(tx - m.x, tz - m.z);
    if (d > 1.2) { steer(m, Math.atan2(tz - m.z, tx - m.x), Math.min(sp, d * 1.5 + 1), dt, 5); m.mode = 'move'; } else { m.speed = lerp(m.speed, 0, Math.min(1, dt * 6)); m.mode = pk.st === 'eat' ? 'eat' : pk.st === 'den' && (dog ? G.heat > 0.3 || G.night : !G.night) ? 'rest' : 'idle'; if (c && pk.st !== 'den') m.h += angDiff(m.h, Math.atan2(c.z - m.z, c.x - m.x)) * Math.min(1, dt * 4); }
    if (vis(m, dt) && dp < 45 && pk.st !== 'den' && m.st !== 'flee' && pk.st !== 'flee') G.marks.push({ x: m.x, y: m.y + 1.5, z: m.z, text: m.i === 0 ? m.S.name : '', hot: pk.st === 'harass' });
  }
}

function updateVultures(dt) {
  const p = G.player, cs = G.carcasses.filter(c => c.meat > 0 && c.timer > 25).slice(0, 2);
  F.vult.forEach((v, i) => {
    const c = cs.length ? cs[i % cs.length] : null;
    if (!c || dist(c, p) > 500) { v.g.visible = false; return; }
    v.a += dt * (0.32 + (i % 3) * 0.05); const x = c.x + Math.cos(v.a) * v.r, z = c.z + Math.sin(v.a) * v.r;
    v.g.visible = true; v.g.position.set(x, W.groundY(c.x, c.z) + v.hh + Math.sin(v.a * 0.7) * 1.5, z); v.g.rotation.y = -v.a - Math.PI / 2; v.g.rotation.z = 0.25;
    const f = Math.sin(v.a * 9 + i) * 0.12; v.wl.rotation.x = f; v.wr.rotation.x = -f; v.g.scale.setScalar(1.5);
  });
  // gieren en bederf: onbewaakt vlees raakt op; aas dat niet van jou is wijst zich aan
  for (const c of cs) {
    const dp = dist(c, p);
    if (c.timer > 120 && dp > 40 && !P.lions.some(l => dist(l, c) < 30)) c.meat -= 0.2 * dt;
    if (c.wild && !c.eaten && dp > 50 && dp < 450 && G.pointers.length < 3) G.pointers.push({ x: c.x, z: c.z, label: 'Gieren: aas' });
  }
}

export function updateFauna(dt, inp, tscale) {
  if (G.flags.bruteT > 0) G.flags.bruteT -= dt;
  for (const b of F.brutes) updateBrute(b, dt, inp);
  for (const c of F.crocs) updateCroc(c, dt);
  updateLeopard(F.cats[0], dt); updateCheetah(F.cats[1], dt);
  for (const pk of F.packs) updatePack(pk, dt, inp);
  updateVultures(dt);
  // geiten lopen met het vee mee
  if (F.goats) { F.goats.tx = V.herd.tx - 9; F.goats.tz = V.herd.tz + 7; F.goats.timer = 1e9; }
  // strenge droogte: een nijlpaard bezwijkt bij een drooggevallen poel
  if (SE.severe && SE.yd > 4.2 && F.hippoDay !== G.day && !F.hippoYear) {
    F.hippoYear = true; F.hippoDay = G.day; const h = W.holes.slice().sort((a, b) => dist(a, G.player) - dist(b, G.player))[1] || W.holes[0];
    if (h) { const e = ent('nijlpaard', 2900 + G.day, h.x + h.r + 4, h.z, {}); if (W.heightAt(e.x, e.z) < 0.6) { e.x = h.x - h.r - 4; } makeCarcass(e, 320, true); emit('info', 'Gieren cirkelen in de verte: de droogte heeft een nijlpaard geveld'); }
  }
  if (!SE.severe) F.hippoYear = false;
}
export function saveFauna() { return { packs: F.packs.map(p => ({ off: p.st === 'off', until: p.deadUntil, seen: p.seen })), calf: F.brutes.find(b => b.calf)?.st === 'gone' }; }
export function loadFauna(s) {
  if (!s) return;
  (s.packs || []).forEach((o, i) => { const p = F.packs[i]; if (!p) return; p.seen = !!o.seen; if (o.off) { p.st = 'off'; p.deadUntil = o.until; p.mesh.scale.y = 0.35; } });
  if (s.calf) { const c = F.brutes.find(b => b.calf); if (c) c.st = 'gone'; }
}
