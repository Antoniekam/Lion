// ===== rijk: gebieden markeren, indringers verjagen, de rivaliserende troep (Rode Manen) =====
import { makeAnimal } from './animals.js';
import * as W from './world.js';
import { G, steer, emit, goal, passable } from './game.js';
import { P, startDuel, go, idleAtDen, show } from './pride.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';
import { tribeAct, tribeDuelEnd, tribeMark, tribeOf } from './tribes.js';
import { denCount, denLog } from './den.js';

const R = rng(9001);
export const RN = 7, RC = W.SIZE / RN;
export const RL = { reg: [], rival: null, intr: null, intrT: 150, markCd: 0, mx: 1e9, mz: 1e9, last: null, rivalDown: false, count: 1, day: 1, near: 0, home: null };
const JOIN = ['Sanaa', 'Tumaini'];
export const regAt = (x, z) => RL.reg[clamp(Math.floor((z + W.HALF) / RC), 0, RN - 1) * RN + clamp(Math.floor((x + W.HALF) / RC), 0, RN - 1)];
const adjacent = (r) => RL.reg.some(o => o.own === 1 && Math.abs(o.i - r.i) <= 1 && Math.abs(o.j - r.j) <= 1);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lookAt = (e, t) => clamp(angDiff(e.h, Math.atan2(t.z - e.z, t.x - e.x)), -1.1, 1.1);

export function mk(scene, kind, seed, x, z, name, title, i) {
  const A = makeAnimal(kind, seed); scene.add(A.root); A.root.visible = false;
  return { kind, A, S: A.S, x, z, y: 0, h: R() * TAU, speed: 0, st: 'rest', timer: 5 + R() * 20, hp: 100, maxhp: 100, mode: 'rest', look: 0, tired: 0, cd: 0, i, name, title, tx: 0, tz: 0 };
}
function spotNear(k) {
  for (let a = 0; a < 6.3; a += 0.4) { const x = k.x + Math.cos(a) * (k.r + 13), z = k.z + Math.sin(a) * (k.r + 13); if (W.heightAt(x, z) > 1 && !W.blocked(x, z, 3) && Math.abs(x) < W.HALF - 60 && Math.abs(z) < W.HALF - 60) return { x, z }; }
  return null;
}

export function initRealm(scene) {
  for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) {
    const cx = -W.HALF + (i + 0.5) * RC, cz = -W.HALF + (j + 0.5) * RC; let n = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (W.heightAt(cx + a * RC * 0.3, cz + b * RC * 0.3) > 0.2) n++;
    RL.reg.push({ i, j, x: cx, z: cz, own: 0, claim: 0, land: n >= 5 });
  }
  RL.home = regAt(P.den.x, P.den.z);
  // rivaliserende troep bij de rotsen die het verst van jouw hol liggen
  let den = null, bd = 0;
  for (const k of W.kopjes) { const s = spotNear(k); if (!s) continue; const d = dist(s, P.den), r = regAt(s.x, s.z); if (d > bd && (Math.abs(r.i - RL.home.i) > 2 || Math.abs(r.j - RL.home.j) > 2)) { bd = d; den = s; } }
  if (!den) den = { x: -P.den.x, z: -P.den.z };
  const rv = RL.rival = { den, king: mk(scene, 'leeuw', 303, den.x, den.z, 'Koning', 'Rode Manen', 0), lions: [], st: 'home' };
  rv.king.A.root.scale.setScalar(1.12);
  for (let i = 1; i <= 3; i++) rv.lions.push(mk(scene, 'leeuwin', 310 + i, den.x + Math.cos(i * 2) * (3 + i), den.z + Math.sin(i * 2) * (3 + i), JOIN[i - 1] || 'Leeuwin', '', i));
  const rr = regAt(den.x, den.z);
  for (const r of RL.reg) if (r.land && Math.abs(r.i - rr.i) <= 1 && Math.abs(r.j - rr.j) <= 1) r.own = 2;
  RL.intr = { e: mk(scene, 'leeuw', 404, 0, 0, 'Zwerver', 'Indringer', 0), st: 'off', t: 0, roared: false };
  RL.intr.e.maxhp = 70; RL.intr.e.A.root.scale.setScalar(0.96);
}

