// ===== levensloop: ouderdom van koning en leeuwinnen, opvoeding van welpen, karakter, ochtendbericht =====
import { G, emit } from './game.js';
import { P } from './pride.js';
import { D, young, removeLion } from './dynasty.js';
import { RL } from './realm.js';
import { H, logAdd, ach, tip } from './hero.js';
import { rng, clamp } from './util.js';

const R = rng(8642);
export const TRAITS = {
  snel: ['snel', 'beste als jager: vaker een geslaagde tocht'], dapper: ['dapper', 'beste als wachter: grenzen vervagen trager'],
  zorgzaam: ['zorgzaam', 'beste als oppas: welpen lopen minder schade op'], sluw: ['sluw', 'beste aan je zijde: prooi merkt jullie minder snel op'],
};
const TK = Object.keys(TRAITS);
export const KING_TRAIT = { snel: 'sprint 5% sneller', dapper: '8% meer schade in duels', zorgzaam: 'troepband en welpen groeien sneller', sluw: 'prooi merkt je minder snel op' };
export const L = { day0: 1, oldAt: 16, endAt: 26, trait: null, day: 0, told: 0 };
export const adultsF = () => P.lions.filter(l => !l.child && !l.heir);
export const kingAge = () => G.day - L.day0;
export const kingStage = () => { const a = kingAge(); return a >= L.endAt - 2 ? 'stokoud' : a >= L.oldAt ? 'oud' : a >= 4 ? 'in zijn kracht' : 'jong'; };
export const isOld = (l) => l.born !== undefined && G.day - l.born > l.life - 4;
export const traitFit = (l, job) => (job === 'jager' && l.trait === 'snel') || (job === 'wachter' && l.trait === 'dapper') || (job === 'oppas' && l.trait === 'zorgzaam') || (job === 'mee' && l.trait === 'sluw');

function seedLioness(l, i) {
  if (l.born === undefined) { l.born = G.day - Math.round(R() * 6); l.life = Math.round(24 + R() * 8); }
  if (!l.trait) l.trait = i < 4 ? TK[i] : TK[Math.floor(R() * 4)];
}
// een jong wordt volwassen: zijn jeugd bepaalt zijn karakter
function grown(c) {
  const t = (c.hunts || 0) >= 2 ? 'snel' : c.scared ? 'sluw' : (c.fedT || 0) > (c.lifeT || 1) * 0.6 ? 'dapper' : 'zorgzaam';
  c.trait = t; c.born = G.day; c.life = Math.round(22 + R() * 8);
  const why = t === 'snel' ? 'vaak mee op jacht geweest' : t === 'sluw' ? 'als welp gewond geraakt en voorzichtig geworden' : t === 'dapper' ? 'goed gevoed opgegroeid' : 'rustig bij het hol opgegroeid';
  emit('info', c.name + ' is ' + TRAITS[t][0] + ' geworden (' + why + ')'); logAdd(c.name + ' is volwassen: ' + TRAITS[t][0]);
}
export function abdicate() {
  const h = P.lions.find(l => l.heir); if (!h || kingAge() < L.oldAt || P.duel || G.dead) return false;
  logAdd(H.name + ' draagt het rijk over aan ' + h.name); ach('abdicate');
  return G.hooks.succeed && G.hooks.succeed(true);
}
export function lifeEvent(e) {
  if (e.type === 'kill') { const p = G.player; for (const c of young()) if (Math.hypot(c.x - p.x, c.z - p.z) < 50) c.hunts = (c.hunts || 0) + 1; }
  else if (e.type === 'succeed') {
    // nieuwe generatie: de zoon erft het karakter uit zijn jeugd en één vaardigheid van zijn vader
    L.day0 = G.day - 2; L.trait = e.trait || TK[Math.floor(R() * 4)]; L.told = 0;
    const ks = Object.keys(H.sk).sort((a, b) => H.sk[b] - H.sk[a]), keep = ks[0], lv = Math.max(1, Math.ceil(H.lvl / 2));
    H.sk = keep ? { [keep]: 1 } : {}; H.lvl = lv; H.xp = 20 * (lv - 1) * lv; H.pts = Math.max(0, lv - 1 - (keep ? 1 : 0));
    emit('info', H.name + ' is ' + TRAITS[L.trait][0] + ' (' + KING_TRAIT[L.trait] + ')' + (keep ? ' en erft een vaardigheid van zijn vader' : '') + (H.pts ? '. ' + H.pts + ' punten te verdelen (H)' : ''));
  }
}
export function initLife() { G.hooks.grown = grown; G.hooks.life = lifeEvent; }

