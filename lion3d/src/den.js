// ===== holbeheer: taken verdelen over de leeuwinnen, voorraad, veiligheid en het dagrapport (toets H) =====
import { G, emit } from './game.js';
import { P, go, idleAtDen } from './pride.js';
import { RL } from './realm.js';
import { D } from './dynasty.js';
import { rng, clamp } from './util.js';

const R = rng(6161);
export const JOBS = {
  jager: { n: 'Jagers', d: 'Trekken er zelf op uit en brengen voedsel naar het hol', col: '#f0b060' },
  wachter: { n: 'Wachters', d: "Blijven bij het hol: verjagen indringers en hyena's, grenzen vervagen trager", col: '#e07a5a' },
  oppas: { n: 'Oppas', d: 'Blijft bij de welpen: zij lopen minder gevaar en herstellen sneller', col: '#7aa8e0' },
  mee: { n: 'Met mij mee', d: 'Volgen jou op jacht en in gevechten (F = volgen of thuisblijven)', col: '#d8d0a0' },
};
const ORDER = ['jager', 'wachter', 'oppas', 'mee'];
export const DN = { tab: 'taken', open: false, auto: false, prio: 'eten', n: { jager: 0, wachter: 0, oppas: 0 }, day: 0, log: null, report: null, told: false };
const newLog = () => ({ trips: 0, ok: 0, food: 0, intr: 0, hy: 0, lost: 0 });
DN.log = newLog();
export const adults = () => P.lions.filter(l => !l.child && !l.heir);
export const denCount = (job) => (P.owned ? adults().filter(l => l.job === job && !l.trip).length : 0);
export const denLog = (k, v = 1) => { DN.log[k] += v; };

function autoCounts() {
  const n = adults().length, cubs = D.cubs.length > 0, c = { jager: 0, wachter: 0, oppas: 0 };
  if (!n) return c;
  const pr = DN.prio;
  c.oppas = cubs && n >= 3 ? (pr === 'groei' && n >= 5 ? 2 : 1) : 0;
  c.jager = Math.max(1, Math.round(n * (pr === 'eten' ? 0.5 : pr === 'veilig' ? 0.25 : 0.4)));
  c.wachter = pr === 'veilig' ? Math.max(1, Math.round(n * 0.4)) : n >= 4 ? 1 : 0;
  while (c.jager + c.wachter + c.oppas > n) { if (c.wachter > 1) c.wachter--; else if (c.oppas > 0) c.oppas--; else if (c.jager > 1) c.jager--; else c.wachter = 0; }
  return c;
}
export function assign() {
  const A = adults(); if (DN.auto) DN.n = autoCounts();
  let tot = DN.n.jager + DN.n.wachter + DN.n.oppas; while (tot > A.length) { for (const j of ['oppas', 'wachter', 'jager']) if (tot > A.length && DN.n[j] > 0) { DN.n[j]--; tot--; } }
  // wie al die taak heeft houdt hem; daarna eerst wie er het karakter voor heeft
  const pool = A.slice(), FIT = { jager: 'snel', wachter: 'dapper', oppas: 'zorgzaam' };
  for (const j of ['jager', 'wachter', 'oppas']) for (let k = 0; k < DN.n[j]; k++) {
    let l = pool.find(o => o.job === j && o.trait === FIT[j]) || pool.find(o => o.trait === FIT[j] && !o.trip) || pool.find(o => o.job === j) || pool.find(o => o.trait !== 'sluw') || pool[0];
    pool.splice(pool.indexOf(l), 1); if (l.job !== j) { l.job = j; if (j !== 'jager') l.trip = null; l.tripT = 20 + R() * 40; }
  }
  for (const l of pool) { l.job = 'mee'; l.trip = null; }
}