// twee leeuwinnen van de Rode Manen sluiten zich aan
function conquer(quiet) {
  const rv = RL.rival; RL.rivalDown = true; rv.st = quiet ? 'gone' : 'exile'; if (quiet) rv.king.A.root.visible = false;
  const rr = regAt(rv.den.x, rv.den.z);
  if (!quiet) for (const r of RL.reg) if (r.own === 2) { r.own = r === rr ? 1 : 0; r.claim = r === rr ? 100 : 0; }
  for (const l of rv.lions.splice(0, 2)) { l.i = P.lions.length + 1; l.st = 'follow'; l.tired = 0; P.lions.push(l); }
  for (const l of rv.lions) { l.st = quiet ? 'gone' : 'exile'; if (quiet) l.A.root.visible = false; }
}
export function duelEnd(win, D) {
  const I = RL.intr, rv = RL.rival;
  if (D.kind === 'intruder') {
    if (win) { I.st = 'flee'; P.band = Math.min(100, P.band + 8); emit('won', 'De indringer is verjaagd'); goal('intruder'); }
    else I.st = 'come';
  } else if (D.kind === 'rival') {
    if (win) { conquer(false); P.band = Math.min(100, P.band + 10); emit('conquer', 'Twee leeuwinnen van de Rode Manen sluiten zich bij je aan'); goal('rival'); }
    else rv.st = 'home';
  } else if (D.kind === 'tribe') tribeDuelEnd(win, D);
  else if (G.hooks.duelEnd) G.hooks.duelEnd(win, D);
  if (win && D.kind !== 'practice' && D.kind !== 'nemesis' && D.kind !== 'prince') emit('duelwon');
}
function tryRoar(I, dpl) {
  if (I.roared || dpl > 38) return false; I.roared = true;
  const near = P.lions.filter(l => dist(l, G.player) < 40).length;
  if (R() < 0.2 + P.band * 0.004 + near * 0.12 + (G.mod.roar - 1) * 0.4) { I.st = 'flee'; P.band = Math.min(100, P.band + 4); emit('won', 'Je brul jaagt de indringer weg'); goal('intruder'); }
  else { emit('info', 'De indringer laat zich niet wegbrullen'); I.st = 'face'; I.t = 3; }
  return true;
}
export function realmAct(p, inp) {
  if (P.duel || G.chapter < 4 || P.lost > 0) return false;
  const I = RL.intr, rv = RL.rival;
  if ((I.st === 'face' || I.st === 'come') && dist(I.e, p) < 14) { G.hint = ['E', 'Val de indringer aan']; if (inp.actPressed) startDuel(I.e, 'intruder', { wind: 0.72, dmg: 12 }); return true; }
  if (rv.st === 'home' && dist(rv.king, p) < 14) { G.hint = ['E', 'Daag de koning van de Rode Manen uit']; if (inp.actPressed) startDuel(rv.king, 'rival', { wind: 0.58, dmg: 16 }); return true; }
  return tribeAct(p, inp);
}