export function updateLife(dt, tscale) {
  if (!G.started || G.dead) return;
  const M = G.mod, age = kingAge();
  // ---------- karakter en ouderdom van de koning ----------
  if (L.trait === 'snel') M.sprint *= 1.05; else if (L.trait === 'dapper') M.dmgOut *= 1.08; else if (L.trait === 'zorgzaam') { M.band *= 1.2; M.cub *= 1.15; } else if (L.trait === 'sluw') M.vis *= 0.93;
  if (age >= L.oldAt) { const d = age - L.oldAt + 1; M.dmgOut *= Math.max(0.7, 1 - 0.03 * d); M.sprint *= Math.max(0.86, 1 - 0.014 * d); M.heal *= 0.8; }
  // ---------- karakter van de leeuwinnen ----------
  if (P.owned) {
    const A = adultsF(); A.forEach(seedLioness);
    if (A.some(l => l.job === 'oppas' && l.trait === 'zorgzaam')) M.cubDmg *= 0.65;
    const p = G.player, sly = P.follow ? A.filter(l => l.trait === 'sluw' && (!l.job || l.job === 'mee') && Math.hypot(l.x - p.x, l.z - p.z) < 40).length : 0; if (sly) M.vis *= 1 - 0.04 * Math.min(2, sly);
    G.flags.braveGuards = A.filter(l => l.job === 'wachter' && l.trait === 'dapper' && !l.trip).length;
  }
  // ---------- opvoeding ----------
  for (const c of [...D.cubs, ...young()]) { c.lifeT = (c.lifeT || 0) + dt; if (P.food > 60) c.fedT = (c.fedT || 0) + dt; if (c.hp < 70) c.scared = true; }
  // ---------- nieuwe dag ----------
  if (L.day !== G.day) {
    const first = L.day === 0; L.day = G.day; if (first) return;
    if (age >= L.oldAt && L.told < 1) { L.told = 1; emit('info', H.name + ' wordt oud: elke dag verliest hij wat kracht en snelheid'); logAdd(H.name + ' wordt oud'); tip('old', 'Je koning wordt oud. Heb je een volwassen zoon, dan kun je in het hol (H, Dynastie) het rijk aan hem overdragen'); }
    if (age >= L.endAt - 2 && L.told < 2) { L.told = 2; emit('info', H.name + ' is stokoud: zijn laatste dagen breken aan' + (P.lions.some(l => l.heir) ? '' : '. Zonder erfgenaam eindigt je lijn')); }
    if (age >= L.endAt) { G.deathBy = H.name + ' is van ouderdom gestorven'; G.deathT = 3; G.player.health = -1e6; return; }
    if (P.owned) {
      // een oude leeuwin sterft, zodat er ruimte komt voor een nieuw nest
      const A = adultsF(), o = A.length > 2 ? A.filter(l => !l.trip && G.day - l.born > l.life).sort((a, b) => a.born - b.born)[0] : null;
      if (o) { removeLion(o); P.band = Math.max(0, P.band - 4); emit('info', o.name + ' is van ouderdom gestorven. De troep rouwt'); logAdd(o.name + ' sterft van ouderdom'); }
      // ochtendbericht
      const weak = RL.reg.filter(r => r.own === 1 && r.claim < 30).length, yn = young().length, oldN = adultsF().filter(isOld).length;
      emit('report', 'Voedsel ' + Math.round(P.food) + ' · band ' + Math.round(P.band) + ' · ' + adultsF().length + ' leeuwinnen' + (oldN ? ' (' + oldN + ' oud)' : '') + (D.cubs.length ? ' · ' + D.cubs.length + (D.cubs.length === 1 ? ' welp' : ' welpen') : '') + (yn ? ' · ' + yn + (yn === 1 ? ' jongeling' : ' jongelingen') : '') + ' · rijk ' + RL.count + (weak ? ' (' + weak + ' vervaagt)' : ''), { day: G.day });
    }
  }
}
export function saveLife() { return { day0: L.day0, trait: L.trait, told: L.told, li: P.lions.map(l => ({ b: l.born, l: l.life, t: l.trait, h: l.hunts, f: l.fedT, lt: l.lifeT, s: l.scared })), cu: D.cubs.map(c => ({ h: c.hunts, f: c.fedT, lt: c.lifeT, s: c.scared })) }; }
export function loadLife(s) {
  if (!s) { L.day0 = G.day; return; } L.day0 = s.day0 ?? 1; L.trait = s.trait || null; L.told = s.told || 0; L.day = G.day;
  const ap = (o, d) => { if (!o || !d) return; if (d.b !== undefined) { o.born = d.b; o.life = d.l; } if (d.t) o.trait = d.t; o.hunts = d.h; o.fedT = d.f; o.lifeT = d.lt; o.scared = d.s; };
  (s.li || []).forEach((d, i) => ap(P.lions[i], d)); (s.cu || []).forEach((d, i) => ap(D.cubs[i], d));
}