// taak van een leeuwin die niet met jou meeloopt. Geeft true terug als de taak de beweging regelt.
export function denJob(l, dt) {
  if (l.job !== 'jager') return false;
  if (!l.trip) {
    l.tripT = (l.tripT === undefined ? 30 : l.tripT) - dt;
    const ht = G.flags.huntTime;
    if (l.tripT > 0 || P.food > 92 || D.raid || l.hurtT > 0 || (ht === 0 && G.night) || (ht === 1 && !G.night)) return false;
    let best = null, bd = 420; const dryB = G.flags.seasonDen ? 200 : 0, cattle = G.flags.cattle && R() < 0.3;
    for (const h of G.herds) { if ((h.dom && !cattle) || (cattle && !h.dom) || !h.members.length || (h.S_need = h.members[0].S.need) > 1 && G.flags.risk <= 0) continue; if (!G.flags.poach && G.hooks.regOwn && G.hooks.regOwn(h.x, h.z) > 1) continue; const d = Math.hypot(h.x - P.den.x, h.z - P.den.z) - (h.dryHome ? dryB : 0); if (d < bd) { bd = d; best = h; } }
    if (!best) { l.tripT = 60; return false; }
    if (P.cmd) return false;
    l.trip = { h: best, st: 'out', t: 0 }; DN.log.trips++;
  }
  const T = l.trip, h = T.h; T.t += dt;
  if (T.st === 'out') {
    l.mode = 'move'; const d = go(l, h.x, h.z, 5.2, dt);
    if (d < 45) { T.st = 'stalk'; T.w = 7 + R() * 6; } else if (T.t > 150) T.st = 'back';
  } else if (T.st === 'stalk') {
    l.mode = 'stalk'; go(l, h.x, h.z, 1.4, dt); T.w -= dt;
    if (T.w <= 0) { T.st = 'back'; T.ok = R() < 0.3 + P.band * 0.004 + (G.flags.risk || 0) + (G.night ? 0.08 : 0) + (G.flags.seasonDen ? 0.1 : 0) + (G.flags.poach ? 0.06 : 0) + 0.03 * hxl(l) + (l.trait === 'snel' ? 0.1 : 0); if (G.hooks.tripDone) G.hooks.tripDone(l, T); if (T.ok && Math.hypot(l.x - G.player.x, l.z - G.player.z) > 60 && h.members.length > 3) { const q = h.members[h.members.length - 1]; if (q && q.state !== 'down') { h.members.pop(); G.prey.splice(G.prey.indexOf(q), 1); G.scene.remove(q.A.root); } } }
  } else {
    l.mode = 'move'; const d = go(l, P.den.x + Math.cos(l.i) * 4, P.den.z + Math.sin(l.i) * 4, T.ok ? 3.6 : 5, dt);
    if (d < 6) {
      if (T.ok) { const f = h.dom ? 18 : h.members[0] && h.members[0].S.big ? 15 : 12; P.food = Math.min(100, P.food + f); P.band = Math.min(100, P.band + 1); DN.log.ok++; DN.log.food += f; if (Math.hypot(P.den.x - G.player.x, P.den.z - G.player.z) < 120) emit('info', l.name + ' brengt een prooi naar het hol'); }
      l.trip = null; l.tripT = 110 + R() * 90; l.st = 'rest'; l.timer = 8;
    }
  }
  return true;
}

export function updateDen(dt) {
  if (!P.owned) return;
  if (!DN.told && G.chapter >= 3) { DN.told = true; emit('info', 'Druk op H voor het holbeheer: verdeel de taken van je troep'); }
  if (!DN.day) DN.day = G.day;
  assign();
  if (G.day !== DN.day) {
    const L = DN.log, lines = [];
    lines.push(DN.n.jager ? 'Jagers: ' + L.trips + (L.trips === 1 ? ' tocht' : ' tochten') + ', ' + L.ok + ' geslaagd, +' + L.food + ' voedsel' : 'Geen jagers aangewezen: de troep at alleen van jouw prooi');
    if (L.intr) lines.push('Wachters verjoegen ' + L.intr + (L.intr === 1 ? ' indringer' : ' indringers'));
    if (L.hy) lines.push("Hyena's bij het hol verjaagd");
    if (L.lost) lines.push('Verloren: ' + L.lost + (L.lost === 1 ? ' welp' : ' welpen'));
    lines.push('Voedsel ' + Math.round(P.food) + ' · band ' + Math.round(P.band) + ' · ' + adults().length + ' leeuwinnen · ' + D.cubs.length + ' welpen · rijk ' + RL.count);
    DN.report = { day: DN.day, lines }; DN.log = newLog(); DN.day = G.day;
  }
}

