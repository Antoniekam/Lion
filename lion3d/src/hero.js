// ===== jouw leeuw: ervaring, rangen, vaardigheden, faam, littekens, jachtscore, dagdoelen, prestaties, verhaal =====
import * as W from './world.js';
import { G, emit } from './game.js';
import { SPECIES } from './animals.js';
import { P } from './pride.js';
import { D } from './dynasty.js';
import { addTab, DN } from './den.js';
import { rng, clamp } from './util.js';

const R = rng(1212);
const NAMES = ['Jabali', 'Mosi', 'Kamau', 'Tau', 'Zuberi', 'Jelani', 'Enzi', 'Daudi'];
export const H = {
  name: NAMES[(Math.random() * NAMES.length) | 0], nick: '', xp: 0, lvl: 1, pts: 0, sk: {}, fame: 0, stars: 0, scars: 0, cond: 40,
  stats: { kills: 0, by: {}, best: 0, duels: 0, dist: 0, days: 0, stolen: 0, dens: 0, ambush: 0, big: 0, lost: 0, scav: 0 },
  log: [], daily: [], dc: {}, dday: 0, lastHp: 100, tips: {}, gens: [], lastBand: 0, warn: {}, t: 0, title: 'Zwerver', px: null, pz: null,
};
export const RANKS = [[0, 'Nieuweling'], [30, 'Jager'], [90, 'Veteraan'], [200, 'Legende']];
export const rank = () => RANKS.filter(r => H.xp >= r[0]).pop()[1];
const need = (l) => 20 * l * (l + 1);   // totale ervaring voor niveau l+1
export const SK = {
  schaduw: ['Schaduw', 'Prooi merkt je minder snel op', 'jacht'], sprinter: ['Sprinter', 'Je sprint sneller', 'jacht'], adem: ['Lange adem', 'Sprinten kost minder energie', 'jacht'],
  nekbeet: ['Nekbeet', 'Grotere kans om een prooi te vellen', 'jacht'], greep: ['IJzeren greep', 'Extra kans op grote prooi: zebra, gnoe, buffel en giraf', 'jacht'], spoor: ['Speurneus', 'Je ruikt prooi veel verder', 'jacht'],
  vechter: ['Vechter', 'Meer schade in duels', 'strijd'], huid: ['Dikke huid', 'Minder schade van klappen, beten en speren', 'strijd'], herstel: ['Snel herstel', 'Wonden genezen sneller', 'strijd'], alfa: ['Alfabrul', 'Je brul jaagt indringers en roedels sneller weg', 'strijd'],
  koning: ['Geboren koning', 'De troepband groeit sneller', 'troep'], leider: ['Jachtleider', 'Je leeuwinnen vangen vaker', 'troep'], moeder: ['Vruchtbare troep', 'Nesten komen eerder en welpen groeien sneller', 'troep'], oppas: ['Waakzaam', 'Welpen lopen minder schade op', 'troep'],
};
const SKV = { schaduw: [0.8, 0.68], sprinter: [1.08, 1.14], adem: [0.75, 0.6], nekbeet: [0.1, 0.16], greep: [0.14, 0.22], spoor: [1.4, 1.8], vechter: [1.25, 1.45], huid: [0.75, 0.6], herstel: [1.7, 2.4], alfa: [1.6, 2.2], koning: [1.4, 1.8], leider: [0.1, 0.16], moeder: [1.3, 1.6], oppas: [0.6, 0.4] };
export const FAME_AT = [60, 150, 280, 450, 680];
export const STARS = ['Gevreesd: zwervers vallen je hol minder vaak lastig', 'Aanzien: andere troepen vertrouwen je meer', 'Aantrekkingskracht: een zwervende leeuwin sluit zich aan', 'Ontzag: het dorp stuurt een speerdrager minder', 'Legende: je bent sterker in jacht en strijd'];
export const ACH = {
  first: 'Eerste prooi', ten: 'Tien prooien', fifty: 'Vijftig prooien', perfect: 'Jacht met vijf sterren', buffel: 'Buffel geveld', giraf: 'Giraf geveld', king: 'Koning van een troep', realm10: 'Rijk van tien gebieden',
  peace: 'Vrede gesloten', conquer: 'Een troep onderworpen', heir: 'Een erfgenaam', gen3: 'Derde generatie', den: 'Roofdierhol vernietigd', week: 'Een week overleefd', village: 'Wraakjacht overleefd',
  abdicate: 'Het rijk overgedragen aan je zoon', fire: 'Een bosbrand overleefd', struis: 'Struisvogel geveld', weak: 'Het zwakste dier uit de kudde gepikt', zwaar: 'Koning geworden op zwaar',
  scar5: 'Vijf littekens', sk6: 'Zes vaardigheden', serengeti: 'Koning van de Serengeti', thief: 'Buit van een jachtluipaard', year: 'Een jaar geregeerd',
};
let achDone = {}; try { achDone = JSON.parse(localStorage.getItem('lion3d-ach')) || {}; } catch (e) { }
export const achList = () => achDone;
export function ach(id) { if (achDone[id] || !ACH[id]) return; achDone[id] = G.day; try { localStorage.setItem('lion3d-ach', JSON.stringify(achDone)); } catch (e) { } emit('ach', ACH[id]); H.fame += 3; }
export const logAdd = (t) => { H.log.push([G.day, t]); if (H.log.length > 70) H.log.shift(); };
export function tip(id, text) { if (H.tips[id]) return; H.tips[id] = 1; emit('tip', text); }

