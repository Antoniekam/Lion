// ===== automatische piloot (toets U): de leeuw zorgt voor zichzelf, jaagt, drinkt, rust en vecht =====
import * as W from './world.js';
import { G } from './game.js';
import { P } from './pride.js';
import { RL, regAt } from './realm.js';
import { V } from './village.js';
import { F } from './fauna.js';
import { TR } from './tribes.js';
import { angDiff } from './util.js';

export const AUTO = { on: false, st: 'vrij', herd: null, q: null, t: 0, ph: '', bad: new Map(), note: '', mark: null };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function toward(inp, x, z, k = 1) { const p = G.player, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; inp.mx = dx / d * k; inp.mz = dz / d * k; return d; }
function away(inp, x, z, side = 0) { const p = G.player, a = Math.atan2(p.z - z, p.x - x) + side; inp.mx = Math.cos(a); inp.mz = Math.sin(a); inp.sprint = true; }
const stalk = (inp, want) => { if (G.player.stalk !== want) inp.stalkToggle = true; };
const rest = (inp, want) => { if ((G.player.act === 'rest') !== want) inp.restToggle = true; };

export function autoStep(inp, dt) {
  step0(inp, dt);
  // krokodillen: zwem er met een boog omheen en steek snel over
  const p = G.player; if (P.duel || G.dead) return;
  for (const c of F.crocs) { const d = dist(c, p); if (d < 26 && (inp.mx || inp.mz)) { const ax = (p.x - c.x) / (d || 1), az = (p.z - c.z) / (d || 1), k = (26 - d) / 10; inp.mx += ax * k; inp.mz += az * k; const l = Math.hypot(inp.mx, inp.mz) || 1; inp.mx /= l; inp.mz /= l; if (p.inWater) inp.sprint = true; } }
}
function step0(inp, dt) {
  const p = G.player, A = AUTO; inp.mx = inp.mz = 0; inp.sprint = false; A.t += dt;
  if (G.dead || !G.started) return;
  if (G.grip) { inp.bite = true; A.note = 'keelbeet'; return; }
  // ---------- duel ----------
  if (P.duel) {
    const D = P.duel, k = D.foe, d = dist(k, p), th = Math.atan2(p.z - k.z, p.x - k.x); A.note = 'duel'; stalk(inp, false);
    if (D.st === 'windup' || D.st === 'lunge') { const a = th + 1.45 * (A.side || 1); inp.mx = Math.cos(a); inp.mz = Math.sin(a); inp.sprint = true; }
    else if (D.st === 'recover') { toward(inp, k.x, k.z); inp.sprint = d > 6; if (d < 9.5 && p.cd <= 0 && p.stamina > 12) inp.leapPressed = true; }
    else { A.side = Math.sin(A.t * 0.4) > 0 ? 1 : -1; const a = th + (d < 6 ? 0.9 : d > 9 ? 2.3 : 1.57) * A.side; inp.mx = Math.cos(a) * 0.8; inp.mz = Math.sin(a) * 0.8; }
    return;
  }
  // ---------- gevaar ----------
  const hunter = V.hunt && V.men.filter(m => m.st === 'hunt').sort((a, b) => dist(a, p) - dist(b, p))[0];
  if (hunter && dist(hunter, p) < 90) { rest(inp, false); if (p.act) return; away(inp, hunter.x, hunter.z); A.note = 'vlucht voor speerdragers'; return; }
  for (const b of F.brutes) if ((b.st === 'warn' || b.st === 'charge') && dist(b, p) < 40) { rest(inp, false); away(inp, b.x, b.z, b.st === 'charge' ? 1.2 : 0); A.note = 'wijkt uit voor ' + b.S.name.toLowerCase(); return; }
  for (const c of F.crocs) if (dist(c, p) < 16 && p.inWater) { away(inp, c.x, c.z); A.note = 'krokodil'; return; }
  for (const pk of F.packs) if (pk.st === 'harass' && dist(pk.list[0], p) < 30) { if (Math.floor(A.t * 30) % 40 === 0) inp.roarPressed = true; A.note = 'verjaagt roedel'; }
  if (p.act === 'eat') { A.note = 'eet'; if (p.hunger > 97) inp.mx = 0.01; return; }
  if (p.act === 'drink') { A.note = 'drinkt'; return; }
  const needKill = G.goals.some(g => !g.done && (['kill', 'strong', 'hunt', 'teach', 'feed'].includes(g.id) || (g.id === 'survive' && !V.hunt && G.chapter >= 6 && p.health > 80))) && p.hunger < 96;
  const hungry = p.hunger < 62 || (P.owned && P.food < 45 && p.hunger < 90) || needKill, tired = p.health < 45 || p.stamina < 12;
  if (p.act === 'rest') {
    A.note = 'rust';
    const up = p.thirst < 22 || (p.hunger < 25 && p.health > 30) || (p.stamina > 92 && p.health > 78 && G.heat < 0.3 && !(G.night && !hungry && p.thirst > 40));
    if (up) rest(inp, false); return;
  }
  // ---------- dorst ----------
  if (p.thirst < 38) {
    const h = W.nearestHole(p.x, p.z); A.note = 'zoekt water'; stalk(inp, false);
    if (G.hint && G.hint[1] === 'Drinken') { inp.actPressed = true; return; }
    if (h) { toward(inp, h.x, h.z); inp.sprint = false; } return;
  }
  if (tired && !hungry) { rest(inp, true); return; }
  // ---------- eten wat er ligt ----------
  if (p.hunger < 80) { let c = null, bd = 140; for (const k of G.carcasses) if (k.meat > 8) { const d = dist(k, p); if (d < bd) { bd = d; c = k; } } if (c) { A.note = 'loopt naar prooi'; stalk(inp, false); if (G.hint && G.hint[1].startsWith('Eten')) { inp.actPressed = true; return; } toward(inp, c.x, c.z); return; } }
  // ---------- jagen ----------
  if (hungry && !tired) {
    if (!A.herd || !A.herd.members.length || A.t > A.until) {
      let best = null, bs = 1e9; const helpers = P.owned && P.follow ? P.lions.filter(l => !l.child && dist(l, p) < 40).length : 0;
      const cow = G.chapter >= 6 && G.goals.some(g => g.id === 'survive' && !g.done) && !V.hunt;
      for (const h of G.herds) { if ((h.dom && !cow) || !h.members.length || h.kind === 'baviaan') continue; const S = h.members[0].S; if (S.need && helpers < S.need) continue; const s = dist(h, p) - (h.dom ? 900 : 0) + (A.bad.get(h) > A.t ? 400 : 0) + (S.big && !helpers ? 60 : 0); if (s < bs) { bs = s; best = h; } }
      A.herd = best; A.q = null; A.ph = 'walk'; A.until = A.t + 170; if (best && A.last && A.last !== best) A.bad.set(A.last, A.t + 240); A.last = best;
    }
    const h = A.herd; if (!h) { rest(inp, true); return; }
    let q = A.q; if (!q || q.state === 'down' || q.hide > 0 || !h.members.includes(q)) { q = null; let bd = 1e9; for (const m of h.members) { if (m.hide > 0) continue; const d = dist(m, p); if (d < bd) { bd = d; q = m; } } A.q = q; }
    if (!q) { A.herd = null; return; }
    const d = dist(q, p); A.note = 'jaagt op ' + q.S.pl;
    if (d > 60) { A.ph = 'walk'; stalk(inp, false); toward(inp, q.x + G.wind.x * 28, q.z + G.wind.z * 28); return; }
    if (A.ph === 'walk') { A.ph = 'stalk'; }
    if (A.ph === 'stalk') { stalk(inp, true); toward(inp, d > 30 ? q.x + G.wind.x * 18 : q.x, d > 30 ? q.z + G.wind.z * 18 : q.z); if (d < 12.5 || q.state === 'flee') A.ph = 'sprint'; return; }
    toward(inp, q.x + Math.cos(q.h) * q.speed * 0.35, q.z + Math.sin(q.h) * q.speed * 0.35); inp.sprint = true;
    if (d < 8.5) inp.leapPressed = true;
    if (p.tired || d > 55) { A.bad.set(h, A.t + 200); A.herd = null; }
    return;
  }
  stalk(inp, false);
  // ---------- hoofdstukdoelen ----------
  const dden = dist(P.den, p);
  if (G.chapter === 2 && !P.owned) {
    if (p.health < 85 || p.stamina < 60) { rest(inp, true); return; }
    A.note = 'daagt de koning uit'; if (G.hint && G.hint[1].startsWith('Daag')) { inp.actPressed = true; return; } toward(inp, P.kingGone ? P.den.x : P.king.x, P.kingGone ? P.den.z : P.king.z); return;
  }
  if (P.owned) {
    const I = RL.intr;
    if (I && I.st !== 'off' && I.st !== 'flee' && G.chapter >= 4 && p.health > 55) { A.note = 'verjaagt indringer'; if (dist(I.e, p) < 30 && Math.floor(A.t * 30) % 50 === 0) inp.roarPressed = true; if (G.hint && G.hint[1].startsWith('Val')) inp.actPressed = true; toward(inp, I.e.x, I.e.z); inp.sprint = dist(I.e, p) > 40; return; }
    if (G.night || G.heat > 0.35) { if (dden > 30) { A.note = 'naar het hol'; toward(inp, P.den.x + 6, P.den.z + 4); } else rest(inp, true); return; }
    const open = (id) => G.goals.some(g => g.id === id && !g.done), fit = p.health > 88 && p.stamina > 60;
    // rivaliserende koningen uitdagen
    if (!RL.rivalDown && RL.rival.st === 'home' && (open('rival') || open('allp')) && !open('realm') && !open('r12')) {
      if (!fit) { rest(inp, true); return; }
      A.note = 'daagt de Rode Manen uit'; if (G.hint && G.hint[1].startsWith('Daag')) { inp.actPressed = true; return; } toward(inp, RL.rival.king.x, RL.rival.king.z); return;
    }
    if (open('see')) { A.note = 'verkent het dorp'; toward(inp, V.x + 40, V.z + 40); return; }
    if (G.chapter >= 7 && (open('all') || open('allp') || open('peace'))) {
      const t = TR.list.filter(o => !o.down && !o.peace && o.st === 'home').sort((a, b) => dist(a.king, p) - dist(b.king, p))[0];
      if (t) { if (!fit) { rest(inp, true); return; } A.note = 'gaat naar de ' + t.name; if (G.hint && G.hint[1].includes('Sluit vrede')) { inp.actPressed = true; return; } if (G.hint && G.hint[1].includes('daag hem uit')) { inp.roarPressed = true; return; } toward(inp, t.king.x, t.king.z); return; }
    }
    { const wk = RL.reg.filter(r => r.own === 1 && r.claim < 45).sort((a, b) => dist(a, p) - dist(b, p))[0];
      if (wk && p.health > 60) { A.note = 'onderhoudt grens'; toward(inp, wk.x, wk.z); if (regAt(p.x, p.z) === wk && G.hint && G.hint[0] === 'T') inp.markPressed = true; return; } }
    if (G.chapter >= 4 && RL.count < 12 && p.health > 60) {
      // markeer het dichtstbijzijnde vrije gebied naast je rijk
      let M = A.mark; if (!M || M.r.own !== 0 || !RL.reg.some(o => o.own === 1 && Math.abs(o.i - M.r.i) <= 1 && Math.abs(o.j - M.r.j) <= 1)) { const c = RL.reg.filter(r => r.land && r.own === 0 && RL.reg.some(o => o.own === 1 && Math.abs(o.i - r.i) <= 1 && Math.abs(o.j - r.j) <= 1)).sort((a, b) => dist(a, p) - dist(b, p))[0]; M = A.mark = c ? { r: c, n: 0 } : null; }
      if (M) { A.note = 'markeert gebied'; const tx = M.r.x + (M.r.claim > 0 ? 38 : -20), tz = M.r.z + (M.r.claim > 0 ? 20 : -15); const d = toward(inp, tx, tz); if (regAt(p.x, p.z) === M.r && G.hint && G.hint[0] === 'T' && (d < 12 || (A.t % 6 < 0.05))) { inp.markPressed = true; inp.mx = inp.mz = 0; } return; }
    }
    if (dden > 60) { A.note = 'naar het hol'; toward(inp, P.den.x + 6, P.den.z + 4); return; }
    A.note = 'bij de troep'; if (p.stamina < 90 || p.health < 90) rest(inp, true); return;
  }
  // zwerver zonder doel: rust uit, 's nachts slapen
  A.note = 'rust uit'; if (G.night || p.stamina < 85 || p.health < 85 || G.heat > 0.3) rest(inp, true); else if (G.chapter === 1 && !G.goals.find(g => g.id === 'drink').done) { const h = W.nearestHole(p.x, p.z); if (G.hint && G.hint[1] === 'Drinken') inp.actPressed = true; else if (h) toward(inp, h.x, h.z); }
}
