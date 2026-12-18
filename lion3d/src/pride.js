// ===== de troep: koning, leeuwinnen, duel om de troep, samen jagen, troepband =====
import { makeAnimal, animate } from './animals.js';
import * as W from './world.js';
import { G, place, steer, emit, goal, takeDown, feed, preyPt } from './game.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';
import { initRealm, updateRealm, realmAct, duelEnd, RL } from './realm.js';
import { D, initDynasty, updateDynasty, dynTargets, dynLeapHit, dynKill } from './dynasty.js';
import { initVillage, updateVillage, vilTargets, vilLeapHit, vilKill } from './village.js';
import { initTribes, updateTribes } from './tribes.js';
import { denJob, updateDen } from './den.js';
import { initFauna, updateFauna, fauTargets, fauLeapHit, fauAct } from './fauna.js';
import { initHero, updateHero } from './hero.js';
import { initRule, updateRule } from './rule.js';
import { initLife, updateLife } from './life.js';
import { initExtra, updateExtra } from './extra.js';

const R = rng(4711);
export const P = { cmd: null, den: null, king: null, lions: [], owned: false, band: 35, food: 55, follow: true, duel: null, lost: 0, t2: 0, near: 0, day: 1, kingGone: false };
const NAMES = ['Asha', 'Zuri', 'Imani', 'Kesi'];
const CH = {
  1: ['Zwerver', [['drink', 'Drink bij een drinkplaats'], ['sneak', 'Besluip een kudde tot op 15 meter'], ['kill', 'Vang je eerste prooi'], ['eat', 'Eet je buik vol'], ['night', 'Overleef tot de volgende ochtend']]],
  2: ['Uitdager', [['find', 'Vind de troep bij de rotsen'], ['strong', 'Word sterker: vang 3 prooien'], ['duel', 'Daag de koning uit en versla hem']]],
  3: ['Jonge koning', [['hunt', 'Vang een prooi samen met je troep'], ['feed', 'Laat de troep eten tot het voedsel boven 80 is'], ['restden', 'Slaap een nacht met je troep bij het hol']]],
  4: ['Heerser', [['realm', 'Breid je rijk uit tot 5 gebieden'], ['intruder', 'Verjaag een indringer uit je gebied'], ['rival', 'Versla de koning van de Rode Manen']]],
  5: ['Dynastie', [['cubs', 'Bescherm je welpen tot ze jongeling zijn'], ['teach', 'Vang een prooi met een jongeling erbij'], ['heir', 'Laat een jong volwassen worden']]],
  6: ['Legende', [['see', 'Verken het dorp van de mensen'], ['survive', 'Overleef een wraakjacht van de speerdragers'], ['pride6', 'Laat je troep groeien tot 6 leeuwinnen']]],
  7: ['Savanne', [['peace', 'Sluit vrede met een andere troep of onderwerp er een'], ['all', 'Maak van beide troepen een bondgenoot of onderwerp ze'], ['year', 'Regeer een heel jaar over de savanne (0/6 dagen)']]],
  8: ['Serengeti', [['r12', 'Breid je rijk uit tot 12 gebieden'], ['allp', 'Versla de Rode Manen en bind alle troepen aan je'], ['hold', 'Houd je rijk 2 dagen bijeen (0/2)']]],
};
export function setChapter(n, quiet) {
  G.chapter = n; G.chapterName = CH[n][0]; G.chapterDone = false; P.t2 = 0;
  G.goals = CH[n][1].map(([id, text]) => ({ id, text, done: false }));
  if (!quiet) emit('chapterStart', CH[n][0], { n });
}