export function addXp(n) {
  H.xp += n;
  while (H.xp >= need(H.lvl)) { H.lvl++; H.pts++; emit('level', 'Niveau ' + H.lvl + ': kies een vaardigheid in het hol (H)'); tip('lvl', 'Nieuw niveau: druk op H en kies onder Vaardigheden wat je leeuw leert'); }
}
export function addFame(n) {
  H.fame += n; const s = FAME_AT.filter(v => H.fame >= v).length;
  while (H.stars < s) { H.stars++; emit('star', STARS[H.stars - 1], { n: H.stars }); logAdd('Faam: ' + H.stars + (H.stars === 1 ? ' ster' : ' sterren')); if (G.hooks.star) G.hooks.star(H.stars); }
  if (!H.nick && H.fame >= 100) { const s2 = H.stats; H.nick = s2.duels >= 3 ? 'de Strijder' : s2.ambush > s2.kills * 0.5 ? 'de Stille' : s2.big > s2.kills * 0.4 ? 'de Sterke' : 'de Volharder'; emit('info', 'Je leeuw krijgt een bijnaam: ' + H.name + ' ' + H.nick); logAdd('Bijnaam: ' + H.nick); }
}
function mods() {
  const M = G.mod, v = (k, d) => (H.sk[k] ? SKV[k][H.sk[k] - 1] : d), leg = H.stars >= 5;
  M.vis = v('schaduw', 1) * G.diff.alert; M.sprint = v('sprinter', 1); M.stam = v('adem', 1); M.strike = v('nekbeet', 0) + (leg ? 0.04 : 0); M.grip = v('greep', 0); M.scent = v('spoor', 1);
  M.dmgOut = v('vechter', 1) * (1 + 0.02 * H.scars) * (leg ? 1.1 : 1); M.dmgIn = v('huid', 1) * G.diff.dmg; M.heal = v('herstel', 1); M.roar = v('alfa', 1); M.band = v('koning', 1); M.lion = v('leider', 0); M.cub = v('moeder', 1); M.cubDmg = v('oppas', 1);
}