export function updateRealm(dt, inp) {
  const p = G.player, rv = RL.rival, I = RL.intr, k = rv.king, on = P.owned && G.chapter >= 4 && !G.dead;
  RL.markCd -= dt;
  if (P.owned) { RL.home.own = 1; RL.home.claim = 100; }
  RL.count = RL.reg.filter(r => r.own === 1).length;
  const here = regAt(p.x, p.z);
  // ---------- rivaliserende troep ----------
  const duelK = P.duel && P.duel.foe === k, dk = dist(k, p);
  if (rv.st !== 'gone') {
    if (duelK) { }
    else if (rv.st === 'exile') { steer(k, Math.atan2(k.z - p.z, k.x - p.x), 9, dt, 3); k.mode = 'move'; if (dk > 150) { rv.st = 'gone'; k.A.root.visible = false; } }
    else if (rv.st === 'hunt') {
      steer(k, Math.atan2(p.z - k.z, p.x - k.x), 9.5, dt, 4); k.mode = 'move'; k.look = 0;
      G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: 'Rode Manen', hot: true });
      if (dk < 10 && !P.duel) startDuel(k, 'rival', { wind: 0.58, dmg: 16 }); else if (dk > 420 || !on || P.lost > 0) rv.st = 'home';
    } else if (dk < 28 && G.started && !G.dead) {
      k.speed = lerp(k.speed, 0, Math.min(1, dt * 6)); k.mode = 'alert'; k.look = lookAt(k, p);
      if (Math.abs(angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x))) > 1) k.h += angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x)) * Math.min(1, dt * 2);
      G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: 'Koning Rode Manen', hot: false });
      if (on && P.lost <= 0 && !P.duel && dk < 8) { RL.near += dt; if (RL.near > 3.5) startDuel(k, 'rival', { wind: 0.58, dmg: 16 }); } else RL.near = 0;
    } else idleAtDen(k, dt, rv.den);
    if (rv.st !== 'gone') show(k, dt);
  }
  for (let n = rv.lions.length - 1; n >= 0; n--) {
    const l = rv.lions[n]; if (l.st === 'gone') continue;
    if (l.st === 'exile') { steer(l, Math.atan2(l.z - p.z, l.x - p.x), 8, dt, 3); l.mode = 'move'; if (dist(l, p) > 150) { l.st = 'gone'; l.A.root.visible = false; continue; } }
    else if (duelK) { l.speed = lerp(l.speed, 0, Math.min(1, dt * 5)); l.mode = 'idle'; l.look = lookAt(l, k); }
    else { idleAtDen(l, dt, rv.den); l.look = dist(l, p) < 20 ? lookAt(l, p) : 0; }
    show(l, dt);
  }
  // ---------- indringer ----------
  const e = I.e, duelI = P.duel && P.duel.foe === e, dpl = dist(e, p);
  if (on && I.st === 'off' && !P.duel) {
    RL.intrT -= dt;
    if (RL.intrT <= 0) for (let n = 0; n < 30; n++) {
      const a = R() * TAU, x = P.den.x + Math.cos(a) * 190, z = P.den.z + Math.sin(a) * 190;
      if (!passable(x, z, 2) || W.heightAt(x, z) < 0.8 || Math.hypot(x - p.x, z - p.z) < 70) continue;
      e.x = x; e.z = z; e.h = a + Math.PI; e.speed = 0; I.st = 'come'; I.roared = false; I.t = 0; RL.intrT = (300 + R() * 200) * (G.flags.intrSlow ? 1.8 : 1);
      emit('intruder', 'Een zwervende leeuw nadert je hol'); break;
    }
  }
  if (I.st !== 'off') {
    if (duelI) { }
    else if (I.st === 'come') {
      e.look = 0; e.mode = 'move'; const dd = go(e, P.den.x, P.den.z, 2.6, dt, 3);
      if (inp.roarPressed && on) tryRoar(I, dpl);
      if (I.st === 'come' && dpl < 18 && P.lost <= 0 && on) { I.st = 'face'; I.t = 7; }
      else if (dd < 14 && (denCount('wachter') > 0 || G.flags.defend) && dpl > 30) { I.st = 'flee'; denLog('intr'); P.band = Math.min(100, P.band + 2); emit('won', 'Je wachters hebben een indringer bij het hol verjaagd'); }
      else if (dd < 10) { P.food = Math.max(0, P.food - 25); P.band = Math.max(0, P.band - 12); I.st = 'flee'; emit('raid', 'De indringer verstoort je troep: band en voedsel dalen'); }
    } else if (I.st === 'face') {
      e.speed = lerp(e.speed, 0, Math.min(1, dt * 6)); e.mode = 'alert'; e.look = lookAt(e, p); I.t -= dt;
      if (Math.abs(angDiff(e.h, Math.atan2(p.z - e.z, p.x - e.x))) > 1) e.h += angDiff(e.h, Math.atan2(p.z - e.z, p.x - e.x)) * Math.min(1, dt * 3);
      if (inp.roarPressed) tryRoar(I, dpl);
      if (I.st === 'face') { if (dpl > 32) I.st = 'come'; else if ((dpl < 6 || I.t <= 0) && !P.duel && P.lost <= 0) startDuel(e, 'intruder', { wind: 0.72, dmg: 12 }); }
    } else if (I.st === 'flee') {
      e.look = 0; steer(e, Math.atan2(e.z - P.den.z, e.x - P.den.x), 9, dt, 3); e.mode = 'move';
      if (dpl > 150 || Math.abs(e.x) > W.HALF - 50 || Math.abs(e.z) > W.HALF - 50) { I.st = 'off'; e.A.root.visible = false; }
    }
    if (I.st !== 'off') {
      show(e, dt);
      if (I.st !== 'flee' && !duelI) { G.marks.push({ x: e.x, y: e.y + 2.4, z: e.z, text: 'Indringer', hot: I.st === 'face' }); if (dpl > 25) G.pointers.push({ x: e.x, z: e.z, label: 'Indringer' }); }
    }
  }
  if (!on) return;
  // ---------- gebied ----------
  if (RL.last !== here) {
    G.regLine = here.own === 1 ? 'Je eigen gebied' : here.own === 2 ? 'Gebied van de Rode Manen' : here.own > 2 ? 'Gebied van de ' + tribeOf(here.own).name : 'Niemandsland'; G.regOwn = here.own;
    RL.last = here;
  }
  if (G.day !== RL.day) {
    RL.day = G.day; let lost = 0;
    // grenzen vervagen: gebieden naast het hol half zo snel, wachters remmen het af
    let weak = 0; const dec = Math.max(1.5, 8 - 3 * denCount('wachter') - 1.5 * (G.flags.braveGuards || 0));
    for (const r of RL.reg) if (r.own === 1 && r !== RL.home) { const near = Math.abs(r.i - RL.home.i) <= 1 && Math.abs(r.j - RL.home.j) <= 1; r.claim -= near ? dec / 2 : dec; if (r.claim <= 0) { r.own = 0; r.claim = 0; lost++; } else if (r.claim < 30) weak++; }
    if (lost) emit('info', 'Een grens is vervaagd: je bent een gebied kwijt');
    else if (weak) emit('info', weak === 1 ? 'Een grens vervaagt: loop erheen of markeer hem opnieuw (T)' : weak + ' grenzen vervagen: loop erheen of markeer ze opnieuw (T)');
  }
  // aanwezigheid frist een grens vanzelf op; een vervagende grens krijgt een wijzer
  if (here.own === 1 && here.claim < 100) here.claim = Math.min(100, here.claim + dt * 0.6);
  { let w = null, wd = 1e9; for (const r of RL.reg) if (r.own === 1 && r.claim < 30 && r !== here) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < wd) { wd = d; w = r; } } if (w && !P.duel) G.pointers.push({ x: w.x, z: w.z, label: 'Vervagende grens' }); }
  const free = here.land && here.own === 0, can = free && adjacent(here), far = Math.hypot(p.x - RL.mx, p.z - RL.mz) > 30;
  if (!G.hint && !P.duel && !p.act && RL.markCd <= 0 && ((can && (here.claim === 0 || far)) || (here.own === 1 && here.claim < 60))) G.hint = ['T', here.own === 1 ? 'Grens opnieuw markeren' : 'Gebied markeren'];
  if (inp.markPressed && RL.markCd <= 0 && !P.duel && !p.act && !p.leap && p.lock <= 0) {
    if (!here.land) emit('info', 'Hier valt niets te markeren');
    else if (here.own === 2) { RL.markCd = 5; p.lock = 0.9; if (rv.st === 'home') { rv.st = 'hunt'; emit('provoke', 'De koning van de Rode Manen komt op je af'); } }
    else if (here.own > 2) tribeMark(here);
    else if (here.own === 1) { RL.markCd = 4; p.lock = 0.9; here.claim = 100; emit('info', 'Grens opnieuw gemarkeerd'); }
    else if (!can) { RL.markCd = 2; emit('info', 'Te ver van je rijk: markeer een gebied dat aan je rijk grenst'); }
    else if (here.claim > 0 && !far) emit('info', 'Zet de tweede geurvlag een eind verderop');
    else {
      RL.markCd = 4; p.lock = 0.9; here.claim += 50; RL.mx = p.x; RL.mz = p.z; p.vx = p.vz = 0;
      if (here.claim >= 100) { here.own = 1; here.claim = 100; RL.count++; P.band = Math.min(100, P.band + 2); emit('claim', 'Je rijk telt nu ' + RL.count + ' gebieden'); }
      else emit('info', 'Geurvlag gezet: zet er verderop nog een');
    }
  }
  const g = G.goals.find(o => o.id === 'realm'); if (g && !g.done) g.text = 'Breid je rijk uit tot 5 gebieden (' + Math.min(5, RL.count) + '/5)';
  if (RL.count >= 5) goal('realm');
  const gr = G.goals.find(o => o.id === 'rival');
  if (gr && !gr.done && I.st === 'off' && dist(rv.den, p) > 45 && rv.st === 'home') G.pointers.push({ x: rv.den.x, z: rv.den.z, label: 'Rode Manen' });
}

export function saveRealm() { return { own: RL.reg.map(r => r.own), claim: RL.reg.map(r => r.claim), down: RL.rivalDown, intrT: RL.intrT }; }
export function loadRealm(s) {
  if (!s) return; RL.reg.forEach((r, n) => { r.own = s.own[n] || 0; r.claim = s.claim[n] || 0; });
  RL.intrT = s.intrT || 150; RL.day = G.day; if (s.down && !RL.rivalDown) conquer(true);
}
