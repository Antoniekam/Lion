// ===== diplomatie: twee andere troepen met eigen gebied en karakter (hoofdstuk 7) =====
import * as W from './world.js';
import { G, steer, emit, goal } from './game.js';
import { P, startDuel, go, idleAtDen, show } from './pride.js';
import { RL, regAt, mk } from './realm.js';
import { V } from './village.js';
import { clamp, lerp, angDiff } from './util.js';

// rel: -100 (vijand) .. 100 (vriend). base = waar de verhouding vanzelf naartoe schuift.
export const TR = { list: [], day: 1, start: 0 };
const DEF = [
  { id: 3, name: 'Stille Jagers', base: 5, rel: 5, wind: 0.66, dmg: 13, join: 'Neema', col: '90,170,200' },
  { id: 4, name: 'Zwarte Rotsen', base: -55, rel: -55, wind: 0.52, dmg: 18, join: 'Makena', col: '70,60,70' },
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lookAt = (e, t) => clamp(angDiff(e.h, Math.atan2(t.z - e.z, t.x - e.x)), -1.1, 1.1);
export const mood = (t) => t.down ? 'onderworpen' : t.peace ? 'bondgenoot' : t.rel < -40 ? 'vijandig' : t.rel < 25 ? 'afwachtend' : 'vriendelijk';
export const tribeOf = (id) => TR.list.find(t => t.id === id);
const on = () => P.owned && G.chapter >= 7 && !G.dead;
const add = (t, v) => { t.rel = clamp(t.rel + v, -100, 100); };

export function initTribes(scene) {
  const taken = [P.den, RL.rival.den, V, W.spawn];
  for (const d of DEF) {
    let den = null, bs = -1e9;
    for (let n = 0; n < 500; n++) {
      const x = ((n * 0.6180339 + d.id * 0.37) % 1 - 0.5) * (W.SIZE - 260), z = ((n * 0.7548776 + d.id * 0.11) % 1 - 0.5) * (W.SIZE - 260);
      if (W.heightAt(x, z) < 1.2 || W.rockAt(x, z) > 0.1 || W.blocked(x, z, 4) || regAt(x, z).own) continue;
      const m = Math.min(...taken.map(o => Math.hypot(o.x - x, o.z - z))); if (m < 230) continue;
      const s = Math.min(m, 420) - Math.abs(Math.hypot(x - P.den.x, z - P.den.z) - 430) * 0.3; if (s > bs) { bs = s; den = { x, z }; }
    }
    if (!den) den = { x: clamp(-P.den.x + d.id * 60, -500, 500), z: clamp(P.den.z - d.id * 80, -500, 500) };
    taken.push(den);
    const t = { ...d, den, king: mk(scene, 'leeuw', 500 + d.id * 10, den.x, den.z, 'Koning', d.name, 0), lions: [], peace: false, down: false, near: 0, fetch: null, st: 'home' };
    t.king.A.root.scale.setScalar(d.id === 4 ? 1.14 : 1.06);
    for (let i = 1; i <= 2; i++) t.lions.push(mk(scene, 'leeuwin', 500 + d.id * 10 + i, den.x + Math.cos(i * 2.2) * (3 + i), den.z + Math.sin(i * 2.2) * (3 + i), i === 1 ? d.join : 'Leeuwin', '', i));
    const rr = regAt(den.x, den.z);
    for (const r of RL.reg) if (r.land && !r.own && Math.abs(r.i - rr.i) + Math.abs(r.j - rr.j) <= 1) r.own = d.id;
    TR.list.push(t);
  }
}

export function tribeSubmit(t) { subdue(t, false); P.band = Math.min(100, P.band + 6); emit('conquer2', 'De ' + t.name + ' buigen zonder strijd: hun gebied valt je toe en ' + t.join + ' sluit zich aan', { name: t.name }); check(); }
function subdue(t, quiet) {
  t.down = true; t.peace = false; t.st = quiet ? 'gone' : 'exile'; if (quiet) t.king.A.root.visible = false;
  if (!quiet) { const rr = regAt(t.den.x, t.den.z); for (const r of RL.reg) if (r.own === t.id) { r.own = r === rr ? 1 : 0; r.claim = r === rr ? 100 : 0; } }
  const l = t.lions.shift(); if (l) { l.i = P.lions.length + 1; l.st = 'follow'; l.tired = 0; P.lions.push(l); }
}
export function tribeDuelEnd(win, D) {
  const t = TR.list.find(o => o.king === D.foe); if (!t) return;
  if (win) { subdue(t, false); P.band = Math.min(100, P.band + 10); emit('conquer2', 'De ' + t.name + ' buigen voor jou: hun gebied valt je toe en ' + t.join + ' sluit zich aan', { name: t.name }); check(); }
  else { add(t, -10); t.st = 'home'; }
}
// markeren in hun gebied is een belediging
export function tribeMark(here) {
  const t = tribeOf(here.own); if (!t) return;
  if (t.peace) { emit('info', 'Dit is het gebied van je bondgenoten, de ' + t.name); return; }
  add(t, -30); RL.markCd = 5; G.player.lock = 0.9;
  if (on() && t.st === 'home') { t.st = 'hunt'; emit('provoke', 'De koning van de ' + t.name + ' komt op je af'); } else emit('info', 'De ' + t.name + ' zijn woedend om je geurvlag');
}
function check() {
  if (TR.list.some(t => t.peace || t.down)) goal('peace');
  if (TR.list.every(t => t.peace || t.down)) goal('all');
}
export function tribeAct(p, inp) {
  if (P.duel || P.lost > 0) return false;
  for (const t of TR.list) {
    if (t.down || t.st !== 'home' || dist(t.king, p) > 14) continue;
    if (!on()) return false;
    if (t.peace) { G.hint = ['E', 'Begroet je bondgenoot']; if (inp.actPressed) emit('info', 'De koning van de ' + t.name + ' knikt je toe'); return true; }
    G.hint = ['E', (t.rel >= 25 ? 'Sluit vrede met de ' + t.name : 'Begroet de koning') + '  ·  R daag hem uit'];
    if (inp.roarPressed) { add(t, -15); startDuel(t.king, 'tribe', { wind: t.wind, dmg: t.dmg }); return true; }
    if (inp.actPressed) {
      if (t.rel >= 25) { t.peace = true; t.rel = Math.max(t.rel, 60); P.band = Math.min(100, P.band + 6); emit('peace', 'Vrede met de ' + t.name + ': zij vallen je niet meer aan en delen hun prooi', { name: t.name }); check(); }
      else emit('info', t.rel < -40 ? 'De ' + t.name + ' zijn vijandig. Laat een prooi achter in hun gebied of versla hun koning' : 'De koning vertrouwt je nog niet. Laat een prooi achter in hun gebied');
    }
    return true;
  }
  return false;
}

export function updateTribes(dt, inp) {
  const p = G.player, act = on();
  for (const t of TR.list) {
    const k = t.king, dk = dist(k, p), duelK = P.duel && P.duel.foe === k;
    if (t.st !== 'gone') {
      if (duelK) { }
      else if (t.st === 'exile') { steer(k, Math.atan2(k.z - p.z, k.x - p.x), 9, dt, 3); k.mode = 'move'; if (dk > 150) { t.st = 'gone'; k.A.root.visible = false; } }
      else if (t.st === 'hunt') {
        steer(k, Math.atan2(p.z - k.z, p.x - k.x), 9.5, dt, 4); k.mode = 'move'; k.look = 0;
        G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: t.name, hot: true });
        if (dk < 10 && !P.duel) startDuel(k, 'tribe', { wind: t.wind, dmg: t.dmg }); else if (dk > 380 || !act || P.lost > 0) t.st = 'home';
      } else if (dk < 28 && G.started && !G.dead) {
        k.speed = lerp(k.speed, 0, Math.min(1, dt * 6)); k.mode = t.peace ? 'idle' : 'alert'; k.look = lookAt(k, p);
        if (Math.abs(angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x))) > 1) k.h += angDiff(k.h, Math.atan2(p.z - k.z, p.x - k.x)) * Math.min(1, dt * 2);
        G.marks.push({ x: k.x, y: k.y + 2.5, z: k.z, text: 'Koning ' + t.name + (G.chapter >= 7 ? ' (' + mood(t) + ')' : ''), hot: t.rel < -40 && !t.peace });
        if (act && t.rel < -40 && !G.flags['pass' + t.id] && P.lost <= 0 && !P.duel && dk < 8) { t.near += dt; if (t.near > 3.5) startDuel(k, 'tribe', { wind: t.wind, dmg: t.dmg }); } else t.near = 0;
      } else idleAtDen(k, dt, t.den);
      if (t.st !== 'gone') show(k, dt);
    }
    for (const l of t.lions) {
      if (l.st === 'gone') continue;
      if (t.st === 'exile' || t.st === 'gone') { steer(l, Math.atan2(l.z - p.z, l.x - p.x), 8, dt, 3); l.mode = 'move'; if (dist(l, p) > 150) { l.st = 'gone'; l.A.root.visible = false; continue; } }
      else if (duelK) { l.speed = lerp(l.speed, 0, Math.min(1, dt * 5)); l.mode = 'idle'; l.look = lookAt(l, k); }
      else if (t.fetch && l === t.lions[0]) {
        // een leeuwin haalt het geschenk op
        const c = t.fetch; l.mode = 'move'; l.look = 0;
        if (c.meat <= 0 || !G.carcasses.includes(c)) t.fetch = null;
        else if (go(l, c.x, c.z, 5, dt) < 3) { c.meat = 0; t.fetch = null; add(t, 28); l.st = 'rest'; l.timer = 6; emit('gift', 'De ' + t.name + ' nemen je prooi aan: ' + (t.rel >= 25 ? 'hun koning wil nu vrede sluiten' : 'het vertrouwen groeit'), { name: t.name }); }
      }
      else { idleAtDen(l, dt, t.den); l.look = dist(l, p) < 20 ? lookAt(l, p) : 0; }
      show(l, dt);
    }
    if (!act || t.down) continue;
    // geschenk: een prooi die je in hun gebied laat liggen
    if (!t.fetch && !t.peace && t.st === 'home') for (const c of G.carcasses) if (c.meat > 15 && !c.gift && regAt(c.x, c.z).own === t.id && dist(c, p) > 40) { c.gift = true; t.fetch = c; break; }
  }
  if (!act) { TR.day = G.day; return; }
  if (!TR.start) TR.start = G.day;
  // wegwijzer naar de dichtstbijzijnde troep waar nog iets te doen valt
  const open = TR.list.filter(t => !t.down && !t.peace && t.st === 'home').sort((a, b) => dist(a.den, p) - dist(b.den, p))[0];
  if (open && dist(open.den, p) > 45 && !P.duel) G.pointers.push({ x: open.den.x, z: open.den.z, label: G.flags['known' + open.id] ? open.name : 'Onbekende troep' });
  if (G.day !== TR.day) {
    TR.day = G.day;
    for (const t of TR.list) {
      if (t.down) continue;
      if (t.peace) { P.food = Math.min(100, P.food + 8); continue; }
      t.rel += Math.sign(t.base - t.rel) * Math.min(4, Math.abs(t.base - t.rel));
      if (t.rel < -40 && !G.flags['border' + t.id]) {
        // vijandige troep pikt een grensgebied in
        let best = null, bd = 1e9; for (const r of RL.reg) if (r.own === 1 && r !== RL.home) { const d = dist(r, t.den); if (d < bd) { bd = d; best = r; } }
        if (best) { best.own = t.id; best.claim = 0; emit('raid', 'De ' + t.name + ' hebben een gebied van je ingenomen'); }
      }
    }
    const g = G.goals.find(o => o.id === 'year'); if (g && !g.done) { const n = Math.min(YEARN, G.day - TR.start); g.text = 'Regeer een heel jaar over de savanne (' + n + '/' + YEARN + ' dagen)'; if (n >= YEARN) goal('year'); }
  }
}
const YEARN = 6;

export function saveTribes() { return { start: TR.start, t: TR.list.map(t => ({ rel: t.rel, peace: t.peace, down: t.down })) }; }
export function loadTribes(s) {
  if (!s) return; TR.start = s.start || 0; TR.day = G.day;
  TR.list.forEach((t, n) => { const o = s.t && s.t[n]; if (!o) return; t.rel = o.rel; t.peace = !!o.peace; if (o.down && !t.down) subdue(t, true); });
}
