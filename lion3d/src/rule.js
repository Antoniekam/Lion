// ===== koningschap: beleid, verdragen en reputatie, aartsvijand, prinsen, wildstand, bevelen, titels =====
import * as W from './world.js';
import { G, emit, goal, steer } from './game.js';
import { SPECIES } from './animals.js';
import { P, startDuel, go, show, idleAtDen } from './pride.js';
import { RL, RN, regAt, mk } from './realm.js';
import { TR, mood, tribeSubmit } from './tribes.js';
import { D, young } from './dynasty.js';
import { V } from './village.js';
import { SE } from './season.js';
import { addTab, adults, denCount, DN } from './den.js';
import { L, kingAge, kingStage, KING_TRAIT, abdicate } from './life.js';
import { H, addXp, addFame, logAdd, ach, rank, STARS, RANKS, tip, FAME_AT } from './hero.js';
import { rng, clamp, lerp, angDiff, TAU } from './util.js';

const R = rng(8088);
export const POL = {
  risk: ['Risico bij de jacht', ['Voorzichtig', 'Normaal', 'Gedurfd'], ['Jagers slagen minder vaak, maar raken nooit gewond', 'Gewone kans, zelden gewond', 'Jagers slagen vaker, maar raken geregeld gewond']],
  hunt: ['Wanneer jagen', ['Overdag', "'s Nachts", 'Altijd'], ['Jagers gaan alleen overdag op pad', "Alleen 's nachts: betere kans, maar het hol is dan zwakker bewaakt", 'Jagers gaan op pad zodra het kan']],
  meat: ['Vlees verdelen', ['Koning eerst', 'Gelijk', 'Welpen eerst'], ['Jij eet sneller je buik vol, de troepband lijdt eronder', 'Iedereen eet gelijk', 'Welpen herstellen en groeien sneller, jij eet trager']],
  retreat: ['Terugtrekken in een duel', ['Vroeg', 'Normaal', 'Tot het uiterste'], ['Je geeft op bij 30 gezondheid', 'Je geeft op bij 18 gezondheid', 'Je vecht door tot 8 gezondheid: meer kans, maar levensgevaarlijk']],
  expand: ['Uitbreiden', ['Uit', 'Aan'], ['Je markeert alles zelf', 'Wachters houden grenzen op peil en markeren om de dag een aangrenzend gebied']],
  poach: ['Stropen', ['Uit', 'Aan'], ['Jagers blijven uit andermans gebied', 'Jagers jagen ook bij andere troepen: meer voedsel, maar de verhouding verslechtert']],
  cattle: ['Vee roven', ['Uit', 'Aan'], ['Jagers laten het vee met rust', 'Jagers pakken soms vee: veel voedsel, maar het dorp wordt kwaad']],
  seasonDen: ['Seizoenshol', ['Uit', 'Aan'], ['De troep blijft het hele jaar bij het hol', 'In de droge tijd trekken de jagers naar de rivier: betere jacht, maar grenzen vervagen sneller']],
};
export const RU = {
  pol: { risk: 1, hunt: 2, meat: 1, retreat: 1, expand: 0, poach: 0, cattle: 0, seasonDen: 0 }, stance: { 3: 1, 4: 1 }, rep: { trust: 30, awe: 10 }, mem: [], tre: { 3: {}, 4: {} }, gift: {}, known: {},
  nem: null, foe: null, role: null, princes: [], vassals: 0, day: 0, hold: 0, won: false, bastard: false, nomad: null, ally: false, lowGame: null, scene: null, expandDay: 0, retakeDay: 0, wealth: 50, fear: 0,
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const remember = (t, text, d) => { RU.mem.push([G.day, t.id, text, d]); if (RU.mem.length > 40) RU.mem.shift(); };
const rel = (t, v) => { t.rel = clamp(t.rel + v, -100, 100); };
const tname = (t) => (RU.known[t.id] ? t.name : 'Onbekende troep');
const adj = (r) => RL.reg.some(o => o.own === 1 && Math.abs(o.i - r.i) <= 1 && Math.abs(o.j - r.j) <= 1);
export const capOf = () => Math.min(10, 4 + Math.floor(RL.count / 2));
export const queen = () => adults().slice().sort((a, b) => (b.hx || 0) - (a.hx || 0))[0];
export const HX = ['leerling', 'jaagster', 'ervaren jaagster', 'meesterjager'];
export const hxLvl = (l) => ((l.hx || 0) >= 16 ? 3 : (l.hx || 0) >= 8 ? 2 : (l.hx || 0) >= 3 ? 1 : 0);
function title() {
  if (!P.owned) return 'Zwerver';
  if (RU.won) return 'Koning van de Serengeti';
  const allies = TR.list.filter(t => t.peace || t.down).length + (RL.rivalDown ? 1 : 0);
  return RL.count >= 8 && allies >= 1 ? 'Heerser van de vlakte' : 'Koning';
}
function flags() {
  const p = RU.pol, f = G.flags;
  f.retreat = [30, 18, 8][p.retreat]; f.risk = [-0.08, 0, 0.12][p.risk]; f.huntTime = p.hunt; f.poach = p.poach; f.cattle = p.cattle; f.seasonDen = p.seasonDen && SE.dry; f.cap = capOf();
  f.cubFood = p.meat === 2 ? 1.5 : 1; G.mod.eat = p.meat === 0 ? 1.25 : p.meat === 2 ? 0.85 : 1;
  for (const t of TR.list) { f['known' + t.id] = !!RU.known[t.id]; f['pass' + t.id] = !!RU.tre[t.id].pass; f['border' + t.id] = !!RU.tre[t.id].border || RU.rep.awe >= 60; }
  f.allies = TR.list.filter(t => RU.tre[t.id].ally && !t.down).length + RU.vassals;
}

export function initRule(scene) {
  RU.scene = scene;
  RU.foe = mk(scene, 'leeuw', 606, 0, 0, 'Uitdager', 'Uitdager', 0);
  const nx = W.spawn.x + 60, nz = W.spawn.z - 40; RU.nomad = mk(scene, 'leeuw', 707, nx, nz, 'Kito', 'Zwerver', 0); RU.nomad.A.root.scale.setScalar(0.93); RU.nomad.home = { x: nx, z: nz }; RU.nomad.eat = 0;
  for (const r of RL.reg) r.game = 60 + ((r.i * 37 + r.j * 91) % 35);
  G.hooks.regrow = (hd) => !SE.severe && (regAt(hd.x, hd.z).game > 35 || hd.dom);
  G.hooks.star = (n) => {
    if (n === 1) G.flags.intrSlow = true; else if (n === 2) { for (const t of TR.list) rel(t, 10); RU.rep.trust += 5; } else if (n === 4) G.flags.awe = true;
    else if (n === 3 && P.owned) { const l = mk(scene, 'leeuwin', 650, G.player.x + 8, G.player.z + 6, 'Wanjiru', '', P.lions.length + 1); l.st = 'follow'; P.lions.push(l); emit('info', 'Wanjiru, een zwervende leeuwin, sluit zich bij je troep aan'); logAdd('Wanjiru sluit zich aan'); }
  };
  G.hooks.prince = (name, bastard) => { RU.princes.push({ name, loy: bastard ? 30 : 60, str: 40 + Math.round(R() * 30), mission: null, idle: 0, bastard: !!bastard }); logAdd(name + ' is volwassen: een prins'); tip('prince', 'Je zoon is nu prins: geef hem een opdracht in het hol (H) onder Dynastie'); };
  G.hooks.duelEnd = duelEnd; G.hooks.tripDone = tripDone; G.hooks.rule = ruleEvent;
  addTab({ id: 'king', o: 2, title: 'Koning & rijk', render: renderKing, click: () => { } });
  addTab({ id: 'dyn', o: 3, title: 'Dynastie', need: () => P.owned, render: renderDyn, click: clickDyn });
  addTab({ id: 'dip', o: 4, title: 'Diplomatie', need: () => P.owned, render: renderDip, click: clickDip });
  addTab({ id: 'land', o: 5, title: 'Gebied', render: renderLand, click: () => { } });
  addTab({ id: 'pol', o: 6, title: 'Beleid', need: () => P.owned, render: renderPol, click: (d) => { if (d.a === 'pol') RU.pol[d.k] = +d.v; flags(); } });
  flags();
}

// gebeurtenissen die het rijk raken
function ruleEvent(e) {
  const t = e.type, p = G.player;
  if (t === 'kill') { const r = regAt(e.x, e.z), S = SPECIES[e.kind] || {}; if (!S.dom) { r.game = Math.max(0, r.game - (S.big ? 10 : 7)); if (r.game < 30 && RU.lowGame !== r) { RU.lowGame = r; emit('info', 'De wildstand raakt hier uitgeput: jaag een tijd in een ander gebied'); } } else { RU.wealth = Math.max(0, RU.wealth - 10); RU.fear = Math.min(100, RU.fear + 8); } }
  else if (t === 'conquer' || t === 'conquer2') { RU.rep.awe = Math.min(100, RU.rep.awe + 15); if (!RU.nem) { RU.nem = { name: t === 'conquer' ? 'de verdreven koning van de Rode Manen' : 'de verdreven koning van de ' + e.name, day: G.day + 2, st: 'wait', n: 0 }; } }
  else if (t === 'peace') { RU.rep.trust = Math.min(100, RU.rep.trust + 8); const tr = TR.list.find(o => o.name === e.name); if (tr) remember(tr, 'Vrede gesloten', 0); }
  else if (t === 'gift') { RU.rep.trust = Math.min(100, RU.rep.trust + 3); const tr = TR.list.find(o => o.name === e.name); if (tr) remember(tr, 'Prooi achtergelaten als geschenk', 28); }
  else if (t === 'provoke') { for (const tr of TR.list) if (tr.st === 'hunt') { remember(tr, 'Geurvlag in hun gebied gezet', -30); if (RU.tre[tr.id].border) { RU.tre[tr.id].border = false; RU.rep.trust = Math.max(0, RU.rep.trust - 15); emit('info', 'Je hebt het grensverdrag met de ' + tr.name + ' geschonden: je naam lijdt eronder'); } } }
  else if (t === 'raid' && /indringer/.test(e.text)) RU.bastard = true;
  else if (t === 'litter' && RU.bastard) { RU.bastard = false; const c = D.cubs.find(o => o.male); if (c) { c.bastard = true; logAdd('Een van de welpen lijkt verdacht veel op de zwerver'); } }
  else if (t === 'crown') { if (RU.ally) emit('info', 'Kito blijft als bondgenoot bij je hol waken'); }
  else if (t === 'duel' && RU.ally && P.duel && P.duel.kind === 'king') { P.duel.foe.hp = P.duel.foe.maxhp * 0.8; emit('info', 'Kito leidt de koning af: die begint verzwakt aan het duel'); }
  else if (t === 'dragend') { if (P.owned && dist(p, P.den) < 28) { P.band = Math.min(100, P.band + 4); emit('fed', 'De troep valt aan op de prooi die je naar het hol sleepte'); emit('info', 'De troep valt aan op de prooi die je naar het hol sleepte'); } }
  else if (t === 'manhit') RU.fear = Math.min(100, RU.fear + 25);
}
function tripDone(l, T) {
  l.hx = (l.hx || 0) + (T.ok ? 1 : 0.3);
  const r = regAt(T.h.x, T.h.z); if (T.ok && !T.h.dom) r.game = Math.max(0, r.game - 3);
  if (T.ok && r.own > 2 && G.flags.poach) { const t = TR.list.find(o => o.id === r.own); if (t && !t.down) { rel(t, -5); remember(t, 'Jouw jagers stroopten in hun gebied', -5); if (RU.tre[t.id].border) { RU.tre[t.id].border = false; RU.rep.trust = Math.max(0, RU.rep.trust - 10); } } }
  if (T.ok && T.h.dom) { V.anger = Math.min(100, V.anger + 22); RU.wealth = Math.max(0, RU.wealth - 8); if (!V.hunt && V.huntDelay <= 0 && V.anger >= 35) V.huntDelay = 30; }
  if (!T.ok && RU.pol.risk === 2 && R() < 0.3) { l.hurtT = 400; emit('info', l.name + ' is gewond geraakt bij de jacht en moet herstellen'); } else if (!T.ok && RU.pol.risk === 1 && R() < 0.06) l.hurtT = 250;
}
function duelEnd(win, Dd) {
  const e = RU.foe, k = Dd.kind; e.st = 'exile'; e.t = 20;
  if (k === 'practice') { G.player.health = Math.max(G.player.health, RU.hp0 || 50); emit('info', win ? 'Goed gevochten: je oefenpartner druipt af' : 'Oefening voorbij'); RU.role = 'leave'; return; }
  if (k === 'nemesis') {
    const N = RU.nem;
    if (win) { N.st = 'done'; RU.rep.awe = Math.min(100, RU.rep.awe + 12); emit('won', 'Je aartsvijand is voorgoed verslagen'); emit('duelwon'); addFame(20); logAdd('Aartsvijand verslagen: ' + N.name); }
    else { N.st = 'wait'; N.day = G.day + 2; let best = null, bd = 0; for (const r of RL.reg) if (r.own === 1 && r !== RL.home) { const d = dist(r, P.den); if (d > bd) { bd = d; best = r; } } if (best) { best.own = 0; best.claim = 0; } emit('raid', 'Je aartsvijand verjaagt je uit een gebied en komt terug'); }
  } else if (k === 'prince') {
    const pr = RU.princes.find(o => o.rebel);
    if (win) { emit('won', (pr ? pr.name : 'Je zoon') + ' buigt het hoofd en verlaat de troep'); emit('duelwon'); RU.rep.awe = Math.min(100, RU.rep.awe + 5); }
    else { let n = 0; for (const r of RL.reg) if (r.own === 1 && r !== RL.home && n < 2) { r.own = 0; r.claim = 0; n++; } emit('raid', (pr ? pr.name : 'Je zoon') + ' wint en neemt een deel van je rijk mee'); }
    if (pr) RU.princes.splice(RU.princes.indexOf(pr), 1);
  }
  RU.role = 'leave';
}
function summon(role, o) {
  const p = G.player, e = RU.foe; let a = R() * TAU;
  for (let n = 0; n < 20; n++, a += 0.5) { const x = p.x + Math.cos(a) * (o.d || 60), z = p.z + Math.sin(a) * (o.d || 60); if (W.heightAt(x, z) > 0.8 && !W.blocked(x, z, 2)) { e.x = x; e.z = z; break; } }
  e.maxhp = o.hp || 100; e.hp = e.maxhp; e.title = o.title; e.st = 'come'; RU.role = role; RU.foeO = o; e.A.root.scale.setScalar(o.s || 1);
}
export function practice() {
  if (P.duel || RU.role || G.dead || !G.started) return; RU.hp0 = G.player.health;
  summon('practice', { d: 18, hp: 70, title: 'Oefenpartner', wind: 0.75, dmg: 0, s: 0.95 }); emit('info', 'Een jonge leeuw wil stoeien: ontwijk bij het uitroepteken en sla terug als hij herstelt');
}

// ---------- bevelen aan de troep ----------
export function command(type) {
  if (!P.owned || G.dead) return;
  if (type === 'wait') { P.cmd = P.cmd && P.cmd.type === 'wait' ? null : { type, t: 1e9 }; emit('info', P.cmd ? 'De troep wacht hier op je' : 'De troep komt weer in beweging'); return; }
  P.cmd = { type, t: type === 'def' ? 70 : 50 };
  for (const l of P.lions) l.trip = null;
  emit('info', type === 'def' ? 'Verdedig het hol: alle leeuwinnen keren terug naar het hol' : 'Je roept de troep: iedereen komt naar je toe');
}

export function updateRule(dt, inp, tscale) {
  const p = G.player, on = P.owned && !G.dead; flags(); H.title = title();
  if (P.cmd) { P.cmd.t -= dt; if (P.cmd.t <= 0) P.cmd = null; } G.flags.defend = !!(P.cmd && P.cmd.type === 'def') || RU.ally;
  const here = regAt(p.x, p.z); G.home = P.owned && here.own === 1;
  // troepen leren kennen
  for (const t of TR.list) if (!RU.known[t.id] && (here.own === t.id || dist(t.den, p) < 70)) { RU.known[t.id] = true; if (P.owned) { emit('info', 'Je ontdekt het gebied van de ' + t.name); logAdd('De ' + t.name + ' ontdekt'); } }
  // de zwerver Kito: deel een prooi en je hebt een bondgenoot
  const k = RU.nomad;
  if (k && !RU.ally && !P.owned) {
    let c = null; for (const q of G.carcasses) if (q.meat > 15 && dist(q, k) < 90 && dist(q, p) < 45) c = q;
    if (c && !p.leap) { const d = go(k, c.x + 1.6, c.z + 1.2, 4, dt); k.mode = d < 1.2 ? 'eat' : 'move'; if (d < 1.2) { k.eat += dt; c.meat -= 2 * dt; if (k.eat > 7) { RU.ally = true; addXp(10); emit('ally', 'Kito, een jonge zwerver, eet mee van je prooi. Hij zal je helpen tegen de koning'); logAdd('Vriendschap met de zwerver Kito'); } } }
    else idleAtDen(k, dt, k.home);
    if (dist(k, p) < 30) G.marks.push({ x: k.x, y: k.y + 2.3, z: k.z, text: 'Zwerver', hot: false });
    show(k, dt);
  } else if (k) {
    if (RU.ally) { const home = P.owned ? { x: P.den.x + 9, z: P.den.z - 7 } : null; if (home) idleAtDen(k, dt, home); else { const d = dist(k, p); if (d > 9) { go(k, p.x - Math.cos(p.h) * 6, p.z - Math.sin(p.h) * 6 + 3, p.speed > 7 ? 13 : 6, dt); k.mode = p.stalk ? 'stalk' : 'move'; } else { k.speed = lerp(k.speed, 0, Math.min(1, dt * 6)); k.mode = p.act === 'rest' ? 'rest' : 'idle'; } } if (dist(k, p) < 25) G.marks.push({ x: k.x, y: k.y + 2.3, z: k.z, text: 'Kito', hot: false }); show(k, dt); }
    else if (k.A.root.visible) k.A.root.visible = false;
  }
  // uitdager: aartsvijand, opstandige prins of oefenpartner
  const e = RU.foe, O = RU.foeO || {};
  if (RU.role && RU.role !== 'leave') {
    const d = dist(e, p), duel = P.duel && P.duel.foe === e;
    if (!duel) {
      steer(e, Math.atan2(p.z - e.z, p.x - e.x), d > 30 ? 9 : 4, dt, 4); e.mode = 'move'; G.marks.push({ x: e.x, y: e.y + 2.5, z: e.z, text: O.title, hot: RU.role !== 'practice' });
      if (d > 25 && RU.role !== 'practice') G.pointers.push({ x: e.x, z: e.z, label: O.title });
      if (d < 9 && !P.duel && !G.dead) startDuel(e, RU.role, { wind: O.wind || 0.6, dmg: O.dmg ?? 16, msg: O.msg });
      if (G.dead) RU.role = 'leave';
    }
    show(e, dt);
  } else if (RU.role === 'leave') { steer(e, Math.atan2(e.z - p.z, e.x - p.x), 9, dt, 3); e.mode = 'move'; show(e, dt); if (dist(e, p) > 140) { RU.role = null; e.A.root.visible = false; } }
  if (!on) { RU.day = G.day; return; }
  const N = RU.nem;
  if (N && N.st === 'wait' && G.day >= N.day && !RU.role && !P.duel && G.chapter >= 4) { N.st = 'hunt'; N.n++; summon('nemesis', { d: 170, hp: 125 + N.n * 10, title: 'Aartsvijand', wind: 0.5, dmg: 19, s: 1.13, msg: 'Het duel met je aartsvijand begint' }); emit('nemesis', 'Je aartsvijand is terug: ' + N.name + ' wil wraak'); logAdd('De aartsvijand keert terug'); }
  // nieuwe dag
  if (G.day !== RU.day) {
    RU.day = G.day; const dry = SE.dry;
    for (const r of RL.reg) r.game = Math.min(100, r.game + (SE.severe ? 0 : dry ? 4 : 8));
    RU.wealth = clamp(RU.wealth + (V.herd.members.length + (V.herd.members.length > 5 ? 2 : -4)) * 0.8, 0, 100); RU.fear = Math.max(0, RU.fear - 6); V.herd.max = RU.wealth > 70 ? 9 : RU.wealth < 25 ? 5 : 7; G.flags.vilFear = RU.fear; G.flags.vilWealth = RU.wealth;
    // uitbreiden: wachters houden grenzen op peil en markeren zelf
    if (RU.pol.expand && denCount('wachter') > 0 && P.band > 40) {
      for (const r of RL.reg) if (r.own === 1) r.claim = Math.min(100, r.claim + 12);
      if (G.day - RU.expandDay >= 2 && RL.count < capOf() * 2) { const c = RL.reg.filter(r => r.land && r.own === 0 && adj(r)).sort((a, b) => dist(a, P.den) - dist(b, P.den))[0]; if (c) { c.own = 1; c.claim = 70; RU.expandDay = G.day; emit('claim', 'Je wachters hebben een gebied gemarkeerd'); } }
    }
    if (G.flags.seasonDen) for (const r of RL.reg) if (r.own === 1 && r !== RL.home) r.claim -= 3;
    // houding tegenover andere troepen
    for (const t of TR.list) {
      if (t.down) continue; const s = RU.stance[t.id];
      if (s === 0 && !t.peace) { rel(t, 3); if (P.food > 50 && G.day % 2 === 0) { P.food -= 8; rel(t, 8); remember(t, 'Je jagers lieten een geschenk achter', 8); } }
      if (s === 2) { rel(t, -6); if (t.peace) { t.peace = false; RU.tre[t.id] = {}; RU.rep.trust = Math.max(0, RU.rep.trust - 20); remember(t, 'Je hebt de vrede verbroken', -30); emit('raid', 'Je vijandige houding breekt de vrede met de ' + t.name); }
        if (P.band > 55 && denCount('wachter') > 0 && G.day - RU.retakeDay >= 2) { const c = RL.reg.filter(r => r.own === t.id && adj(r) && r !== regAt(t.den.x, t.den.z))[0]; if (c) { c.own = 1; c.claim = 60; RU.retakeDay = G.day; emit('claim', 'Je wachters veroveren een gebied op de ' + t.name); remember(t, 'Jouw troep nam een gebied van hen in', -10); rel(t, -10); } } }
      if (RU.tre[t.id].ally) P.food = Math.min(100, P.food + 6);
    }
    P.food = Math.min(100, P.food + RU.vassals * 4);
    // prinsen
    for (const pr of RU.princes.slice()) {
      if (pr.mission) {
        if (G.day >= pr.mission.until) {
          const m = pr.mission; pr.mission = null; pr.idle = 0;
          if (m.type === 'land') { const ok = R() < 0.4 + pr.str / 150, c = RL.reg.filter(r => r.land && adj(r) && (r.own === 0 || (r.own > 2 && TR.list.find(t => t.id === r.own && t.rel < -40 && !t.peace))) && r.own !== 1).sort((a, b) => dist(a, P.den) - dist(b, P.den))[0];
            if (ok && c) { c.own = 1; c.claim = 100; pr.loy = Math.min(100, pr.loy + 10); pr.str += 5; emit('claim', 'Prins ' + pr.name + ' heeft een gebied voor je veroverd'); logAdd('Prins ' + pr.name + ' verovert een gebied'); } else { pr.loy -= 5; emit('info', 'Prins ' + pr.name + ' keert zonder succes terug'); } }
          else { pr.loy = Math.min(100, pr.loy + 6); emit('info', 'Prins ' + pr.name + ' is terug van zijn verkenning'); }
        }
      } else { pr.idle++; if (pr.idle > 1) pr.loy -= pr.bastard ? 9 : 6;
        if (pr.loy < 20 && !RU.role && !P.duel) { pr.rebel = true; summon('prince', { d: 70, hp: 80 + pr.str * 0.5, title: 'Prins ' + pr.name, wind: 0.62, dmg: 15, msg: 'Je eigen zoon daagt je uit' }); emit('nemesis', 'Prins ' + pr.name + ' komt in opstand en daagt je uit'); logAdd('Prins ' + pr.name + ' komt in opstand'); } }
    }
    if (H.kingDay && G.day - H.kingDay >= 6) ach('year');
    if (RL.count >= 10) ach('realm10');
    // hoofdstuk 8: het hele land
    if (G.chapter === 8) { const g = G.goals.find(o => o.id === 'hold'); const ok = G.goals.find(o => o.id === 'r12').done && G.goals.find(o => o.id === 'allp').done && RL.count >= 12; RU.hold = ok ? RU.hold + 1 : 0; if (g && !g.done) { g.text = 'Houd je rijk 2 dagen bijeen (' + Math.min(2, RU.hold) + '/2)'; if (RU.hold >= 2) goal('hold'); } }
  }
  if (G.chapter === 8) {
    const g = G.goals.find(o => o.id === 'r12'); if (g && !g.done) { g.text = 'Breid je rijk uit tot 12 gebieden (' + Math.min(12, RL.count) + '/12)'; if (RL.count >= 12) goal('r12'); }
    if (TR.list.every(t => t.peace || t.down) && RL.rivalDown) goal('allp');
    if (G.chapterDone && !RU.won) { RU.won = true; ach('serengeti'); addFame(50); logAdd(H.name + ' is Koning van de Serengeti'); emit('victory', 'Je heerst over de hele savanne. Je verhaal gaat verder zolang je dynastie standhoudt'); }
  }
  for (const l of P.lions) if (l.hurtT > 0) l.hurtT -= dt * tscale;
}

// ---------- schermen in het hol ----------
const esc = (s) => String(s).replace(/</g, '&lt;');
const bar = (lbl, v, col, txt) => `<div class="dr"><span>${lbl}</span><i><b style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${col}"></b></i><em>${txt}</em></div>`;
function renderKing() {
  const st = H.stats, nx = RANKS.find(r => r[0] > H.xp), lv0 = 20 * (H.lvl - 1) * H.lvl, lv1 = 20 * H.lvl * (H.lvl + 1), allies = TR.list.filter(t => t.peace || t.down).length + (RL.rivalDown ? 1 : 0);
  let h = `<div class="kv"><b>${esc(H.name)}${H.nick ? ' ' + H.nick : ''}</b> · ${H.title}${D.gen > 1 ? ' · generatie ' + D.gen : ''}<small>${rank()}${nx ? ' (volgende rang: ' + nx[1] + ' bij ' + nx[0] + ' ervaring)' : ''} · dag ${G.day}${H.kingDay ? ' · koning sinds dag ' + H.kingDay : ''}</small></div><div class="dg">`;
  h += bar('Niveau ' + H.lvl, (H.xp - lv0) / (lv1 - lv0), '#e0a040', Math.floor(H.xp) + ' / ' + lv1 + ' ervaring') + bar('Faam', H.stars >= 5 ? 1 : (H.fame - (FAME_AT[H.stars - 1] || 0)) / (FAME_AT[H.stars] - (FAME_AT[H.stars - 1] || 0)), '#f0c76a', '★'.repeat(H.stars) + '☆'.repeat(5 - H.stars) + ' ' + Math.floor(H.fame));
  h += bar('Reserve', H.cond / 100, '#c9873a', Math.round(H.cond) + ' · vet voor magere dagen') + bar('Littekens', H.scars / 6, '#b8564a', H.scars + ' · +' + H.scars * 2 + '% kracht');
  if (P.owned) h += bar('Vertrouwen', RU.rep.trust / 100, '#7aa8e0', Math.round(RU.rep.trust) + ' · hoe andere troepen je woord wegen') + bar('Ontzag', RU.rep.awe / 100, '#b07ad0', Math.round(RU.rep.awe) + ' · vanaf 60 pakt niemand je grond af');
  h += '</div><div class="two"><div><h4>Rijk</h4>';
  h += P.owned ? `<p>${RL.count} ${RL.count === 1 ? 'gebied' : 'gebieden'} · troep ${adults().length} van hoogstens ${capOf()} leeuwinnen (meer gebied = grotere troep)</p><p>${H.title === 'Koning' ? 'Volgende titel: Heerser van de vlakte bij 8 gebieden en één troep als bondgenoot of onderworpen (nu ' + RL.count + ' en ' + allies + ')' : H.title === 'Heerser van de vlakte' ? 'Volgende titel: Koning van de Serengeti: 12 gebieden, alle troepen bondgenoot of onderworpen, 2 dagen standhouden' : 'Hoogste titel bereikt'}</p>${RU.vassals ? '<p>Vazaltroepen van je zonen: ' + RU.vassals + ' (+' + RU.vassals * 4 + ' voedsel per dag)</p>' : ''}${RU.nem && RU.nem.st !== 'done' ? '<p class="hot">Aartsvijand: ' + RU.nem.name + (RU.nem.st === 'wait' ? ' zint op wraak' : ' jaagt op je') + '</p>' : ''}${RU.ally ? '<p>Bondgenoot: Kito waakt bij het hol</p>' : ''}` : `<p>Je hebt nog geen troep. Versla de koning bij de rotsen (hoofdstuk 2).</p>${RU.ally ? '<p>Bondgenoot: de zwerver Kito helpt je in het duel</p>' : '<p>Tip: laat de zwerver Kito mee-eten van een prooi, dan helpt hij je.</p>'}`;
  h += `<h4>Faam</h4>${STARS.map((s, i) => `<p class="${H.stars > i ? '' : 'dim'}">${H.stars > i ? '★' : '☆'} ${s}</p>`).join('')}</div>`;
  h += `<div><h4>Levensloop</h4><p>${st.kills} prooien${Object.keys(st.by).length ? ' (' + Object.keys(st.by).map(k => st.by[k] + ' ' + (SPECIES[k] ? (st.by[k] === 1 ? SPECIES[k].name.toLowerCase() : SPECIES[k].pl) : k)).join(', ') + ')' : ''}</p><p>Beste jachtscore: ${'★'.repeat(st.best) || '–'} · ${st.ambush} keer ongezien · ${st.big} grote prooien</p><p>${st.duels} duels gewonnen · ${Math.round(st.dist / 100) / 10} km gelopen · ${st.dens} holen vernietigd</p><p>${st.stolen} keer bestolen · ${st.scav} keer buit afgepakt · ${st.lost} welpen verloren</p></div></div>`;
  return h;
}
function renderDyn() {
  const q = queen(), heir = P.lions.find(l => l.heir), y = young();
  let h = `<div class="two"><div><h4>Familie</h4><p><b>${esc(H.name)}</b> · koning · generatie ${D.gen} · ${kingStage()} (dag ${Math.max(1, kingAge())} van zijn leven als volwassene${kingAge() >= L.oldAt ? ', nog ' + Math.max(0, L.endAt - kingAge()) + ' te gaan' : ''})${L.trait ? ' · ' + L.trait + ': ' + KING_TRAIT[L.trait] : ''}</p>${kingAge() >= L.oldAt && heir ? '<p><button data-a="abd">Draag het rijk over aan ' + heir.name + '</button> <small>Je speelt verder als je zoon; hij erft één vaardigheid.</small></p>' : ''}${q ? `<p><b>${q.name}</b> · koningin en leidster van de jacht (${HX[hxLvl(q)]})</p>` : ''}<p>${heir ? '<b>' + heir.name + '</b> · erfgenaam: sterf je, dan speel je als hem verder' : 'Nog geen erfgenaam: een zoon moet volwassen worden'}</p>`;
  h += `<h4>Jongen</h4>${D.cubs.length ? D.cubs.map(c => `<p>${c.name} · welp (${c.male ? 'mannetje' : 'vrouwtje'}) · ${Math.round(c.age * 200)}% gegroeid · gezondheid ${Math.round(c.hp)}</p>`).join('') : '<p class="dim">Geen welpen in het hol.' + (D.born && adults().length >= capOf() ? ' De troep is vol: meer gebied geeft ruimte voor een nieuw nest.' : P.food <= 45 ? ' Weinig voedsel: een nieuw nest laat op zich wachten.' : '') + '</p>'}${y.map(c => `<p>${c.name} · jongeling (${c.male ? 'mannetje' : 'vrouwtje'}) · ${Math.round(c.age * 100)}% volwassen</p>`).join('')}`;
  h += `<h4>Voorvaders</h4>${H.gens.length ? H.gens.map((g, i) => `<p>Generatie ${i + 1}: ${esc(g.name)} · ${g.title} · ${g.days} dagen · ${g.kills} prooien</p>`).join('') : '<p class="dim">Jij bent de eerste van je lijn.</p>'}</div>`;
  h += `<div><h4>Prinsen</h4>${RU.princes.length ? '' : '<p class="dim">Zonen die volwassen worden terwijl je al een erfgenaam hebt, worden prins. Geef ze opdrachten, anders keren ze zich tegen je.</p>'}`;
  RU.princes.forEach((pr, i) => {
    h += `<div class="card"><b>Prins ${pr.name}</b>${pr.bastard ? ' <em>(bastaard)</em>' : ''}<small>Trouw ${Math.round(pr.loy)} · kracht ${Math.round(pr.str)} · ${pr.mission ? (pr.mission.type === 'land' ? 'verovert een gebied' : 'op verkenning') + ', terug op dag ' + pr.mission.until : 'wacht op een opdracht'}</small>`;
    if (!pr.mission) h += `<div class="bt"><button data-a="pm" data-i="${i}" data-v="scout">Verkennen</button><button data-a="pm" data-i="${i}" data-v="land">Gebied veroveren</button><button data-a="pm" data-i="${i}" data-v="own" ${RL.count >= 6 ? '' : 'disabled'}>Eigen troep geven</button><button data-a="pm" data-i="${i}" data-v="heir" ${heir ? '' : 'disabled'}>Maak erfgenaam</button></div>`;
    h += '</div>';
  });
  return h + '</div></div>';
}
const toggleDenLater = () => { DN.open && G.hooks.closeDen && G.hooks.closeDen(); };
function clickDyn(d) {
  if (d.a === 'abd') { if (abdicate()) toggleDenLater(); return; }
  if (d.a !== 'pm') return; const pr = RU.princes[+d.i]; if (!pr || pr.mission) return;
  if (d.v === 'scout') { pr.mission = { type: 'scout', until: G.day + 1 }; G.flags.scout = G.day + 1; for (const t of TR.list) RU.known[t.id] = true; emit('info', 'Prins ' + pr.name + ' verkent het land: vandaag ken je alle kuddes'); }
  else if (d.v === 'land') { pr.mission = { type: 'land', until: G.day + 2 }; emit('info', 'Prins ' + pr.name + ' trekt eropuit om een gebied te veroveren'); }
  else if (d.v === 'own' && RL.count >= 6) { const c = RL.reg.filter(r => r.own === 1 && r !== RL.home).sort((a, b) => dist(b, P.den) - dist(a, P.den))[0]; if (c) { c.own = 0; c.claim = 0; } RU.vassals++; RU.princes.splice(+d.i, 1); addFame(10); emit('won', 'Prins ' + pr.name + ' sticht een eigen troep en blijft je trouw'); logAdd('Prins ' + pr.name + ' sticht een vazaltroep'); }
  else if (d.v === 'heir') { const h = P.lions.find(l => l.heir); if (h) { const n = h.name; h.name = pr.name; pr.name = n; pr.loy = Math.max(20, pr.loy - 15); emit('info', h.name + ' is nu je erfgenaam'); } }
}
function renderDip() {
  let h = `<div class="kv">Vertrouwen ${Math.round(RU.rep.trust)} · ontzag ${Math.round(RU.rep.awe)}<small>Vertrouwen verdien je met geschenken en gehouden verdragen, ontzag met gewonnen duels. Een prooi achterlaten in hun gebied werkt het sterkst.</small></div>`;
  h += `<div class="card"><b>Rode Manen</b><small>${RL.rivalDown ? 'Verslagen: hun leeuwinnen jagen nu voor jou' : 'Vijandig. Met hen valt niet te praten: versla hun koning'}</small></div>`;
  for (const t of TR.list) {
    const T = RU.tre[t.id], k = RU.known[t.id], tb = RU.rep.trust >= 50 ? 10 : 0, pow = adults().length * 10 + RU.rep.awe + RL.count * 2, needP = 75 + (t.id === 4 ? 30 : 0);
    h += `<div class="card"><b>${tname(t)}</b> <em>${k ? mood(t) + ' · verhouding ' + Math.round(t.rel) : 'verken hun gebied om ze te leren kennen'}</em>`;
    if (k && !t.down) {
      h += `<small>${[t.peace ? 'pact' : '', T.border ? 'grensverdrag' : '', T.pass ? 'doortocht' : '', T.ally ? 'verbond' : ''].filter(Boolean).join(' · ') || 'geen verdragen'}</small><div class="bt">`;
      h += `<button data-a="dp" data-t="${t.id}" data-v="gift" ${RU.gift[t.id] === G.day || P.food < 20 ? 'disabled' : ''}>Geschenk (15 voedsel)</button>`;
      if (!T.pass) h += `<button data-a="dp" data-t="${t.id}" data-v="pass" ${t.rel >= -tb ? '' : 'disabled'}>Doortocht (vanaf ${-tb})</button>`;
      if (!T.border) h += `<button data-a="dp" data-t="${t.id}" data-v="border" ${t.rel >= 10 - tb ? '' : 'disabled'}>Grensverdrag (vanaf ${10 - tb})</button>`;
      if (!t.peace) h += `<button data-a="dp" data-t="${t.id}" data-v="pact" ${t.rel >= 25 - tb ? '' : 'disabled'}>Pact (vanaf ${25 - tb})</button>`;
      else if (!T.ally) h += `<button data-a="dp" data-t="${t.id}" data-v="ally" ${t.rel >= 60 && RU.rep.trust >= 40 ? '' : 'disabled'}>Verbond (vanaf 60, vertrouwen 40)</button>`;
      h += `<button data-a="dp" data-t="${t.id}" data-v="sub">Onderwerping eisen (macht ${Math.round(pow)} van ${needP})</button></div>`;
      h += `<div class="bt"><span>Houding:</span>${['Vriendelijk', 'Neutraal', 'Vijandig'].map((s, i) => `<button data-a="st" data-t="${t.id}" data-v="${i}" class="${RU.stance[t.id] === i ? 'on' : ''}">${s}</button>`).join('')}</div>`;
      const mm = RU.mem.filter(m => m[1] === t.id).slice(-3).reverse(); if (mm.length) h += `<small>Zij onthouden: ${mm.map(m => 'dag ' + m[0] + ' ' + m[2].toLowerCase()).join(' · ')}</small>`;
    } else if (t.down) h += '<small>Onderworpen: hun gebied en een leeuwin zijn van jou</small>';
    h += '</div>';
  }
  return h;
}
function clickDip(d) {
  const t = TR.list.find(o => o.id === +d.t); if (!t || t.down) return; const T = RU.tre[t.id];
  if (d.a === 'st') { RU.stance[t.id] = +d.v; return; }
  if (d.v === 'gift' && RU.gift[t.id] !== G.day && P.food >= 20) { RU.gift[t.id] = G.day; P.food -= 15; rel(t, 10); RU.rep.trust = Math.min(100, RU.rep.trust + 2); remember(t, 'Geschenk gestuurd', 10); emit('info', 'Je leeuwinnen brengen een geschenk naar de ' + t.name); }
  else if (d.v === 'pass') { T.pass = true; remember(t, 'Recht van doortocht afgesproken', 0); RU.rep.trust += 3; emit('info', 'De ' + t.name + ' laten je met rust in hun gebied'); }
  else if (d.v === 'border') { T.border = true; remember(t, 'Grensverdrag gesloten', 0); RU.rep.trust += 5; emit('info', 'Grensverdrag: de ' + t.name + ' nemen geen gebied meer van je af'); }
  else if (d.v === 'pact') { t.peace = true; t.rel = Math.max(t.rel, 60); P.band = Math.min(100, P.band + 6); emit('peace', 'Pact met de ' + t.name + ': zij vallen je niet meer aan en delen hun prooi', { name: t.name }); if (TR.list.every(o => o.peace || o.down)) goal('all'); goal('peace'); }
  else if (d.v === 'ally') { T.ally = true; remember(t, 'Verbond gesloten', 0); RU.rep.trust += 8; addFame(8); emit('won', 'Verbond met de ' + t.name + ': zij delen extra voedsel en steunen je in elk duel'); logAdd('Verbond met de ' + t.name); }
  else if (d.v === 'sub') {
    const pow = adults().length * 10 + RU.rep.awe + RL.count * 2, needP = 75 + (t.id === 4 ? 30 : 0);
    if (pow >= needP) { tribeSubmit(t); remember(t, 'Onderworpen zonder strijd', 0); }
    else { rel(t, -25); RU.rep.awe = Math.max(0, RU.rep.awe - 5); remember(t, 'Je eiste hun onderwerping', -25); if (t.peace) { t.peace = false; RU.tre[t.id] = {}; } emit('info', 'De ' + t.name + ' weigeren te buigen: je bent nog niet machtig genoeg'); }
  }
  RU.rep.trust = clamp(RU.rep.trust, 0, 100);
}
function renderLand() {
  const here = regAt(G.player.x, G.player.z);
  let h = `<div class="two"><div><h4>Wildstand per gebied</h4><div class="g7">`;
  for (const r of RL.reg) { const c = !r.land ? '#2a3a44' : r.own === 1 ? '#8a6a2a' : r.own === 2 ? '#7a2e24' : r.own > 2 ? (TR.list.find(t => t.id === r.own).peace ? '#3a6a44' : '#3a5a6a') : '#3a3428'; h += `<i style="background:${c};${r === here ? 'outline:2px solid #fff;' : ''}${r === RL.home ? 'box-shadow:inset 0 0 0 2px #f0c76a;' : ''}">${r.land ? Math.round(r.game) : ''}</i>`; }
  h += `</div><small>Getal = wildstand (onder 35 komen er geen jongen bij). Goud = jouw rijk, rood = Rode Manen, blauw = andere troep, groen = bondgenoot. Wit kader = waar je nu bent.</small></div>`;
  h += `<div><h4>Je rijk</h4><p>${P.owned ? RL.count + (RL.count === 1 ? ' gebied' : ' gebieden') + '. In je eigen gebied herstel je sneller en vang je makkelijker (thuisvoordeel).' : 'Nog geen eigen gebied.'}</p><p>Grenzen vervagen elke dag. Wachters remmen dat af, het beleid Uitbreiden houdt ze op peil.</p>`;
  h += `<h4>Het dorp</h4>${V.seen ? '<div class="dg1">' + bar('Welvaart', RU.wealth / 100, '#c9a03a', RU.wealth > 70 ? 'groeit: meer vee' : RU.wealth < 25 ? 'krimpt: minder vee' : 'stabiel') + bar('Woede', V.anger / 100, '#c9473a', V.anger >= 35 ? 'wraakjacht dreigt' : 'rustig') + bar('Angst', RU.fear / 100, '#7aa8e0', RU.fear > 60 ? 'herders vluchten voor je' : 'ze durven je aan') + '</div>' : '<p class="dim">Je hebt het dorp nog niet gevonden.</p>'}`;
  h += `<h4>Seizoen</h4><p>${SE.name} · jaar ${SE.year + 1}${SE.severe ? ' · strenge droogte: dorst loopt snel op en kuddes krijgen geen jongen' : SE.dry ? ' · de kuddes staan bij de rivier' : ' · de kuddes zijn verspreid over de vlakte'}</p></div></div>`;
  return h;
}
function renderPol() {
  let h = '<div class="kv">Beleid van je troep<small>Dit bepaalt wat je leeuwinnen doen als jij er niet bij bent.</small></div>';
  for (const k in POL) { const [t, opts, desc] = POL[k]; h += `<div class="pl"><b>${t}</b><div class="bt">${opts.map((o, i) => `<button data-a="pol" data-k="${k}" data-v="${i}" class="${RU.pol[k] === i ? 'on' : ''}">${o}</button>`).join('')}</div><small>${desc[RU.pol[k]]}</small></div>`; }
  return h;
}
export function saveRule() { const { pol, stance, rep, mem, tre, gift, known, nem, princes, vassals, hold, won, bastard, ally, expandDay, retakeDay, wealth, fear } = RU; return { pol, stance, rep, mem, tre, gift, known, nem, princes, vassals, hold, won, bastard, ally, expandDay, retakeDay, wealth, fear, game: RL.reg.map(r => Math.round(r.game)), hx: P.lions.map(l => l.hx || 0) }; }
export function loadRule(s) {
  if (!s) return; const { game, hx, ...rest } = s; Object.assign(RU, rest); RU.pol = { ...{ risk: 1, hunt: 2, meat: 1, retreat: 1, expand: 0, poach: 0, cattle: 0, seasonDen: 0 }, ...s.pol }; RU.day = G.day;
  if (game) RL.reg.forEach((r, i) => { r.game = game[i] ?? 70; }); if (hx) P.lions.forEach((l, i) => { l.hx = hx[i] || 0; });
  if (RU.nem && RU.nem.st === 'hunt') { RU.nem.st = 'wait'; RU.nem.day = G.day; } for (const pr of RU.princes) pr.rebel = false; flags();
}