// ---------- jachtscore ----------
export function heroKill(e) {
  const S = SPECIES[e.kind] || {}, st = H.stats; st.kills++; st.by[e.kind] = (st.by[e.kind] || 0) + 1; H.dc.kills = (H.dc.kills || 0) + 1;
  if (e.by) { addXp(2); return null; }
  const b = [];
  if (e.ambush) { b.push('Ongezien'); st.ambush++; H.dc.ambush = 1; }
  if (e.upwind) b.push('Tegen de wind'); if (e.cover > 0.5) b.push('Vanuit dekking'); if (e.leapD > 6.5) b.push('Verre sprong'); if (e.night) b.push('Nachtjacht'); if (e.help) b.push('Samen met de troep');
  if (S.big || e.big) { b.push('Grote prooi'); st.big++; H.dc.big = 1; }
  const stars = clamp(1 + b.length, 1, 5); st.best = Math.max(st.best, stars); if (stars >= 3) H.dc.star3 = 1;
  addXp((S.xp || 8) + 2 * b.length); addFame(S.need ? 6 : S.big ? 2 : 1);
  if (st.kills === 1) { ach('first'); logAdd('Eerste prooi: een ' + (S.name || 'dier').toLowerCase()); } if (st.kills >= 10) ach('ten'); if (st.kills >= 50) ach('fifty'); if (stars >= 5) ach('perfect'); if (e.q && e.q.weak) ach('weak'); if (e.kind === 'struis') ach('struis');
  if (e.kind === 'buffel') { ach('buffel'); logAdd('Een buffel geveld'); } if (e.kind === 'giraf') { ach('giraf'); logAdd('Een giraf geveld'); }
  tip('eat', 'Eet met E tot je buik vol is. Met X sleep je de prooi mee, bijvoorbeeld naar het hol');
  return { stars, b };
}

// ---------- dagdoelen ----------
const DG = [
  ['kills2', 'Vang 2 prooien', () => H.dc.kills >= 2, 10, () => true],
  ['ambush', 'Vang een prooi ongezien', () => H.dc.ambush, 8, () => true],
  ['big', 'Vang een grote prooi (zebra, gnoe of groter)', () => H.dc.big, 10, () => G.day > 1],
  ['shade', 'Rust tijdens de middaghitte in de schaduw', () => H.dc.shade > 15, 6, () => true],
  ['walk', 'Trek 1500 meter door de savanne', () => H.dc.dist > 1500, 6, () => true],
  ['star3', 'Haal een jachtscore van 3 sterren', () => H.dc.star3, 8, () => true],
  ['pred', 'Verjaag een roofdier of aaseter', () => H.dc.pred, 10, () => G.day > 2],
  ['mark', 'Markeer een gebied of grens', () => H.dc.mark, 6, () => P.owned && G.chapter >= 4],
  ['feed', 'Sleep een prooi naar het hol', () => H.dc.feed, 10, () => P.owned],
  ['band', 'Rust een poos samen met je troep', () => H.dc.rest > 20, 6, () => P.owned],
];
function newDay() {
  H.dc = {}; H.dday = G.day; const ok = DG.filter(d => d[4]()), pick = [];
  for (let i = 0; i < 3 && ok.length; i++) pick.push(ok.splice((G.day * 7 + i * 3) % ok.length, 1)[0]);
  H.daily = pick.map(d => ({ id: d[0], text: d[1], done: false }));
}