export function initPride(scene) {
  let best = W.kopjes[0], bd = 1e9;
  for (const k of W.kopjes) { const s = Math.abs(Math.hypot(k.x - W.spawn.x, k.z - W.spawn.z) - 300); if (s < bd) { bd = s; best = k; } }
  P.den = { x: best.x + best.r + 12, z: best.z };
  for (let a = 0; a < 6.3; a += 0.4) { const x = best.x + Math.cos(a) * (best.r + 13), z = best.z + Math.sin(a) * (best.r + 13); if (W.heightAt(x, z) > 1 && !W.blocked(x, z, 3)) { P.den = { x, z }; break; } }
  const mk = (kind, seed, i) => {
    const A = makeAnimal(kind, seed); scene.add(A.root); const a = i * 1.3;
    return { kind, A, S: A.S, x: P.den.x + Math.cos(a) * (2 + i * 1.6), z: P.den.z + Math.sin(a) * (2 + i * 1.6), y: 0, h: R() * TAU, speed: 0, st: 'rest', timer: 5 + R() * 20, hp: 100, maxhp: 100, title: 'Koning', mode: 'rest', look: 0, tired: 0, cd: 0, i, name: NAMES[i - 1] || 'Baraka', tx: 0, tz: 0 };
  };
  P.king = mk('leeuw', 77, 0); P.king.A.root.scale.setScalar(1.1);
  for (let i = 1; i <= 4; i++) P.lions.push(mk('leeuwin', 80 + i, i));
  setChapter(1, true);
  G.hooks.update = updatePride; G.hooks.act = act; G.hooks.leapHit = leapHit; P.king.vis = true;
  G.hooks.targets = () => (P.duel ? [P.duel.foe] : dynTargets().concat(vilTargets(), fauTargets()));
  G.hooks.helpers = (q) => (P.owned ? P.lions.filter(l => !l.child && Math.hypot(l.x - q.x, l.z - q.z) < 35).length : 0);
  initRealm(scene); initDynasty(scene); initVillage(scene); initTribes(scene); initFauna(scene); initHero(); initRule(scene); initLife(); initExtra(scene);
  G.hooks.regOwn = (x, z) => RL.reg.length ? RL.reg[Math.min(6, Math.max(0, Math.floor((z + W.HALF) / (W.SIZE / 7)))) * 7 + Math.min(6, Math.max(0, Math.floor((x + W.HALF) / (W.SIZE / 7))))].own : 0;
}

export function go(e, tx, tz, sp, dt, turn = 5) {
  const d = Math.hypot(tx - e.x, tz - e.z);
  if (d < 0.6) { e.speed = lerp(e.speed, 0, Math.min(1, dt * 8)); return d; }
  steer(e, Math.atan2(tz - e.z, tx - e.x), Math.min(sp, d * 2 + 0.5), dt, turn); return d;
}
export function idleAtDen(e, dt, home = P.den) {
  e.timer -= dt;
  if (e.st === 'walk') { if (go(e, e.tx, e.tz, Math.hypot(home.x - e.x, home.z - e.z) > 30 ? 5 : 1.5, dt) < 1) { e.st = 'rest'; e.timer = 12 + R() * 30; } e.mode = 'move'; }
  else { e.speed = lerp(e.speed, 0, Math.min(1, dt * 6)); e.mode = G.heat > 0.3 || G.night || e.timer > 6 ? 'rest' : 'idle';
    if (e.timer <= 0) { const a = R() * TAU, r = 3 + R() * 14; e.tx = home.x + Math.cos(a) * r; e.tz = home.z + Math.sin(a) * r; if (W.heightAt(e.tx, e.tz) > 0.8 && !W.blocked(e.tx, e.tz, 1.5)) e.st = 'walk'; else e.timer = 3; } }
}
export function show(e, dt) {
  const vis = Math.hypot(e.x - G.player.x, e.z - G.player.z) < 170; if (e.A.root.visible !== vis) e.A.root.visible = vis;
  if (vis) { place(e); animate(e.A, dt, { speed: e.speed, mode: e.mode, lookYaw: e.look, dip: e.mode === 'eat' ? e.dip || 0 : 0, low: e.low || 0 }); }
}

