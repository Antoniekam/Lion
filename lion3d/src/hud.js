// ===== schermteksten (HUD) =====
import { SE } from './season.js';
import { G, hourStr } from './game.js';
import { P } from './pride.js';
import { H, rank } from './hero.js';
import { AUTO } from './auto.js';
const $ = (id) => document.getElementById(id);
let bannerT = 0, lastGoals = '', marks = [], lastInfo = null, ptrs = [], lastDay = '', lastWho = '';
export function initHud() {
  const pc = $('ptrs'); for (let i = 0; i < 4; i++) { const d = document.createElement('div'); d.className = 'ptr'; d.innerHTML = '<svg viewBox="-13 -13 26 26"><path d="M0 -11 L7 6 L0 2 L-7 6 Z" fill="#e8c27a"/></svg><span></span>'; pc.appendChild(d); ptrs.push(d); }
  const m = $('marks'); for (let i = 0; i < 18; i++) { const d = document.createElement('div'); d.className = 'mark'; m.appendChild(d); marks.push(d); }
}
export function banner(small, big, dur = 3.2) { $('banner').children[0].textContent = small; $('banner').children[1].textContent = big; $('banner').style.opacity = 1; bannerT = dur; }
function bar(id, v) { const e = $(id); e.querySelector('b').style.width = Math.max(0, Math.min(100, v)) + '%'; e.classList.toggle('low', v < 25); }
export function updateHud(dt, project) {
  const p = G.player;
  bar('b-hp', p.health); bar('b-food', p.hunger); bar('b-water', p.thirst); bar('b-en', p.stamina); bar('b-fat', H.cond);
  const who = H.name + (H.nick ? ' ' + H.nick : '') + ' · ' + H.title + ' · ' + rank() + ' · niveau ' + H.lvl + (H.pts ? ' · ' + H.pts + ' punt' + (H.pts > 1 ? 'en' : '') + ' (H)' : '') + (AUTO.on ? ' · automatisch: ' + AUTO.note : '') + (G.speedK > 1 ? ' · tijd ' + G.speedK + '×' : ''); if (who !== lastWho) { lastWho = who; $('who').textContent = who; }
  const ds = H.daily.map(d => (d.done ? 1 : 0) + d.id).join(''); if (ds !== lastDay) { lastDay = ds; $('dayL').innerHTML = H.daily.map(d => `<li class="${d.done ? 'done' : ''}">${d.text}</li>`).join(''); $('dayH').style.display = H.daily.length ? 'block' : 'none'; }
  $('time').textContent = hourStr(); { const r = $('regL'), t = G.chapter >= 4 && G.regLine ? G.regLine : ''; if (r.textContent !== t) { r.textContent = t; r.className = G.regOwn === 1 ? 'own' : G.regOwn > 1 ? 'foe' : ''; } } $('dayN').textContent = (G.night ? 'Nacht' : 'Dag') + ' ' + G.day + ' · ' + SE.name;
  const gs = G.chapter + G.goals.map(g => (g.done ? 1 : 0) + g.text.length).join('');
  $('chapN').textContent = 'Hoofdstuk ' + G.chapter; $('chapT').textContent = G.chapterName;
  if (G.info !== lastInfo) { lastInfo = G.info; $('info').textContent = G.info; $('info').style.display = G.info ? 'block' : 'none'; }
  const du = $('duel'); if (P.duel) { du.style.display = 'block'; $('dp').querySelector('b').style.width = Math.max(0, p.health) + '%'; const fo = P.duel.foe; $('dk').querySelector('b').style.width = Math.max(0, fo.hp / (P.duel.hp0 || fo.maxhp) * 100) + '%'; $('dk').firstChild.textContent = fo.title; } else du.style.display = 'none';
  for (let i = 0; i < ptrs.length; i++) { const q = G.pointers[i], e = ptrs[i]; if (q && q.sx !== undefined) { e.style.display = 'block'; e.style.opacity = (bannerT > 0 && q.sy < window.innerHeight * 0.36 && Math.abs(q.sx - window.innerWidth / 2) < window.innerWidth * 0.3) ? 0 : 1; e.style.left = q.sx + 'px'; e.style.top = q.sy + 'px'; e.classList.toggle('prey', !!q.prey); e.firstChild.firstChild.setAttribute('transform', 'rotate(' + q.deg.toFixed(0) + ')'); e.lastChild.textContent = q.label + ' ' + Math.round(q.d) + ' m'; } else e.style.display = 'none'; }
  if (gs !== lastGoals) { lastGoals = gs; $('goalL').innerHTML = G.goals.map(g => `<li class="${g.done ? 'done' : ''}">${g.text}</li>`).join(''); }
  $('stanceTxt').textContent = G.grip ? 'Worsteling' : p.act === 'rest' ? 'Rusten' : p.act === 'eat' ? 'Eten' : p.act === 'drink' ? 'Drinken' : p.stalk ? 'Sluipen' : p.speed > 7 ? 'Sprint' : p.tired ? 'Buiten adem' : 'Lopen';
  const s = G.stealth, eb = $('eye').firstChild; eb.style.width = (s * 100) + '%'; eb.style.background = s >= 1 ? '#ff6b4a' : s > 0.38 ? '#f0a04a' : '#e8c27a';
  $('stealthTxt').textContent = s >= 1 ? 'Ontdekt' : s > 0.38 ? 'Argwaan' : 'Onopgemerkt';
  { const g = G.grip, e = $('grip'); if (g) { e.style.display = 'block'; const b = g.ph === 'bite'; $('gripT').innerHTML = g.ph === 'drag' ? 'Je klauwen zitten erin: de ' + g.q.S.name.toLowerCase() + ' sleurt je mee' : 'Keelbeet: je leeuw houdt vast · tik <kbd>Spatie</kbd> als de prooi spartelt'; $('gripA').style.width = (g.hold * 100) + '%'; $('gripB').style.width = (Math.max(0, g.life) * 100) + '%'; e.classList.toggle('warn', b && g.hold < 0.3); } else e.style.display = 'none'; }
  const h = $('hint'); if (G.hint && !G.grip) { h.style.display = 'block'; h.innerHTML = `<kbd>${G.hint[0]}</kbd>${G.hint[1]}`; } else h.style.display = 'none';
  $('heat').style.display = G.heat > 0.3 ? 'block' : 'none'; $('heat').textContent = G.shade ? 'Middaghitte: je ligt in de schaduw' : 'Middaghitte: zoek schaduw';
  $('hurt').style.boxShadow = `inset 0 0 180px 40px rgba(170,20,10,${p.health < 35 ? (0.5 - p.health / 70).toFixed(2) : 0})`;
  if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').style.opacity = 0; }
  // tekens boven prooi die iets doorheeft
  let n = 0;
  for (const q of G.prey) {
    if (n >= marks.length) break; if (!q.vis || q.state === 'down' || q.alert < 0.38) continue;
    const pos = project(q.x, q.y + q.S.sh + 1.0, q.z); if (!pos) continue;
    const m = marks[n++]; m.style.display = 'block'; m.style.left = pos.x + 'px'; m.style.top = pos.y + 'px';
    const hot = q.state === 'flee'; m.style.fontSize = ''; m.textContent = hot ? '!' : '?'; m.classList.toggle('hot', hot); m.style.opacity = hot ? Math.max(0, 1 - (q.zig % 100) * 0.0) : 1;
  }
  for (const k of G.marks) { if (n >= marks.length) break; const pos = project(k.x, k.y, k.z); if (!pos) continue; const m = marks[n++]; m.style.display = 'block'; m.style.left = pos.x + 'px'; m.style.top = pos.y + 'px'; m.textContent = k.text; m.classList.toggle('hot', !!k.hot); m.style.fontSize = k.text.length > 1 ? '13px' : ''; m.style.opacity = 1; }
  for (; n < marks.length; n++) marks[n].style.display = 'none';
}
export function setWind(deg) { $('windA').setAttribute('transform', `rotate(${deg.toFixed(1)})`); }