// gebeurtenissen uit het spel: ervaring, faam, logboek, prestaties
export function heroEvent(e) {
  const t = e.type, st = H.stats;
  if (t === 'goal') addXp(6);
  else if (t === 'chapterStart') { if (e.n > 1) { addXp(25); addFame(5); } logAdd('Hoofdstuk ' + e.n + ': ' + e.text); }
  else if (t === 'crown') { addXp(30); addFame(15); ach('king'); if (G.dk === 'zwaar') ach('zwaar'); H.kingDay = G.day; logAdd(H.name + ' verslaat de koning en neemt de troep over'); st.duels++; }
  else if (t === 'won') { addXp(10); addFame(3); }
  else if (t === 'claim') { addXp(5); H.dc.mark = 1; }
  else if (t === 'conquer' || t === 'conquer2') { addXp(30); addFame(20); ach('conquer'); st.duels++; logAdd(t === 'conquer' ? 'De Rode Manen verslagen' : 'De ' + e.name + ' onderworpen'); }
  else if (t === 'peace') { addXp(20); addFame(10); ach('peace'); logAdd('Vrede met de ' + e.name); }
  else if (t === 'litter') logAdd(e.text);
  else if (t === 'heir') { ach('heir'); logAdd(e.text); }
  else if (t === 'cubdead') { st.lost++; logAdd(e.text); }
  else if (t === 'succeed') { H.gens.push({ name: H.name + (H.nick ? ' ' + H.nick : ''), days: st.days, kills: st.kills, fame: Math.round(H.fame), title: H.title }); H.name = e.name || H.name; H.nick = ''; H.scars = 0; H.cond = 40; logAdd('Generatie ' + e.gen + ': ' + H.name + ' volgt zijn vader op'); if (e.gen >= 3) ach('gen3'); }
  else if (t === 'escaped') { addXp(12); addFame(6); ach('village'); logAdd('Een wraakjacht van het dorp overleefd'); }
  else if (t === 'predhit') { addXp(6); H.dc.pred = 1; if (e.pack) addFame(2); }
  else if (t === 'denkill') { addXp(20); addFame(8); ach('den'); st.dens++; logAdd('Het hol van de ' + SPECIES[e.kind].pl + ' vernietigd'); }
  else if (t === 'season') logAdd(e.dry ? 'De droge tijd begint' : 'De regens keren terug');
  else if (t === 'thief') st.stolen++;
  else if (t === 'scav') { st.scav++; ach('thief'); addXp(4); }
  else if (t === 'dragend') { }
  else if (t === 'fed') { H.dc.feed = 1; addXp(6); }
  else if (t === 'duelwon') { st.duels++; addXp(15); addFame(5); }
  else if (t === 'dawn') { st.days++; addXp(4); if (st.days >= 7) ach('week'); }
}

export function initHero() {
  G.hooks.hero = heroEvent;
  addTab({ id: 'skills', o: 8, title: 'Vaardigheden', render: renderSkills, click: (d) => { const k = d.k; if (d.a === 'sk' && H.pts > 0 && SK[k] && (H.sk[k] || 0) < 2 && (!(H.sk[k]) || H.lvl >= 5)) { H.sk[k] = (H.sk[k] || 0) + 1; H.pts--; mods(); if (Object.keys(H.sk).length >= 6) ach('sk6'); } } });
  addTab({ id: 'story', o: 7, title: 'Verhaal', render: renderStory });
  mods(); newDay();
}