// ---------- duel ----------
export function startDuel(foe = P.king, kind = 'king', o = {}) {
  const p = G.player; P.duel = { foe, kind, st: 'circle', t: 1.4, dir: 1, lx: 0, lz: 0, hit: false, wind: 0.62, dmg: 16, ...o }; { const D = P.duel, f = kind === 'practice' ? 1 : G.diff.foe; foe.hp = foe.maxhp * (kind === 'practice' ? 1 : 0.85 + 0.15 * f) * (kind === 'tribe' ? 1.2 : 1); D.hp0 = foe.hp; if (D.feint === undefined) D.feint = kind === 'tribe' ? 0.45 : kind === 'rival' || kind === 'nemesis' ? 0.35 : kind === 'king' || kind === 'intruder' || kind === 'practice' ? 0 : 0.25; }
  p.act = null; p.stalk = false; P.near = 0;
  emit('duel', o.msg ? o.msg : kind === 'practice' ? 'Oefenduel: er staat niets op het spel' : kind === 'king' ? 'Het duel om de troep begint' : kind === 'rival' ? 'Het duel met de Rode Manen begint' : kind === 'tribe' ? 'Het duel met de ' + foe.title + ' begint' : 'Je valt de indringer aan');
}
function leapHit(p, fx, fz) {
  const D = P.duel, k = D && D.foe; if (!D) return dynLeapHit(p, fx, fz) || vilLeapHit(p, fx, fz) || fauLeapHit(p, fx, fz); if (Math.hypot(k.x - fx, k.z - fz) > 1.7) return false;
  const pow = (1 + Math.min(G.kills, 8) * 0.05) * (P.owned ? 1 + P.band * 0.003 : 1) * G.mod.dmgOut * (1 + 0.08 * (G.flags.allies || 0));   // samen sterk: een hechte troep maakt je sterker
  const open = D.st === 'recover' || D.st === 'windup';
  const dmg = 11 * pow * (open ? 1.5 : D.st === 'circle' ? 0.55 : 1);
  k.hp -= dmg; G.shake = 0.4; G.slow = open ? 0.25 : 0; p.lock = 0.3;
  const dx = k.x - p.x, dz = k.z - p.z, d = Math.hypot(dx, dz) || 1; k.x += dx / d * 1.2; k.z += dz / d * 1.2;
  emit('hit', open ? 'Vol geraakt' : D.st === 'circle' ? 'Afgeweerd' : 'Raak', { quiet: !open && D.st !== 'circle' });
  if (D.st === 'windup') { D.st = 'recover'; D.t = 0.6; }
  return true;
}
function updateDuel(dt) {
  const p = G.player, D = P.duel, k = D.foe;
  const dx = p.x - k.x, dz = p.z - k.z, d = Math.hypot(dx, dz) || 1, th = Math.atan2(dz, dx); D.t -= dt; k.look = 0;
  if (d < 1.6 && D.st !== 'lunge') { k.x -= dx / d * (1.6 - d); k.z -= dz / d * (1.6 - d); }
  if (D.st === 'circle') {
    const ang = th + (d > 8 ? 0.35 : d < 4.5 ? 2.5 : 1.4) * D.dir; steer(k, ang, d > 13 ? 10 : 4.4, dt, 6); k.mode = 'move';
    if (D.t <= 0) { if (d < 11) { D.st = 'windup'; D.t = D.wind; } else D.t = 0.4; }
  } else if (D.st === 'windup') {
    k.speed = 0; k.h += angDiff(k.h, th) * Math.min(1, dt * 10); k.mode = 'stalk';
    G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: '!', hot: true });
    if (D.t <= 0) { D.st = 'lunge'; D.t = 0.5; D.lx = Math.cos(k.h); D.lz = Math.sin(k.h); D.hit = false; k.A.pounce = 0.5; emit('leap'); }
  } else if (D.st === 'lunge') {
    k.x += D.lx * 15 * dt; k.z += D.lz * 15 * dt; k.speed = 0; k.mode = 'move';
    if (!D.hit && !p.leap && Math.hypot(p.x - (k.x + D.lx * 0.8), p.z - (k.z + D.lz * 0.8)) < 1.5) { D.hit = true; p.health -= D.dmg; p.vx += D.lx * 10; p.vz += D.lz * 10; G.shake = 0.5; emit('hurt', 'Je wordt geraakt'); }
    if (D.t <= 0) { if (D.feint && !D.second && R() < D.feint) { D.second = true; D.st = 'windup'; D.t = D.wind * 0.6; } else { D.second = false; D.st = 'recover'; D.t = 1.05; } }   // schijnaanval: meteen een tweede uitval
  } else { k.speed = lerp(k.speed, 0, Math.min(1, dt * 8)); k.mode = 'idle'; if (D.t <= 0) { D.st = 'circle'; D.t = 0.9 + R() * 1.5; D.dir = R() < 0.5 ? -1 : 1; } }
  if (k.hp <= 0 && D.kind !== 'king') { P.duel = null; G.slow = 0.8; duelEnd(true, D); }
  else if (k.hp <= 0) {
    P.duel = null; P.owned = true; P.kingGone = false; k.st = 'exile'; P.band = 35; G.slow = 0.8;
    emit('crown', 'Je bent koning van de troep'); goal('duel');
  } else if (p.health <= (D.kind === 'practice' ? 8 : G.flags.retreat ?? 18) || d > 70 || G.dead) {
    P.duel = null; P.lost = 25; if (!G.dead) { p.health = Math.max(p.health, 18); emit('lost', d > 70 ? 'Je bent gevlucht uit het duel' : 'Verslagen: herstel en probeer het opnieuw'); } if (D.kind !== 'king') duelEnd(false, D);
  }
}
function act(p, inp) {
  if (!P.duel && fauAct(p, inp)) return true;
  if (P.owned) return realmAct(p, inp);
  if (P.duel || P.kingGone || G.chapter < 2) return false;
  const d = Math.hypot(P.king.x - p.x, P.king.z - p.z);
  if (d < 14 && P.lost <= 0) { G.hint = ['E', 'Daag de koning uit']; if (inp.actPressed) startDuel(); return true; }
  return false;
}

