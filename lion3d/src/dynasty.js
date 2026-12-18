// ===== dynastie: welpen, opgroeien, hyena's bij het hol, opvolging =====
import { denCount, denLog } from './den.js';
import { makeAnimal, animate } from './animals.js';
import * as W from './world.js';
import { G, steer, emit, goal, passable, place } from './game.js';
import { P, go, idleAtDen, show } from './pride.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';

const R = rng(6161);
export const D = { cubs: [], hy: [], gen: 1, litterT: 20, raidT: 0, raid: false, growDays: 3, scene: null, night: false, seed: 500, born: 0 };
const FEM = ['Nia', 'Zawadi', 'Amara', 'Jamila', 'Subira', 'Rehema', 'Dalila', 'Hasina'], MALE = ['Jabari', 'Tendai', 'Chane', 'Azizi', 'Bakari', 'Sefu'];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const sizeOf = (c) => c.age < 1 ? lerp(0.36, 0.9, clamp(c.age, 0, 1)) : (c.male ? 0.94 : 1);
export const young = () => P.lions.filter(l => l.child);

function mkCub(name, male, age, hp = 100) {
  const kind = male && age >= 1 ? 'leeuw' : 'leeuwin', A = makeAnimal(kind, D.seed++); D.scene.add(A.root);
  const a = R() * TAU, c = { kind, A, S: A.S, x: P.den.x + Math.cos(a) * 3, z: P.den.z + Math.sin(a) * 3, y: 0, h: R() * TAU, speed: 0, st: 'rest', timer: 2 + R() * 6, hp, maxhp: 100, mode: 'rest', look: 0, tired: 0, cd: 0, i: 0, name, title: '', tx: 0, tz: 0, child: true, male, age };
  A.root.scale.setScalar(sizeOf(c)); return c;
}
// een naam die geen levende leeuw of welp al draagt
function freeName(list, k) { const used = new Set(P.lions.concat(D.cubs).map(l => l.name)); for (let n = 0; n < list.length; n++) { const c = list[(k + n) % list.length]; if (!used.has(c)) return c; } return list[k % list.length]; }
function litter() {
  const n = 2 + (R() < 0.5 ? 1 : 0), mother = P.lions.find(l => !l.child) || P.lions[0];
  for (let i = 0; i < n; i++) { const male = i === 0 ? D.born % 2 === 0 : R() < 0.4; D.cubs.push(mkCub(freeName(male ? MALE : FEM, D.born + i), male, 0)); }
  D.born += n; emit('litter', (mother ? mother.name : 'Een leeuwin') + ' heeft ' + n + ' welpen gekregen');
}
// een jongeling loopt mee met de troep (zelfde gedrag als een leeuwin)
function promote(c) { D.cubs.splice(D.cubs.indexOf(c), 1); c.i = P.lions.length + 1; c.st = 'follow'; P.lions.push(c); emit('info', c.name + ' is nu jongeling en loopt mee met de troep'); goal('cubs'); }
function grownUp(c) {
  c.age = 1; if (G.hooks.grown) G.hooks.grown(c);
  if (c.male) {
    if (P.lions.some(l => l.heir)) { remove(c); if (G.hooks.prince) { G.hooks.prince(c.name, c.bastard); emit('info', c.name + ' is volwassen: hij is nu prins van je troep'); } else emit('info', c.name + ' is volwassen en trekt weg als zwerver'); return; }
    const A = makeAnimal('leeuw', D.seed++); D.scene.remove(c.A.root); D.scene.add(A.root); c.A = A; c.S = A.S; c.kind = 'leeuw'; c.heir = true; c.child = false;
    emit('heir', c.name + ' is volwassen: je erfgenaam'); goal('heir');
  } else { emit('info', c.name + ' is volwassen en jaagt nu mee als leeuwin'); c.child = false; goal('heir'); }
  c.A.root.scale.setScalar(sizeOf(c));
}
export function removeLion(c) { remove(c); }
function remove(c) { D.scene.remove(c.A.root); let k = P.lions.indexOf(c); if (k >= 0) { P.lions.splice(k, 1); P.lions.forEach((l, n) => { l.i = n + 1; }); } k = D.cubs.indexOf(c); if (k >= 0) D.cubs.splice(k, 1); }