export function updateHero(dt, inp, tscale) {
  const p = G.player; mods(); H.t += dt;
  if (!G.started || G.dead) { H.lastHp = p.health; return; }
  if (H.dday !== G.day) newDay();
  // klappen: dikke huid vangt een deel op, zware klappen laten littekens na
  const dh = H.lastHp - p.health;
  if (dh > 3) { p.health += dh * (1 - G.mod.dmgIn); if (dh > 14 && H.scars < 6 && R() < 0.55) { H.scars++; emit('info', 'Een nieuw litteken: je slaat er harder door (+2% kracht)'); if (H.scars >= 5) ach('scar5'); } }
  // vetreserve: een volle buik bouwt reserve op, bij honger teer je daar eerst op in
  if (p.hunger > 75) H.cond = Math.min(100, H.cond + 0.22 * dt); else if (p.hunger <= 0 && H.cond > 0) { H.cond = Math.max(0, H.cond - 0.55 * dt * tscale); p.health = Math.min(100, p.health + 0.8 * dt); } else if (p.hunger < 30) H.cond = Math.max(0, H.cond - 0.03 * dt);
  H.lastHp = p.health;
  // troepband groeit sneller met 'Geboren koning'
  if (P.band > H.lastBand && G.mod.band > 1) P.band = Math.min(100, P.band + (P.band - H.lastBand) * (G.mod.band - 1)); H.lastBand = P.band;
  // tellers voor dagdoelen
  if (H.px !== null) { const d = Math.hypot(p.x - H.px, p.z - H.pz); if (d < 20) { H.dc.dist = (H.dc.dist || 0) + d; H.stats.dist += d; } } H.px = p.x; H.pz = p.z;
  if (p.act === 'rest' && G.heat > 0.3 && G.shade) H.dc.shade = (H.dc.shade || 0) + dt;
  if (p.act === 'rest' && P.owned && P.lions.filter(l => Math.hypot(l.x - p.x, l.z - p.z) < 25).length >= 2) H.dc.rest = (H.dc.rest || 0) + dt;
  for (const d of H.daily) if (!d.done) { const def = DG.find(o => o[0] === d.id); if (def && def[2]()) { d.done = true; addXp(def[3]); addFame(2); emit('daily', d.text); if (H.daily.every(o => o.done)) { addFame(5); P.band = Math.min(100, P.band + 4); emit('info', 'Alle dagdoelen gehaald: extra faam' + (P.owned ? ' en troepband' : '')); } } }
  // uitleg op het juiste moment
  if (H.t > 3) tip('start', 'Loop met de pijltjes en volg de geurwijzer naar een kudde. H = hol en vaardigheden, I = hulp');
  if (G.scent && !p.stalk && Math.hypot(G.scent.x - p.x, G.scent.z - p.z) < 75) tip('stalk', 'Kudde in zicht: druk op C om te sluipen en nader tegen de wind in (zie de windpijl)');
  if (p.stalk && G.scent && Math.hypot(G.scent.x - p.x, G.scent.z - p.z) < 22) tip('leap', 'Dichtbij genoeg: sprint met Shift en spring met Spatie op je prooi');
  if (G.heat > 0.3) tip('heat', 'Middaghitte: sprinten kost nu veel. Rust met Z in de schaduw van een boom');
  if (G.night) tip('night', 'Nacht: prooidieren zien je slechter, maar hyena\'s zijn nu actief');
  if (p.health < 40) tip('hurt', 'Gewond: rust met Z om te herstellen, een volle buik helpt');
  // geurmodus: alles wat je ruikt krijgt een naam in beeld
  if (G.scentMode) {
    const near = (o) => Math.hypot(o.x - p.x, o.z - p.z);
    for (const hd of G.herds) if (hd.known && hd.members.length && near(hd) < 320) G.marks.push({ x: hd.x, y: W.groundY(hd.x, hd.z) + 3.2, z: hd.z, text: SPECIES[hd.kind].pl + ' ' + Math.round(near(hd)) + ' m', hot: false });
    for (const q of G.prey) if (q.weak && q.state !== 'down' && !(q.hide > 0) && near(q) < 110) G.marks.push({ x: q.x, y: q.y + q.S.sh + 1.1, z: q.z, text: 'zwak dier', hot: true });
    for (const c of G.carcasses) if (c.meat > 0 && near(c) < 320 && near(c) > 12) G.marks.push({ x: c.x, y: W.groundY(c.x, c.z) + 2, z: c.z, text: 'karkas ' + Math.round(near(c)) + ' m', hot: false });
  }
  // alarm bij dorst en honger
  if (p.thirst < 25) { if (!H.warn.thirst) { H.warn.thirst = 1; emit('alarm', 'Dorst: volg de pijl naar water'); } const h = W.nearestHole(p.x, p.z); if (h && G.pointers.length < 4) G.pointers.unshift({ x: h.x, z: h.z, label: 'Water' }); } else if (p.thirst > 45) H.warn.thirst = 0;
  if (p.hunger < 18) { if (!H.warn.hunger) { H.warn.hunger = 1; emit('alarm', 'Honger: ga op jacht' + (H.cond > 5 ? ', je teert op je reserve' : '')); } } else if (p.hunger > 40) H.warn.hunger = 0;
}