// ---------- leeuwinnen na de overname ----------
function huntTarget(p) {
  let best = null, bd = 75;
  for (const q of G.prey) { if (q.state === 'down' || !q.vis) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
  return best;
}
function updateLioness(l, dt, tgt, n) {
  const p = G.player; l.cd -= dt; if (l.tired > 0) l.tired -= dt; l.look = 0;
  const dp = Math.hypot(p.x - l.x, p.z - l.z);
  // eten van een prooi in de buurt
  let carc = null; if (P.food < 96) for (const c of G.carcasses) if (c.meat > 0 && Math.hypot(c.x - l.x, c.z - l.z) < 70) carc = c;
  // aanval op een vluchtende prooi
  let chase = null;
  if (l.tired <= 0 && (P.follow || dp < 90)) { let bd = 42; for (const q of G.prey) { if (q.state !== 'flee' || q.delay > 0) continue; const d = Math.hypot(q.x - l.x, q.z - l.z); if (d < bd) { bd = d; chase = q; } } }
  if (chase) {
    if (l.st !== 'chase') { l.st = 'chase'; l.timer = 7; }
    l.timer -= dt; const d = Math.hypot(chase.x - l.x, chase.z - l.z), t = Math.min(1.2, d / 14);
    steer(l, Math.atan2(chase.z + Math.sin(chase.h) * chase.speed * t - l.z, chase.x + Math.cos(chase.h) * chase.speed * t - l.x), l.S.run * (0.9 + P.band * 0.0016), dt, 5); l.mode = 'move';
    if (d < 1.9 && l.cd <= 0) {
      l.cd = 1.2;
      if (R() < (chase.S.need ? 0.12 : 0.34) + P.band * 0.003 + G.mod.lion + 0.03 * Math.min(3, (l.hx || 0) / 5) + (l.trait === 'snel' ? 0.05 : 0)) { for (const o of P.lions) o.tired = Math.max(o.tired, 25); takeDown(chase); G.kills++; l.hx = (l.hx || 0) + 1; P.band = Math.min(100, P.band + 6); emit('kill', l.name + ' vangt een ' + chase.S.name.toLowerCase(), { kind: chase.kind, x: chase.x, z: chase.z, by: l.name }); }
    }
    if (l.timer <= 0) { l.tired = 12; l.st = 'follow'; }
    return;
  }
  if (carc && (carc.timer > 1.5)) {
    // elke leeuwin krijgt haar eigen plek langs het karkas (om en om rugkant en buikkant)
    const a = l.i * 1.6 + 0.8, sd = l.i % 2 ? -1 : 1, al = [-0.75, -0.7, 0.3, 0.25, -0.2, -0.2][l.i % 6], t = preyPt(carc, 'flank', sd, al), nx = -Math.sin(carc.h) * sd, nz = Math.cos(carc.h) * sd;
    const gx = t ? t.x + nx * 1.25 : carc.x + Math.cos(a) * 1.7, gz = t ? t.z + nz * 1.25 : carc.z + Math.sin(a) * 1.7;
    const at = l.st === 'eat' && l.mode === 'eat' && Math.hypot(gx - l.x, gz - l.z) < 2.2, d = at ? 0 : go(l, gx, gz, 6, dt);
    if (d < 1) { l.mode = 'eat'; if (at) l.speed = 0; if (!feed(l, carc, dt, sd, al)) l.h += angDiff(l.h, Math.atan2(carc.z - l.z, carc.x - l.x)) * Math.min(1, dt * 5); carc.meat -= 3 * dt; P.food = Math.min(100, P.food + 2.4 * dt); P.band = Math.min(100, P.band + 0.2 * dt); }
    else l.mode = 'move';
    l.st = 'eat'; return;
  }
  const cmd = P.cmd && P.cmd.type;
  if (cmd === 'wait') { l.speed = lerp(l.speed, 0, Math.min(1, dt * 6)); l.mode = G.heat > 0.3 ? 'rest' : 'idle'; l.st = 'wait'; return; }
  const home = cmd === 'def' ? true : cmd === 'call' ? false : !P.follow || (l.job && l.job !== 'mee');
  if (home && !cmd && denJob(l, dt)) return;
  if (home) { if (Math.hypot(P.den.x - l.x, P.den.z - l.z) > 22 && l.st !== 'walk') { go(l, P.den.x + Math.cos(l.i) * 4, P.den.z + Math.sin(l.i) * 4, 5, dt); l.mode = 'move'; } else idleAtDen(l, dt); return; }
  // omsingelen terwijl jij sluipt
  if (p.stalk && tgt && tgt.state !== 'flee') {
    const hx = tgt.herd.x, hz = tgt.herd.z, base = Math.atan2(hz - p.z, hx - p.x), a = base + (l.i - 2.5) * 0.75;
    const tx = hx + Math.cos(a) * 24, tz = hz + Math.sin(a) * 24, d = go(l, tx, tz, 3.4, dt);
    l.mode = d < 1 ? 'stalk' : 'stalk'; if (d < 1) l.h += angDiff(l.h, Math.atan2(hz - l.z, hx - l.x)) * Math.min(1, dt * 4); l.st = 'flank'; return;
  }
  // volgen in losse formatie
  const side = (l.i % 2 ? 1 : -1) * (1.6 + Math.floor((l.i - 1) / 2) * 2.2), back = 3 + l.i * 1.3, c = Math.cos(p.h), s = Math.sin(p.h);
  const tx = p.x - c * back - s * side, tz = p.z - s * back + c * side, d = Math.hypot(tx - l.x, tz - l.z);
  if (d > 2.2 || l.st === 'catch') { l.st = d > 1 ? 'catch' : 'follow'; go(l, tx, tz, clamp(d * 1.1, 1.6, p.speed > 7 ? 14 : 6.5), dt); l.mode = p.stalk ? 'stalk' : 'move'; }
  else { l.st = 'follow'; l.speed = lerp(l.speed, 0, Math.min(1, dt * 6)); l.mode = p.act === 'rest' ? 'rest' : p.stalk ? 'stalk' : 'idle'; l.look = clamp(angDiff(l.h, Math.atan2(p.z - l.z, p.x - l.x)), -1, 1) * 0.5; }
}

function updatePride(dt, inp, tscale) {
  const p = G.player, k = P.king; G.marks.length = 0; G.pointers.length = 0;
  if (P.lost > 0) P.lost -= dt;
  const dk = Math.hypot(k.x - p.x, k.z - p.z), dd = Math.hypot(P.den.x - p.x, P.den.z - p.z);
  // hoofdstukken
  if (G.chapterDone && G.chapter < 8) { P.t2 += dt; if (P.t2 > 6) setChapter(G.chapter + 1); }
  if (G.chapter === 2) {
    if (dd < 60) goal('find'); if (G.kills >= 3) goal('strong');
    const g = G.goals.find(o => o.id === 'strong'); if (g && !g.done) g.text = 'Word sterker: vang 3 prooien (' + Math.min(3, G.kills) + '/3)';
    if (dd > 45 && !P.duel) G.pointers.push({ x: P.den.x, z: P.den.z, label: 'Troep' });
  }
  if (G.chapter >= 3 && P.owned && dd > 60) G.pointers.push({ x: P.den.x, z: P.den.z, label: 'Hol' });
  if (inp.followToggle && P.owned) { P.follow = !P.follow; emit('info', P.follow ? 'De troep volgt je' : 'De troep blijft bij het hol'); }
  if (P.duel) updateDuel(dt);
  // koning
  if (!P.kingGone) {
    if (P.duel && P.duel.foe === k) { }
    else if (k.st === 'exile') { steer(k, Math.atan2(k.z - p.z, k.x - p.x), 9, dt, 3); k.mode = 'move'; if (dk > 150) { P.kingGone = true; k.A.root.visible = false; } }
    else if (dk < 28 && !G.dead && G.started) {
      k.speed = lerp(k.speed, 0, Math.min(1, dt * 6)); k.mode = 'alert'; k.look = clamp(angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x)), -1.1, 1.1);
      if (Math.abs(angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x))) > 1) k.h += angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x)) * Math.min(1, dt * 2);
      if (G.chapter >= 2 && P.lost <= 0) { G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: 'Koning', hot: false }); if (dk < 8) { P.near += dt; if (P.near > 3.5) startDuel(); } else P.near = 0; }
    } else idleAtDen(k, dt);
    if (!P.kingGone) show(k, dt);
  }
  // leeuwinnen
  const tgt = P.owned ? huntTarget(p) : null;
  for (const l of P.lions) {
    if (P.owned && !P.duel) updateLioness(l, dt, tgt);
    else if (P.duel) { l.speed = lerp(l.speed, 0, Math.min(1, dt * 5)); l.mode = 'idle'; l.look = clamp(angDiff(l.h, Math.atan2(P.duel.foe.z - l.z, P.duel.foe.x - l.x)), -1.1, 1.1); }
    else { idleAtDen(l, dt); if (Math.hypot(l.x - p.x, l.z - p.z) < 20) l.look = clamp(angDiff(l.h, Math.atan2(p.z - l.z, p.x - l.x)), -1.1, 1.1); else l.look = 0; }
    show(l, dt);
  }
  // troepband en voedsel
  if (P.owned) {
    { const mouths = P.lions.reduce((n, l) => n + (l.child ? 0.5 : 1), 0) + D.cubs.length * 0.4; P.food = Math.max(0, P.food - 0.0042 * Math.max(3, mouths) * G.diff.drain * dt * tscale); P.band = Math.max(0, P.band - 0.0035 * dt * tscale); }   // meer monden = meer voedsel nodig; de band slijt langzaam
    if (P.food < 20) P.band = Math.max(0, P.band - 0.05 * dt);
    const near = P.lions.filter(l => Math.hypot(l.x - p.x, l.z - p.z) < 25).length;
    if (p.act === 'rest' && near >= 2) P.band = Math.min(100, P.band + 0.25 * dt);
    if (near === 0 && P.follow === false && dd > 200) P.band = Math.max(0, P.band - 0.02 * dt);
    if (P.food > 80) goal('feed'); if (G.chapter >= 6 && P.lions.filter(l => !l.child && !l.heir).length >= 6) goal('pride6');
    if (G.day !== P.day) { if (p.act === 'rest' && dd < 50 && G.chapter === 3) goal('restden'); }
    G.info = 'Troep: ' + P.lions.filter(l => !l.child && !l.heir).length + ' leeuwinnen · band ' + Math.round(P.band) + ' · voedsel ' + Math.round(P.food) + (P.follow ? '' : ' · bij het hol') + (G.chapter >= 4 ? ' · rijk ' + RL.count + (RL.count === 1 ? ' gebied' : ' gebieden') : '');
  } else G.info = '';
  P.day = G.day;
  updateRealm(dt, inp); updateDynasty(dt, inp, tscale); updateVillage(dt, inp, tscale); updateTribes(dt, inp); updateDen(dt); updateFauna(dt, inp, tscale); updateHero(dt, inp, tscale); updateLife(dt, tscale); updateRule(dt, inp, tscale); updateExtra(dt, tscale);
}
// een vangst telt als samen jagen wanneer er leeuwinnen bij zijn
export function onKill(e) { if (P.owned && G.chapter === 3 && P.lions.some(l => Math.hypot(l.x - e.x, l.z - e.z) < 70)) goal('hunt'); if (P.owned) P.band = Math.min(100, P.band + 5); dynKill(e); vilKill(e); }