export function initDynasty(scene) {
  D.scene = scene;
  for (let i = 0; i < 3; i++) { const A = makeAnimal('hyena', 700 + i); scene.add(A.root); A.root.visible = false; D.hy.push({ kind: 'hyena', A, S: A.S, x: 0, z: 0, y: 0, h: 0, speed: 0, st: 'off', mode: 'idle', look: 0, fear: 0, t: 0, state: 'come', vis: false, tgt: null, i }); }
  G.hooks.succeed = succeed;
}
export const dynTargets = () => D.hy.filter(h => h.st === 'come' || h.st === 'harass');
export function dynLeapHit(p, fx, fz) {
  for (const h of dynTargets()) if (Math.hypot(h.x - fx, h.z - fz) < 1.5) { h.st = 'flee'; h.fear = 1; G.shake = 0.35; p.lock = 0.3; for (const o of D.hy) o.fear += 0.6; emit('hyhit', 'Hyena verjaagd'); return true; }
  return false;
}
// sterf je met een erfgenaam, dan speel je verder als je zoon
function succeed(abd) {
  const h = P.lions.find(l => l.heir) || P.lions.find(l => l.child && l.male && l.age >= 0.5); if (!h) return false;
  const p = G.player; p.x = h.x; p.z = h.z; p.h = h.h; p.health = 100; p.hunger = 70; p.thirst = 70; p.stamina = 100; p.act = null; p.leap = null; p.vx = p.vz = 0; p.stalk = false;
  remove(h); D.gen++; P.duel = null; P.band = Math.max(20, P.band - 10);
  emit('succeed', h.name + ' neemt de troep over', { gen: D.gen, name: h.name, trait: h.trait, abd: !!abd }); return true;
}