// ---------- afscheid en gedenklijst ----------
export function memorial() { let m = []; try { m = JSON.parse(localStorage.getItem('lion3d-dynasty')) || []; } catch (e) { } return m; }
export function farewell(cause) {
  const st = H.stats, me = { name: H.name + (H.nick ? ' ' + H.nick : ''), title: H.title, days: st.days + 1, kills: st.kills, fame: Math.round(H.fame), gen: D.gen, cause };
  const m = memorial(); m.unshift(me); if (m.length > 12) m.length = 12; try { localStorage.setItem('lion3d-dynasty', JSON.stringify(m)); } catch (e) { }
  return [me.name + ', ' + me.title.toLowerCase(), me.days + (me.days === 1 ? ' dag' : ' dagen') + ' · ' + me.kills + ' prooien · faam ' + me.fame + (D.gen > 1 ? ' · generatie ' + D.gen : ''), H.log.slice(-3).map(l => 'Dag ' + l[0] + ': ' + l[1]).join(' · ')];
}

// ---------- schermen ----------
const esc = (s) => String(s).replace(/</g, '&lt;');
function renderSkills() {
  let h = `<div class="kv"><b>${esc(H.name)}${H.nick ? ' ' + H.nick : ''}</b> · ${rank()} · niveau ${H.lvl} · ${H.pts ? '<b class="hot">' + H.pts + (H.pts === 1 ? ' punt' : ' punten') + ' te besteden</b>' : 'geen punten over'}<small>Elk niveau geeft één punt. Vanaf niveau 5 kun je een vaardigheid een tweede keer kiezen (II).</small></div>`;
  for (const [g, t] of [['jacht', 'Jacht'], ['strijd', 'Strijd'], ['troep', 'Troep']]) {
    h += `<div class="sg"><span>${t}</span>`;
    for (const k in SK) if (SK[k][2] === g) { const l = H.sk[k] || 0, can = H.pts > 0 && l < 2 && (l === 0 || H.lvl >= 5); h += `<button data-a="sk" data-k="${k}" class="skb ${l ? 'on' : ''}" ${can ? '' : 'disabled'}><b>${SK[k][0]}${l === 2 ? ' II' : ''}</b><small>${SK[k][1]}</small></button>`; }
    h += '</div>';
  }
  return h;
}
function renderStory() {
  const done = Object.keys(ACH).filter(k => achDone[k]), mem = memorial();
  let h = `<div class="two"><div><h4>Logboek</h4><div class="scroll">${H.log.length ? H.log.slice().reverse().map(l => `<p><em>Dag ${l[0]}</em> ${esc(l[1])}</p>`).join('') : '<p>Nog niets gebeurd.</p>'}</div></div>`;
  h += `<div><h4>Prestaties ${done.length}/${Object.keys(ACH).length}</h4><div class="scroll">${Object.keys(ACH).map(k => `<p class="${achDone[k] ? '' : 'dim'}">${achDone[k] ? '★' : '☆'} ${ACH[k]}</p>`).join('')}</div></div></div>`;
  h += `<h4>Gedenklijst</h4><div class="mem">${H.gens.map(g => `<p>${esc(g.name)} · ${g.title} · ${g.days} dagen · ${g.kills} prooien <em>(voorvader)</em></p>`).join('') + (mem.length ? mem.slice(0, 5).map(g => `<p>${esc(g.name)} · ${g.title} · ${g.days} dagen · ${g.kills} prooien · faam ${g.fame}</p>`).join('') : '<p class="dim">Hier komen de leeuwen te staan die je eerder speelde.</p>')}</div>`;
  return h;
}
export function saveHero() { const { name, nick, xp, lvl, pts, sk, fame, stars, scars, cond, stats, log, daily, dc, dday, tips, gens, kingDay } = H; return { name, nick, xp, lvl, pts, sk, fame, stars, scars, cond, stats, log, daily, dc, dday, tips, gens, kingDay }; }
export function loadHero(s) { if (!s) return; Object.assign(H, s); H.stats = { kills: 0, by: {}, best: 0, duels: 0, dist: 0, days: 0, stolen: 0, dens: 0, ambush: 0, big: 0, lost: 0, scav: 0, ...s.stats }; H.lastHp = G.player.health; H.lastBand = P.band; H.px = null; mods(); }