// ---------- scherm met tabbladen ----------
let el = null;
const TABS = [];
export function addTab(t) { TABS.push(t); TABS.sort((x, y) => x.o - y.o); }
const bar = (lbl, v, col, txt) => `<div class="dr"><span>${lbl}</span><i><b style="width:${Math.round(clamp(v, 0, 1) * 100)}%;background:${col}"></b></i><em>${txt}</em></div>`;
const HXN = ['leerling', 'jaagster', 'ervaren', 'meesterjager'], hxl = (l) => ((l.hx || 0) >= 16 ? 3 : (l.hx || 0) >= 8 ? 2 : (l.hx || 0) >= 3 ? 1 : 0);
function renderJobs() {
  assign();
  const A = adults(), cubs = D.cubs.length, guards = denCount('wachter') + denCount('oppas'), safe = clamp(0.25 + guards * 0.25 + (P.follow ? 0 : 0.2) + (G.flags.defend ? 0.3 : 0), 0, 1);
  let h = '<div class="dg">';
  h += bar('Voedsel', P.food / 100, '#c9473a', Math.round(P.food) + ' / 100') + bar('Veiligheid', safe, '#7aa8e0', guards ? guards + (guards === 1 ? ' bewaker' : ' bewakers') + ' bij het hol' : 'niemand bewaakt het hol');
  h += bar('Troepband', P.band / 100, '#e0a040', Math.round(P.band)) + bar('Groei', A.length / (G.flags.cap || 8), '#8cc85a', A.length + ' van ' + (G.flags.cap || 8) + ' leeuwinnen · ' + cubs + (cubs === 1 ? ' welp' : ' welpen')) + '</div>';
  h += `<div class="dp"><span>Prioriteit</span>${[['eten', 'Eten'], ['veilig', 'Veiligheid'], ['groei', 'Groei']].map(([k, t]) => `<button data-a="prio" data-v="${k}" class="${DN.prio === k && DN.auto ? 'on' : ''}">${t}</button>`).join('')}<button data-a="auto" class="${DN.auto ? 'on' : ''}" style="margin-left:auto">Automatisch verdelen: ${DN.auto ? 'AAN' : 'UIT'}</button></div>`;
  for (const j of ORDER) {
    const J = JOBS[j], ln = A.filter(l => l.job === j), names = ln.map(l => l.name + ' <em>' + (l.trait ? l.trait + ', ' : '') + HXN[hxl(l)] + (l.born !== undefined && G.day - l.born > l.life - 4 ? ', oud' : '') + (l.trip ? ', op jacht' : l.hurtT > 0 ? ', gewond' : '') + '</em>').join(', ') || '–';
    h += `<div class="dj"><u style="background:${J.col}"></u><div class="dn"><b>${J.n}</b><small>${J.d}</small></div>`;
    h += j === 'mee' ? `<div class="dc"><b>${ln.length}</b><small>de rest</small></div>` : `<div class="dc"><button data-a="cnt" data-j="${j}" data-d="-1">−</button><b>${DN.n[j]}</b><button data-a="cnt" data-j="${j}" data-d="1">+</button></div>`;
    h += `<div class="dl">${names}</div></div>`;
  }
  h += `<div class="drp"><b>${DN.report ? 'Rapport van dag ' + DN.report.day : 'Nog geen dagrapport: dat komt bij het begin van de volgende dag'}</b>${DN.report ? DN.report.lines.map(t => `<p>${t}</p>`).join('') : ''}<p class="dim">Bevelen buiten dit scherm: F volgen of thuisblijven · G roep iedereen · B wacht hier · Tab verdedig het hol</p></div>`;
  return h;
}
function clickJobs(d) {
  const a = d.a;
  if (a === 'prio') { DN.prio = d.v; DN.auto = true; }
  else if (a === 'auto') DN.auto = !DN.auto;
  else if (a === 'cnt') { DN.auto = false; const j = d.j, dd = +d.d, tot = DN.n.jager + DN.n.wachter + DN.n.oppas; if (dd < 0 ? DN.n[j] > 0 : tot < adults().length) DN.n[j] += dd; }
}
addTab({ id: 'taken', o: 1, title: 'Taken', need: () => P.owned, render: renderJobs, click: clickJobs });
export function renderDen() {
  if (!el) return;
  const tabs = TABS.filter(t => !t.need || t.need()); let cur = tabs.find(t => t.id === DN.tab); if (!cur) { cur = tabs[0]; DN.tab = cur.id; }
  el.innerHTML = `<div class="dh"><b>${P.owned ? 'Hol – beheer van je troep' : 'Je leeuw'}</b><span>Dag ${G.day} · H of Esc = sluiten</span></div><div class="tabs">${tabs.map(t => `<button data-a="tab" data-v="${t.id}" class="${t === cur ? 'on' : ''}">${t.title}</button>`).join('')}</div><div class="tb">${cur.render()}</div>`;
}
export function initDenUI(node) {
  el = node;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.a === 'tab') DN.tab = b.dataset.v; else { const cur = TABS.find(t => t.id === DN.tab); if (cur && cur.click) cur.click(b.dataset); }
    renderDen();
  });
}
export function toggleDen(v, tab) {
  if (!el) return false; const open = v === undefined ? !DN.open : v;
  if (tab) DN.tab = tab; else if (open && !DN.open && !P.owned) DN.tab = 'king';
  DN.open = open; el.style.display = open ? 'block' : 'none'; if (open) renderDen(); return open;
}
export function saveDen() { return { auto: DN.auto, prio: DN.prio, n: DN.n, told: DN.told }; }
export function loadDen(s) { if (!s) return; DN.auto = !!s.auto; DN.prio = s.prio || 'eten'; DN.n = { jager: 0, wachter: 0, oppas: 0, ...(s.n || {}) }; DN.told = !!s.told; DN.day = G.day; }
G.hooks.closeDen = () => toggleDen(false);