export function updateDynasty(dt, inp, tscale) {
  const p = G.player, on = P.owned && G.chapter >= 5 && !G.dead;
  // ---------- welpen bij het hol ----------
  const dAge = dt * tscale / (720 * D.growDays) * G.mod.cub * (G.flags.cubFood > 1 ? 1.15 : 1);
  for (let n = D.cubs.length - 1; n >= 0; n--) {
    const c = D.cubs[n]; c.age += dAge;
    if (P.food < 22) c.hp -= dt * tscale * 0.25; else c.hp = Math.min(100, c.hp + dt * (denCount('oppas') ? 1.2 : 0.5) * (G.flags.cubFood || 1));
    if (c.hp <= 0) { remove(c); denLog('lost'); emit('cubdead', c.name + ' heeft het niet gehaald'); P.band = Math.max(0, P.band - 8); continue; }
    c.A.root.scale.setScalar(sizeOf(c));
    if (c.age >= 0.5) { promote(c); continue; }
    // spelen rond het hol
    c.timer -= dt; const hy = D.hy.find(h => (h.st === 'harass' || h.st === 'come') && dist(h, c) < 14);
    if (hy) { steer(c, Math.atan2(c.z - hy.z, c.x - hy.x), 5, dt, 6); c.mode = 'move'; if (dist(c, P.den) > 22) { c.x = lerp(c.x, P.den.x, 0.02); c.z = lerp(c.z, P.den.z, 0.02); } }
    else if (c.st === 'play') { if (go(c, c.tx, c.tz, 4.2, dt, 7) < 0.8 || c.timer <= 0) { c.st = 'rest'; c.timer = 2 + R() * 7; } c.mode = 'move'; }
    else { c.speed = lerp(c.speed, 0, Math.min(1, dt * 6)); c.mode = G.night || c.timer > 5 ? 'rest' : 'idle'; c.look = dist(c, p) < 12 ? clamp(angDiff(c.h, Math.atan2(p.z - c.z, p.x - c.x)), -1, 1) : 0;
      if (c.timer <= 0) { const o = D.cubs[(n + 1) % D.cubs.length], a = R() * TAU, r = 2 + R() * 7; c.tx = (R() < 0.5 && o !== c ? o.x : P.den.x + Math.cos(a) * r); c.tz = (R() < 0.5 && o !== c ? o.z : P.den.z + Math.sin(a) * r); if (W.heightAt(c.tx, c.tz) > 0.8 && !W.blocked(c.tx, c.tz, 1)) { c.st = 'play'; c.timer = 4; } else c.timer = 1; } }
    show(c, dt);
  }
  // ---------- jongelingen in de troep groeien door ----------
  for (const l of young()) { l.age += dAge; if (l.age >= 1) grownUp(l); else l.A.root.scale.setScalar(sizeOf(l)); }
  // ---------- nieuw nest ----------
  if (on && !D.cubs.length && young().length < 2 && (!D.born || P.lions.filter(l => !l.child && !l.heir).length < (G.flags.cap || 9))) { D.litterT -= dt * tscale * (P.food > 45 ? 1 : 0.2) * G.mod.cub; if (D.litterT <= 0) { litter(); D.litterT = 720 * 1.2; } }
  // ---------- hyena's ----------
  const was = D.night; D.night = G.night;
  if (on && D.night && !was && D.cubs.length && !D.raid && !(G.flags.hyQuiet > G.day) && (D.raidT++ === 0 || R() < 0.65)) {
    const a = R() * TAU; let ok = false;
    for (let k = 0; k < 20 && !ok; k++) { const b = a + k * 0.4, x = P.den.x + Math.cos(b) * 150, z = P.den.z + Math.sin(b) * 150; if (passable(x, z, 2) && W.heightAt(x, z) > 0.8) { D.hy.forEach((h, i) => { h.x = x + i * 3; h.z = z + (i % 2) * 3; h.st = 'come'; h.fear = 0; h.t = 70; h.vis = true; h.h = b + Math.PI; }); ok = true; } }
    if (ok) { D.raid = true; emit('hyenas', "Hyena's sluipen naar je welpen"); }
  }
  let active = 0;
  for (const h of D.hy) {
    if (h.st === 'off') continue; active++; h.t -= dt; h.look = 0;
    const dp = dist(h, p), near = P.lions.filter(l => !l.child && dist(l, h) < 30).length;
    if (h.st !== 'flee') {
      h.fear += dt * (near * 0.45 + (dp < 9 ? 0.5 : 0)); if (inp.roarPressed && dp < 45) h.fear += 0.7 * G.mod.roar;
      if (h.fear >= 1 || h.t <= 0 || !D.cubs.length) { h.st = 'flee'; if (h.fear >= 1 && h.i === 0 && near) denLog('hy'); if (h.fear >= 1 && h.i === 0) emit('info', near ? "De leeuwinnen jagen de hyena's weg" : "De hyena's druipen af"); }
    }
    if (h.st === 'come') { const d = go(h, P.den.x, P.den.z, 5.2, dt, 4); h.mode = 'move'; if (d < 20) h.st = 'harass'; }
    else if (h.st === 'harass') {
      let c = null, bd = 1e9; for (const o of D.cubs) { const d = dist(o, h) + (o === h.tgt ? -3 : 0); if (d < bd) { bd = d; c = o; } } h.tgt = c;
      if (c) { steer(h, Math.atan2(c.z - h.z, c.x - h.x), 6.4, dt, 5); h.mode = 'move'; if (dist(c, h) < 1.5) { c.hp -= 9 * dt * (denCount('oppas') ? 0.45 : 1) * (G.mod.cubDmg || 1); h.speed *= 0.9; } }
    } else { steer(h, Math.atan2(h.z - P.den.z, h.x - P.den.x), 9.5, dt, 4); h.mode = 'move'; if (dist(h, P.den) > 170 && dp > 60) { h.st = 'off'; h.vis = false; h.A.root.visible = false; continue; } }
    const vis = dp < 170; if (h.A.root.visible !== vis) h.A.root.visible = vis; if (vis) { place(h); animate(h.A, dt, { speed: h.speed, mode: h.mode, lookYaw: 0 }); }
    if (h.st !== 'flee' && h.i === 0 && dp > 30) G.pointers.push({ x: h.x, z: h.z, label: "Hyena's" });
    if (h.st !== 'flee') G.marks.push({ x: h.x, y: h.y + 1.6, z: h.z, text: 'Hyena', hot: h.st === 'harass' });
  }
  if (!active) D.raid = false;
  if (on) {
    const y = young();
    G.info += (D.cubs.length ? ' · welpen ' + D.cubs.length : '') + (y.length ? ' · jongelingen ' + y.length : '') + (D.gen > 1 ? ' · generatie ' + D.gen : '');
    if (y.length && !G.goals.find(g => g.id === 'cubs')?.done) goal('cubs');
  }
}
export function dynKill(e) { if (G.chapter >= 5 && young().some(l => Math.hypot(l.x - e.x, l.z - e.z) < 80)) goal('teach'); }
export function saveDynasty() { return { gen: D.gen, born: D.born, litterT: D.litterT, raidT: D.raidT, cubs: D.cubs.map(c => ({ n: c.name, m: c.male, a: c.age, hp: c.hp, b: !!c.bastard })), young: P.lions.filter(l => l.age !== undefined).map(l => ({ n: l.name, m: l.male, a: l.age, heir: !!l.heir, child: !!l.child })) }; }
export function loadDynasty(s) {
  if (!s) return; D.gen = s.gen || 1; D.born = s.born || 0; D.litterT = s.litterT ?? 20; D.raidT = s.raidT || 0;
  for (const c of s.cubs || []) { const o = mkCub(c.n, c.m, c.a, c.hp); o.bastard = !!c.b; D.cubs.push(o); }
  for (const c of s.young || []) { const l = mkCub(c.n, c.m, c.a); l.child = c.child; l.heir = c.heir; l.i = P.lions.length + 1; l.st = 'follow'; P.lions.push(l); }
}
