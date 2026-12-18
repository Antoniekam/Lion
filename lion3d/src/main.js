// ===== Lion 3D: opstart, camera, invoer en de hoofdlus =====
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as W from './world.js';
import { makeDetailTextures, makeHeightTexture, makeTerrain, makeWater } from './terrain.js';
import { loadHuman, animPerson } from './people.js';
import { makeGrass } from './grass.js';
import { makeFlora } from './flora.js';
import { makeSky } from './sky.js';
import { catPt, preyPt, G, initGame, update, goal, place, setDiff, takeDown } from './game.js';
import { animate, makeAnimal, SPECIES } from './animals.js';
import { P, initPride, onKill, setChapter } from './pride.js';
import { RL, RN, saveRealm, loadRealm } from './realm.js';
import { D, saveDynasty, loadDynasty } from './dynasty.js';
import { V, saveVillage, loadVillage } from './village.js';
import { SE, makeRain, seasonSnap } from './season.js';
import { TR, saveTribes, loadTribes } from './tribes.js';
import { DN, initDenUI, toggleDen, renderDen, saveDen, loadDen } from './den.js';
import { F, saveFauna, loadFauna } from './fauna.js';
import { H, heroKill, saveHero, loadHero, farewell } from './hero.js';
import { RU, saveRule, loadRule, command, practice } from './rule.js';
import { L, saveLife, loadLife } from './life.js';
import { X, saveExtra, loadExtra, startFire } from './extra.js';
import { AUTO, autoStep } from './auto.js';
import { HELP } from './help.js';
import { play } from './audio.js';
import { initHud, updateHud, banner, setWind } from './hud.js';
import { initAudio, ambience, sfx, setMute } from './audio.js';
import { clamp, lerp, smooth } from './util.js';
import { loadCat } from './cat.js';
import { GO, initGore, updateGore, goreEvent } from './gore.js';
import { angDiff } from './util.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search);
function guessQuality() {
  try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    return /Intel|UHD|Iris|Mali|Adreno|PowerVR|SwiftShader|llvmpipe/i.test(n) ? 'med' : 'high'; } catch (e) { return 'med'; }
}
const QUAL = qs.get('q') || localStorage.getItem('lion3d-q') || guessQuality();
const Q = { low: { far: 16000, grass: 22000, blades: 3, shadow: 1024, pr: 1, bloom: false, msaa: 0 }, med: { far: 36000, grass: 46000, blades: 3, shadow: 2048, pr: 1.25, bloom: true, msaa: 4 }, high: { far: 80000, grass: 100000, blades: 5, shadow: 4096, pr: 2, bloom: true, msaa: 4 } }[QUAL] || {};

const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
function pickPR() { const px = window.innerWidth * window.innerHeight, cap = QUAL === 'high' ? 4.2e6 : 1.9e6; return Math.max(0.8, Math.min(window.devicePixelRatio || 1, Q.pr, Math.sqrt(cap / px))); }
renderer.setPixelRatio(pickPR());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 1700);

// ---------- wereld ----------
const maps = W.generate();
const tex = makeDetailTextures();
const heightT = makeHeightTexture();
const terrain = makeTerrain(maps, tex); scene.add(terrain.mesh);
const water = makeWater(heightT, tex.macro); scene.add(water);
const grass = makeGrass(Q.grass, Q.blades, heightT, terrain.tintT); scene.add(grass.mesh);
// tweede laag gras voor de verte: grovere pollen in een ring om het fijne gras heen, zodat de vlakte niet kaal oogt
const grassFar = makeGrass(Q.far, 3, heightT, terrain.tintT); scene.add(grassFar.mesh); grassFar.mesh.receiveShadow = false;
const flora = makeFlora(tex.rock); scene.add(flora.group);
const sky = makeSky(scene, Q.shadow);
try { await loadHuman('models/human.glb'); } catch (e) { console.warn('mensmodel niet geladen, de eenvoudige pop wordt gebruikt', e); }
try { await loadCat('models/lion.glb', QUAL === 'low'); } catch (e) { console.warn('leeuwmodel niet geladen, de ingebouwde leeuw wordt gebruikt', e); }
initGame(scene); initPride(scene); initHud(); initGore(scene);
// ring onder de prooi waar je op mikt: wit = nog te ver, rood = binnen sprongbereik
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false })); aimRing.rotation.x = -Math.PI / 2; aimRing.renderOrder = 5; aimRing.visible = false; scene.add(aimRing); GO.flat = grass.U.uFlat.value;

// stof en zwevende pluisjes
const dustTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const dust = []; for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xcbb089, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); dust.push({ s, life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 1 }); }
let dustI = 0;
function puff(x, y, z, size, life, col) { const d = dust[dustI = (dustI + 1) % dust.length]; d.s.position.set(x, y, z); d.life = d.max = life; d.size = size; d.vx = (Math.random() - 0.5) * 0.8 + G.wind.x * 0.5; d.vz = (Math.random() - 0.5) * 0.8 + G.wind.z * 0.5; d.vy = 0.5 + Math.random() * 0.5; d.s.visible = true; d.s.material.color.set(col || 0xcbb089); }
const rain = makeRain(QUAL === 'high' ? 2600 : QUAL === 'low' ? 800 : 1600), rainC = new THREE.Color(); scene.add(rain.mesh);
const motes = (() => {
  const n = 500, pos = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) pos[i] = Math.random();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uF: { value: new THREE.Vector3() }, uT: { value: 0 }, uW: { value: new THREE.Vector2(1, 0) }, uA: { value: 1 }, uS: { value: 1 } },
    vertexShader: `uniform vec3 uF; uniform float uT, uS; uniform vec2 uW; varying float vA;
      void main(){ vec3 p = position; vec2 dr = uW*uT*2.2; vec3 w = vec3(mod(p.x*90.0 + dr.x - uF.x, 90.0) - 45.0 + uF.x, uF.y + 0.3 + p.y*7.0 + sin(uT*0.7 + p.x*40.0)*0.5, mod(p.z*90.0 + dr.y - uF.z, 90.0) - 45.0 + uF.z);
      vA = 0.35 + 0.65*fract(p.y*13.0); vec4 mv = viewMatrix*vec4(w,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = min(5.0*uS, uS*(1.5 + 2.5*fract(p.x*7.0)) * 26.0 / -mv.z); }`,
    fragmentShader: `uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if(d > 0.5) discard; gl_FragColor = vec4(1.0, 0.95, 0.8, (1.0 - d*2.0) * 0.55 * vA * uA); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); return m;
})();

// ---------- minimap ----------
let miniT = 0;
(() => {
  const c = $('miniB'), g = c.getContext('2d'), im = g.createImageData(176, 176), d = im.data, t = maps.tint;
  for (let j = 0; j < 176; j++) for (let i = 0; i < 176; i++) {
    const x = -W.HALF + (i + 0.5) / 176 * W.SIZE, z = -W.HALF + (j + 0.5) / 176 * W.SIZE, h = W.heightAt(x, z), k = (j * 176 + i) * 4;
    const ti = (Math.min(W.MAPN - 1, (j + 0.5) / 176 * W.MAPN | 0) * W.MAPN + Math.min(W.MAPN - 1, (i + 0.5) / 176 * W.MAPN | 0)) * 4;
    let r = t[ti] * 0.62, gg = t[ti + 1] * 0.62, b = t[ti + 2] * 0.62; const rk = W.rockAt(x, z);
    if (rk > 0.3) { r = 120; gg = 108; b = 96; }
    if (h < 0.0) { r = 52; gg = 118; b = 150; } else if (h < 0.5) { r = 150; gg = 132; b = 96; }
    d[k] = r; d[k + 1] = gg; d[k + 2] = b; d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); g.fillStyle = 'rgba(40,62,28,0.75)';
  for (const tr of W.trees) g.fillRect((tr.x + W.HALF) / W.SIZE * 176 - 0.6, (tr.z + W.HALF) / W.SIZE * 176 - 0.6, 1.3, 1.3);
})();
function drawMini(cv = $('miniO'), S = 352, big = false) {
  const g = cv.getContext('2d'), m = (v) => (v + W.HALF) / W.SIZE * S, p = G.player;
  g.clearRect(0, 0, S, S); if (big) { g.imageSmoothingEnabled = true; g.drawImage($('miniB'), 0, 0, S, S); }
  if (P.owned) { const c = S / RN; for (const r of RL.reg) { if (!r.own) { if (r.claim > 0) { g.fillStyle = 'rgba(232,194,122,0.12)'; g.fillRect(r.i * c, r.j * c, c, c); } continue; } const tc = r.own > 2 ? TR.list[r.own - 3] : null, tcol = tc ? (tc.peace ? '110,190,120' : tc.col) : '';
      g.fillStyle = r.own === 1 ? 'rgba(232,194,122,0.26)' : tc ? 'rgba(' + tcol + ',0.3)' : 'rgba(200,60,45,0.26)'; g.fillRect(r.i * c, r.j * c, c, c); g.strokeStyle = r.own === 1 ? 'rgba(232,194,122,0.8)' : tc ? 'rgba(' + tcol + ',0.85)' : 'rgba(215,70,50,0.8)'; g.lineWidth = 1.5; g.strokeRect(r.i * c + 1, r.j * c + 1, c - 2, c - 2); }
    if (!RL.rivalDown) { const x = m(RL.rival.den.x), y = m(RL.rival.den.z); g.fillStyle = '#d6503c'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y + 6); g.lineTo(x - 8, y + 6); g.closePath(); g.fill(); g.stroke(); }
    if (RL.intr.st !== 'off') { g.fillStyle = '#ff5a3c'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(m(RL.intr.e.x), m(RL.intr.e.z), 6 + 2 * Math.sin(performance.now() / 180), 0, 6.3); g.fill(); g.stroke(); } }
  g.lineWidth = 2;
  for (const hd of G.herds) { if (!hd.known) continue; g.fillStyle = SPECIES[hd.kind].mini || '#ccc'; g.strokeStyle = 'rgba(0,0,0,0.75)'; g.beginPath(); g.arc(m(hd.x), m(hd.z), 6, 0, 6.3); g.fill(); g.stroke(); }
  g.strokeStyle = '#c0392b'; g.lineWidth = 3; for (const c of G.carcasses) if (c.meat > 0) { const x = m(c.x), y = m(c.z); g.beginPath(); g.moveTo(x - 5, y - 5); g.lineTo(x + 5, y + 5); g.moveTo(x + 5, y - 5); g.lineTo(x - 5, y + 5); g.stroke(); }
  if (G.chapter >= 2) { const x = m(P.den.x), y = m(P.den.z); g.fillStyle = '#e8c27a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y + 6); g.lineTo(x - 8, y + 6); g.closePath(); g.fill(); g.stroke(); }
  if (V.seen) { const x = m(V.x), y = m(V.z); g.fillStyle = '#c96b3a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.rect(x - 7, y - 3, 14, 9); g.moveTo(x - 10, y - 3); g.lineTo(x, y - 12); g.lineTo(x + 10, y - 3); g.closePath(); g.fill(); g.stroke(); for (const o of V.men) if (o.st === 'hunt') { g.fillStyle = '#ff3b30'; g.fillRect(m(o.x) - 4, m(o.z) - 4, 8, 8); g.strokeRect(m(o.x) - 4, m(o.z) - 4, 8, 8); } }
  for (const b of F.brutes) if (!b.calf && b.st !== 'gone' && Math.hypot(b.x - p.x, b.z - p.z) < 300) { const x = m(b.x), y = m(b.z); g.fillStyle = '#9a9490'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y); g.lineTo(x, y + 7); g.lineTo(x - 7, y); g.closePath(); g.fill(); g.stroke(); }
  for (const pk of F.packs) if (pk.seen && pk.st !== 'off') { const x = m(pk.den.x), y = m(pk.den.z); g.fillStyle = '#7a4a2a'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 6, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); }
  // wind
  g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 2; const wx = 30, wy = 30; g.beginPath(); g.moveTo(wx - G.wind.x * 14, wy - G.wind.z * 14); g.lineTo(wx + G.wind.x * 14, wy + G.wind.z * 14); g.lineTo(wx + G.wind.x * 14 - (G.wind.x * 0.8 + G.wind.z * 0.6) * 9, wy + G.wind.z * 14 - (G.wind.z * 0.8 - G.wind.x * 0.6) * 9); g.stroke();
  if (big) {
    g.font = '600 13px Segoe UI, sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.fillStyle = '#f4ead8';
    const lab = (t, x, z, dy = -14) => { g.strokeText(t, m(x), m(z) + dy); g.fillText(t, m(x), m(z) + dy); };
    if (G.chapter >= 2) lab(P.owned ? 'Jouw hol' : 'Troep', P.den.x, P.den.z); if (P.owned && !RL.rivalDown) lab('Rode Manen', RL.rival.den.x, RL.rival.den.z); if (V.seen) lab('Dorp', V.x, V.z, -18);
    if (P.owned) for (const t of TR.list) if (!t.down) { const x = m(t.den.x), y = m(t.den.z); g.fillStyle = 'rgb(' + (t.peace ? '110,190,120' : t.col) + ')'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y + 6); g.lineTo(x - 8, y + 6); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.fillStyle = '#f4ead8'; lab(RU.known[t.id] ? t.name : 'Onbekende troep', t.den.x, t.den.z); }
    for (const pk of F.packs) if (pk.seen && pk.st !== 'off') lab(pk.kind === 'hond' ? 'Hondenhol' : 'Hyenahol', pk.den.x, pk.den.z);
    for (const hd of G.herds) if (hd.known && hd.members.length) lab(SPECIES[hd.kind].pl, hd.x, hd.z, 20);
  }
  // jij
  g.save(); g.translate(m(p.x), m(p.z)); g.rotate(p.h + Math.PI / 2); g.fillStyle = '#ffd36b'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
}

// ---------- nabewerking ----------
const Grade = {
  uniforms: { tDiffuse: { value: null }, uNight: { value: 0 }, uWarm: { value: 0 }, uHurt: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uNight, uWarm, uHurt; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, mix(1.22, 0.95, uNight));
      c *= mix(vec3(1.0), vec3(1.07, 1.0, 0.9), uWarm); c = mix(c, c*vec3(0.72, 0.86, 1.25), uNight*0.6);
      c = mix(c, c*c*(3.0 - 2.0*clamp(c, 0.0, 1.0)), 0.0);
      vec3 sh = vec3(0.98, 1.0, 1.05), hi = vec3(1.04, 1.0, 0.95); c *= mix(sh, hi, smoothstep(0.0, 0.8, l));
      vec2 q = vUv - 0.5; float v = smoothstep(0.85, 0.25, length(q*vec2(1.0, 0.85))); c *= mix(0.62, 1.0, v);
      c = mix(c, vec3(l)*vec3(1.2,0.7,0.6), uHurt*(1.0 - v));
      gl_FragColor = vec4(c, 1.0); }`,
};
let composer, bloom, grade;
function buildComposer() {
  const w = canvas.clientWidth, h = canvas.clientHeight, pr = renderer.getPixelRatio();
  const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: Q.msaa });
  composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (Q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.16, 0.7, 0.95); composer.addPass(bloom); }
  grade = new ShaderPass(Grade); composer.addPass(grade);
  composer.addPass(new OutputPass());
}
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
}
window.addEventListener('resize', resize); resize(); buildComposer(); resize();

// ---------- camera ----------
const cam = { yaw: -0.9, pitch: 0.74, dist: 21, tdist: 21, tyaw: -0.9, tpitch: 0.74, x: W.spawn.x, y: 0, z: W.spawn.z, fix: localStorage.getItem('lion3d-cam') !== 'vrij', fdist: 8.5, fov: 30, kc: 0 };
const focus = new THREE.Vector3();
// Twee standen: vrij (van bovenaf, draaien met A en D) en vast achter de leeuw (toets Q): de camera volgt dan de kijkrichting van de leeuw.
// Tijdens de worsteling met een prooi komt de camera dichtbij en laag.
function updateCamera(dt, title) {
  const p = G.player, g = G.grip, fix = cam.fix && !title && !P.duel;
  if (title) cam.tyaw += dt * 0.05;
  cam.kc = lerp(cam.kc, g ? 1 : 0, 1 - Math.exp(-dt * (g ? 4 : 1.6)));
  if (fix && !g && (p.speed > 0.6 || p.leap)) cam.tyaw += angDiff(cam.tyaw, p.h + Math.PI) * (1 - Math.exp(-dt * (p.speed > 7 ? 3.4 : 2.4)));
  if (fix && g && g.ph === 'drag') cam.tyaw += angDiff(cam.tyaw, g.q.h + Math.PI + g.side * 1.1) * (1 - Math.exp(-dt * 6));   // van opzij, anders staat de leeuw voor de prooi
  let tp = fix ? 0.25 : cam.tpitch, td = fix ? cam.fdist : cam.tdist, tf = fix ? 46 : 30, up = fix ? 1.55 : 0.8;
  if (cam.kc > 0.01) { tp = lerp(tp, fix ? 0.3 : 0.5, cam.kc); td = lerp(td, Math.min(td, fix ? 7.5 : 11.5), cam.kc); up = lerp(up, 0.9, cam.kc); }
  cam.yaw = lerp(cam.yaw, cam.tyaw, 1 - Math.exp(-dt * 8)); cam.pitch = lerp(cam.pitch, tp, 1 - Math.exp(-dt * (fix ? 4 : 8))); cam.dist = lerp(cam.dist, td, 1 - Math.exp(-dt * (g ? 3.5 : 6)));
  if (Math.abs(cam.fov - tf) > 0.05) { cam.fov = lerp(cam.fov, tf, 1 - Math.exp(-dt * 4)); camera.fov = cam.fov; camera.updateProjectionMatrix(); }
  const la = fix ? 0.12 : 0.32, k = 1 - Math.exp(-dt * (fix ? 9 : 5.5));
  let fxp = p.x + p.vx * la, fzp = p.z + p.vz * la; if (g) { fxp = lerp(p.x, g.q.x, 0.5); fzp = lerp(p.z, g.q.z, 0.5); }
  cam.x = lerp(cam.x, fxp, k); cam.z = lerp(cam.z, fzp, k); cam.y = lerp(cam.y, p.y + up, k);
  focus.set(cam.x, cam.y, cam.z);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  let sx = 0, sy = 0; if (G.shake > 0) { sx = (Math.random() - 0.5) * G.shake * 0.5; sy = (Math.random() - 0.5) * G.shake * 0.5; }
  camera.position.set(cam.x + Math.cos(cam.yaw) * cp * cam.dist + sx, cam.y + sp * cam.dist + sy, cam.z + Math.sin(cam.yaw) * cp * cam.dist);
  const gy = W.heightAt(camera.position.x, camera.position.z) + (fix ? 1.0 : 1.5); if (camera.position.y < gy) camera.position.y = gy;
  camera.lookAt(focus);
}
function setCamFix(v) { cam.fix = v; try { localStorage.setItem('lion3d-cam', v ? 'fix' : 'vrij'); } catch (e) { } if (v) cam.tyaw = cam.yaw + angDiff(cam.yaw, G.player.h + Math.PI); $('kcam').textContent = v ? 'camera vrij' : 'camera vast'; }
const _v = new THREE.Vector3();
function project(x, y, z) { _v.set(x, y, z).project(camera); if (_v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1) return null; return { x: (_v.x * 0.5 + 0.5) * window.innerWidth, y: (-_v.y * 0.5 + 0.5) * window.innerHeight }; }

// ---------- invoer ----------
const keys = {}, inp = { mx: 0, mz: 0, sprint: false, stalkToggle: false, leapPressed: false, actPressed: false, restToggle: false, followToggle: false, roarPressed: false, markPressed: false, dragPressed: false, bite: false };
let paused = false, photo = false, mouseMove = false, rdrag = false, mouse = { x: 0, y: 0 }, lastM = { x: 0, y: 0 };
window.addEventListener('keydown', (e) => {
  if (e.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); return; }
  keys[e.code] = true;
  if (!G.started) { if (e.code === 'Enter') start(!!localStorage.getItem(SAVE)); return; }
  if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') inp.stalkToggle = true;
  if (e.code === 'Space') { inp.leapPressed = true; e.preventDefault(); }
  if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter') inp.actPressed = true;
  if (e.code === 'KeyZ') inp.restToggle = true;
  if (e.code === 'KeyF') inp.followToggle = true;
  if (e.code === 'KeyT') inp.markPressed = true;
  if (e.code === 'KeyX') inp.dragPressed = true;
  if (e.code === 'KeyR' && !G.dead) { inp.roarPressed = true; sfx.roar(); G.shake = 0.3; for (const q of G.prey) if (Math.hypot(q.x - G.player.x, q.z - G.player.z) < 90) q.alert = Math.min(1, q.alert + 0.7); }
  if (e.code === 'Tab') e.preventDefault();
  if (overlay) { if (['Escape', 'KeyI', 'F1', 'KeyY'].includes(e.code)) setOverlay(null); e.preventDefault(); return; }
  if (e.code === 'KeyH' || (e.code === 'Escape' && DN.open)) { if (paused && !DN.open) return; paused = toggleDen(); $('pause').style.display = 'none'; return; }
  if ((e.code === 'KeyL' || e.code === 'KeyJ') && (!paused || DN.open)) { paused = toggleDen(true, e.code === 'KeyL' ? 'story' : P.owned ? 'dyn' : 'king'); return; }
  if (DN.open) return;
  if ((e.code === 'KeyI' || e.code === 'F1') && !paused) { setOverlay('help'); e.preventDefault(); return; }
  if (e.code === 'KeyY' && !paused) { setOverlay('map'); return; }
  if (e.code === 'Tab') command('def');
  if (e.code === 'KeyG') command('call');
  if (e.code === 'KeyB') command('wait');
  if (e.code === 'KeyO') practice();
  if (e.code === 'KeyK') { save(); banner('', 'Spel opgeslagen', 2); }
  if (e.code === 'KeyQ') { setCamFix(!cam.fix); banner('', cam.fix ? 'Camera vast achter je leeuw (Q = weer vrij)' : 'Camera vrij (Q = vast achter je leeuw)', 2.5); }
  if (e.code === 'KeyV') { G.scentMode = !G.scentMode; banner('', G.scentMode ? 'Geurmodus aan: je ziet waar kuddes, aas en roofdieren zijn' : 'Geurmodus uit', 2.5); }
  if (e.code === 'KeyU') { AUTO.on = !AUTO.on; AUTO.herd = null; banner('', AUTO.on ? 'Automatische piloot aan: je leeuw zorgt voor zichzelf (U = uit)' : 'Automatische piloot uit', 3); }
  if (e.code === 'Equal' || e.code === 'NumpadAdd') { G.speedK = Math.min(4, G.speedK * 2); banner('', 'Tijd ' + G.speedK + '× zo snel', 1.5); }
  if (e.code === 'Minus' || e.code === 'NumpadSubtract') { G.speedK = Math.max(1, G.speedK / 2); banner('', G.speedK === 1 ? 'Tijd op gewone snelheid' : 'Tijd ' + G.speedK + '× zo snel', 1.5); }
  if (e.code === 'KeyP' || e.code === 'Escape') { paused = !paused; $('pause').style.display = paused ? 'block' : 'none'; }
  if (e.code === 'F8') { photo = !photo; $('hud').classList.toggle('hide', photo); e.preventDefault(); }
  if (e.code === 'KeyM') { muted = !muted; setMute(muted); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
let muted = false, overlay = null, tipT = 0;
function showTip(t) { $('tip').textContent = t; $('tip').style.display = 'block'; $('tip').style.top = P.duel ? '104px' : '20px'; tipT = 9; }   // bovenaan, zodat de tip niet door een melding heen staat
function setOverlay(o) {
  overlay = o; paused = !!o; $('help').style.display = o === 'help' ? 'block' : 'none'; $('bigmap').style.display = o === 'map' ? 'block' : 'none';
  if (o === 'help') $('help').innerHTML = HELP; if (o === 'map') drawMini($('bigC'), 640, true);
}
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseMove = false; rdrag = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('mousedown', (e) => { if (e.button === 0) mouseMove = true; if (e.button === 2 || e.button === 1) rdrag = true; lastM.x = e.clientX; lastM.y = e.clientY; });
window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseMove = false; if (e.button === 2 || e.button === 1) rdrag = false; });
window.addEventListener('mousemove', (e) => {
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (rdrag) { cam.tyaw += (e.clientX - lastM.x) * 0.006; cam.tpitch = clamp(cam.tpitch + (e.clientY - lastM.y) * 0.004, 0.5, 1.2); }
  lastM.x = e.clientX; lastM.y = e.clientY;
});
canvas.addEventListener('wheel', (e) => { if (cam.fix) cam.fdist = clamp(cam.fdist * (e.deltaY > 0 ? 1.12 : 0.89), 5, 22); else cam.tdist = clamp(cam.tdist * (e.deltaY > 0 ? 1.12 : 0.89), 10, 85); e.preventDefault(); }, { passive: false });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function groundUnderMouse() {
  ndc.set((mouse.x / window.innerWidth) * 2 - 1, -(mouse.y / window.innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  const o = ray.ray.origin, d = ray.ray.direction; let t = 0;
  for (let i = 0; i < 260; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, h = W.heightAt(x, z); if (y <= h) return { x, z }; t += Math.max(0.4, (y - h) * 0.6); }
  return null;
}
function readInput(dt) {
  let f = 0, s = 0;
  if (keys.ArrowUp) f += 1; if (keys.ArrowDown) f -= 1; if (keys.ArrowRight) s += 1; if (keys.ArrowLeft) s -= 1;
  if (keys.KeyA) cam.tyaw += dt * 1.7; if (keys.KeyD) cam.tyaw -= dt * 1.7;
  if (cam.fix) { if (keys.KeyW) cam.fdist = clamp(cam.fdist * (1 - dt * 1.2), 5, 22); if (keys.KeyS) cam.fdist = clamp(cam.fdist * (1 + dt * 1.2), 5, 22); }
  else { if (keys.KeyW) cam.tdist = clamp(cam.tdist * (1 - dt * 1.2), 10, 85); if (keys.KeyS) cam.tdist = clamp(cam.tdist * (1 + dt * 1.2), 10, 85); }
  // vooruit = van de camera af
  const fx = -Math.cos(cam.yaw), fz = -Math.sin(cam.yaw), rx = -fz, rz = fx;
  inp.mx = fx * f + rx * s; inp.mz = fz * f + rz * s;
  if (mouseMove && !f && !s) { const g = groundUnderMouse(); if (g) { const dx = g.x - G.player.x, dz = g.z - G.player.z, d = Math.hypot(dx, dz); if (d > 0.8) { const k = Math.min(1, d / 3); inp.mx = dx / d * k; inp.mz = dz / d * k; } } }
  inp.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
  inp.bite = !!(keys.Space || keys.KeyE || keys.Enter || keys.NumpadEnter);
}

// ---------- gebeurtenissen ----------
function handleEvents() {
  for (const e of G.events) {
    if (G.hooks.hero) G.hooks.hero(e); if (G.hooks.life) G.hooks.life(e); if (G.hooks.rule) G.hooks.rule(e);
    goreEvent(e);
    if (e.type === 'grab') { sfx.grab(); sfx.bleat(e.q.S, 1); const P0 = G.player; for (let i = 0; i < 6; i++) puff(e.q.x + (Math.random() - 0.5) * 2, P0.y + 0.2, e.q.z + (Math.random() - 0.5) * 2, 1.4, 1.2); continue; }
    if (e.type === 'fall') { sfx.fall(); for (let i = 0; i < 12; i++) puff(e.q.x + (Math.random() - 0.5) * 3, e.q.y + 0.2, e.q.z + (Math.random() - 0.5) * 3, 1.8, 1.5); continue; }
    if (e.type === 'thrash') { sfx.thrash(e.k); if (e.k > 0.3 && Math.random() < 0.7) sfx.bleat(e.q.S, e.k); for (let i = 0; i < 3; i++) puff(e.q.x + (Math.random() - 0.5) * 2, e.q.y + 0.2, e.q.z + (Math.random() - 0.5) * 2, 1.1, 0.9); continue; }
    if (e.type === 'claw') { sfx.grab(); continue; }
    if (e.type === 'kill') { const sc = heroKill(e); banner(e.by ? 'De troep jaagt mee' : sc && sc.b.length ? sc.b.join(' · ') : 'Prooi gevangen', e.text + (sc ? '  ' + '★'.repeat(sc.stars) : '')); sfx.kill(); onKill(e); if (!e.by) for (const l of P.lions) l.tired = Math.max(l.tired, 25); save(); }
    else if (e.type === 'chapterStart') { banner('Hoofdstuk ' + e.n, e.text, 4.5); save(); }
    else if (e.type === 'duel') { banner('Duel', e.text, 3); sfx.roar(); }
    else if (e.type === 'crown') { banner('Overwinning', e.text, 6); sfx.chapter(); setTimeout(() => sfx.roar(), 900); save(); }
    else if (e.type === 'intruder') { banner('Indringer', e.text, 4.5); sfx.spotted(); }
    else if (e.type === 'provoke') { banner('Uitgedaagd', e.text, 4); sfx.roar(); }
    else if (e.type === 'raid') { banner('Hol verstoord', e.text, 4.5); sfx.miss(); }
    else if (e.type === 'won') { banner('Overwinning', e.text, 4); sfx.goal(); save(); }
    else if (e.type === 'claim') { banner('Nieuw gebied', e.text, 3.5); sfx.goal(); save(); }
    else if (e.type === 'conquer') { banner('De Rode Manen zijn verslagen', e.text, 6); sfx.chapter(); setTimeout(() => sfx.roar(), 900); save(); }
    else if (e.type === 'litter') { banner('Welpen', e.text, 5); sfx.chapter(); save(); }
    else if (e.type === 'hyenas') { banner('Gevaar bij het hol', e.text, 5); if (!play('hyena', 0.7)) sfx.spotted(); }
    else if (e.type === 'hyhit') { banner('', e.text, 1.5); sfx.hit(); }
    else if (e.type === 'cubdead') { banner('Verlies', e.text, 4.5); sfx.miss(); save(); }
    else if (e.type === 'heir') { banner('Erfgenaam', e.text, 5); sfx.chapter(); save(); }
    else if (e.type === 'succeed') { banner('Generatie ' + e.gen, e.text, 6); sfx.chapter(); setTimeout(() => sfx.roar(), 900); cam.x = G.player.x; cam.z = G.player.z; save(); }
    else if (e.type === 'village') { banner('Het dorp', e.text, 5.5); }
    else if (e.type === 'hunt') { banner('Wraakjacht', e.text, 5); sfx.spotted(); }
    else if (e.type === 'peace') { banner('Vrede', e.text, 6); sfx.chapter(); save(); }
    else if (e.type === 'gift') { banner('Geschenk aangenomen', e.text, 5); sfx.goal(); save(); }
    else if (e.type === 'conquer2') { banner('De ' + e.name + ' zijn onderworpen', e.text, 6); sfx.chapter(); setTimeout(() => sfx.roar(), 900); save(); }
    else if (e.type === 'season') { banner(e.dry ? 'Droge tijd' : 'Regentijd', e.text, 6); sfx.chapter(); }
    else if (e.type === 'escaped') { banner('Ontkomen', e.text, 4); sfx.goal(); save(); }
    else if (e.type === 'manhit') { banner('', e.text, 2); sfx.hit(); }
    else if (e.type === 'speared') { banner('', e.text, 1.5); }
    else if (e.type === 'lost') { banner('', e.text, 4); }
    else if (e.type === 'ach') { banner('Prestatie', e.text, 4); sfx.chapter(); }
    else if (e.type === 'level') { banner('Nieuw niveau', e.text, 4.5); sfx.chapter(); }
    else if (e.type === 'star') { banner('Faam ' + '★'.repeat(e.n), e.text, 5.5); sfx.chapter(); }
    else if (e.type === 'tip') showTip(e.text);
    else if (e.type === 'daily') { banner('Dagdoel behaald', e.text, 2.8); sfx.goal(); }
    else if (e.type === 'alarm') { banner('', e.text, 3.5); sfx.spotted(); }
    else if (e.type === 'ally') { banner('Bondgenoot', e.text, 6); sfx.chapter(); }
    else if (e.type === 'nemesis') { banner('Uitdager', e.text, 5.5); sfx.roar(); }
    else if (e.type === 'victory') { banner('Koning van de Serengeti', e.text, 10); sfx.chapter(); setTimeout(() => sfx.roar(), 900); save(); }
    else if (e.type === 'brute') { banner('Gevaar', e.text, 4); if (e.kind !== 'olifant' || !play('olifant', 0.7)) sfx.spotted(); }
    else if (e.type === 'trample') { banner('', e.text, 2.5); sfx.hit(); }
    else if (e.type === 'pack') { banner(e.kind === 'hond' ? 'Wilde honden' : "Hyena's", e.text, 5); if (e.kind !== 'hyena' || !play('hyena', 0.6)) sfx.spotted(); }
    else if (e.type === 'thief') { banner('Prooi gestolen', e.text, 4.5); sfx.miss(); }
    else if (e.type === 'scav') { banner('Buit', e.text, 4); sfx.goal(); }
    else if (e.type === 'predhit') { if (!e.quiet) banner('Verjaagd', e.text, 3); sfx.goal(); }
    else if (e.type === 'denkill') { banner('Hol vernietigd', e.text, 5); sfx.chapter(); save(); }
    else if (e.type === 'hurt') { sfx.hit(); }
    else if (e.type === 'hit') { sfx.hit(); if (!e.quiet) banner('', e.text, 1.2); }
    else if (e.type === 'info') banner('', e.text, 2);
    else if (e.type === 'fire') { banner('Bosbrand', e.text, 6); sfx.alarm && sfx.alarm(); }
    else if (e.type === 'birds') { banner('', e.text, 2.5); sfx.birds(); }
    else if (e.type === 'thunder') { const fl = $('flash'); setTimeout(() => { fl.style.opacity = 0.5 * e.vol + 0.15; setTimeout(() => { fl.style.opacity = 0; }, 90); setTimeout(() => { fl.style.opacity = 0.3 * e.vol; setTimeout(() => { fl.style.opacity = 0; }, 70); }, 190); }, 0); setTimeout(() => sfx.thunder(e.vol), e.delay * 1000); }
    else if (e.type === 'report') showTip('Ochtend van dag ' + e.day + ': ' + e.text);
    else if (e.type === 'miss') { banner('', e.text, 2); sfx.miss(); }
    else if (e.type === 'goal') { banner('Doel behaald', e.text, 2.6); sfx.goal(); save(); }
    else if (e.type === 'chapter') { setTimeout(() => { banner(G.chapterName, e.text, 3.5); sfx.chapter(); }, 2600); }
    else if (e.type === 'dawn') banner('Zonsopkomst', e.text, 3);
    else if (e.type === 'leap') sfx.leap();
    else if (e.type === 'splash' || e.type === 'drink') sfx.splash();
    else if (e.type === 'spotted') sfx.spotted();
    else if (e.type === 'tired') banner('', e.text, 1.5);
    else if (e.type === 'dead') { localStorage.removeItem(SAVE); const fw = farewell(e.text); $('overP').innerHTML = e.text + '<br><br><b>' + fw[0] + '</b><br>' + fw[1] + (fw[2] ? '<br><small>' + fw[2] + '</small>' : ''); AUTO.on = false; setTimeout(() => { $('over').style.display = 'flex'; }, 1800); }
  }
  G.events.length = 0;
}
// ---------- opslaan ----------
const SAVE = 'lion3d-save-v1';
function save() {
  if (!G.started || G.dead || P.duel) return; const p = G.player;
  try { localStorage.setItem(SAVE, JSON.stringify({ v: 1, time: G.time, day: G.day, chapter: G.chapter, done: G.goals.filter(g => g.done).map(g => g.id), chapterDone: G.chapterDone, kills: G.kills, wind: G.wind.ang, p: { x: p.x, z: p.z, h: p.h, hunger: p.hunger, thirst: p.thirst, health: p.health, stamina: p.stamina }, pride: { owned: P.owned, band: P.band, food: P.food, follow: P.follow, kingGone: P.kingGone }, realm: saveRealm(), dyn: saveDynasty(), vil: saveVillage(), tr: saveTribes(), den: saveDen(), fau: saveFauna(), hero: saveHero(), rule: saveRule(), life: saveLife(), extra: saveExtra() })); } catch (e) { }
}
function load() {
  let s; try { s = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { } if (!s || s.v !== 1) return false;
  const p = G.player; G.time = s.time; G.day = s.day; G.kills = s.kills; G.wind.ang = s.wind || 0; Object.assign(p, s.p);
  setChapter(s.chapter, true); for (const g of G.goals) if (s.done.includes(g.id)) g.done = true; G.chapterDone = s.chapterDone;
  Object.assign(P, s.pride); P.day = G.day; loadRealm(s.realm); loadDynasty(s.dyn); loadVillage(s.vil); loadTribes(s.tr); loadDen(s.den); loadFauna(s.fau); loadHero(s.hero); loadRule(s.rule); loadLife(s.life); loadExtra(s.extra); seasonSnap(G);
  if (P.owned || P.kingGone) { P.kingGone = true; P.king.A.root.visible = false; for (const l of P.lions) { l.x = p.x + Math.cos(l.i) * 6; l.z = p.z + Math.sin(l.i) * 6; } }
  cam.x = p.x; cam.z = p.z; return true;
}
setInterval(save, 15000);
function start(cont) {
  if (G.started) return; if (cont === true) load(); else localStorage.removeItem(SAVE);
  $('who').textContent = H.name;
  G.started = true; initAudio();
  $('title').style.opacity = 0; setTimeout(() => { $('title').style.display = 'none'; }, 800); $('hud').classList.remove('hide');
  cam.tyaw = cam.yaw; banner('Hoofdstuk ' + G.chapter, G.chapterName, 4.5);
}
$('start').addEventListener('click', () => start(false));
if (localStorage.getItem(SAVE)) { $('cont').style.display = 'inline-block'; $('start').textContent = 'Nieuw leven'; }
$('cont').addEventListener('click', () => start(true));
$('again').addEventListener('click', () => location.reload());
document.querySelectorAll('#title .df a').forEach(a => { a.classList.toggle('on', a.dataset.d === G.dk); a.addEventListener('click', () => { setDiff(a.dataset.d); document.querySelectorAll('#title .df a').forEach(o => o.classList.toggle('on', o.dataset.d === G.dk)); }); });
document.querySelectorAll('#title .q a[data-q]').forEach(a => { a.classList.toggle('on', a.dataset.q === QUAL); a.addEventListener('click', () => { localStorage.setItem('lion3d-q', a.dataset.q); location.search = '?q=' + a.dataset.q; }); });

// ---------- hoofdlus ----------
let growlT = 0; let fpsNow = 60; let last = performance.now(), T = 0, stepT = 0, fpsAcc = 0, fpsN = 0, lowT = 0;
function frame(dt) {
  readInput(dt);
  const sdt = dt * (G.slow > 0 ? 0.3 : 1);
  if (tipT > 0) { tipT -= dt; if (tipT <= 0) $('tip').style.display = 'none'; }
  if (!paused) {
    if (G.speedK > 1 && (P.duel || V.hunt || G.player.health < 35 || G.dead)) G.speedK = 1;
    for (let n = 0; n < G.speedK; n++) {
      if (AUTO.on) autoStep(inp, sdt);
      if (G.hooks.drive) G.hooks.drive(inp, sdt);   // koppeling voor tests en opnames
      update(sdt, inp, cam);
      inp.stalkToggle = inp.leapPressed = inp.actPressed = inp.restToggle = inp.followToggle = inp.roarPressed = inp.markPressed = inp.dragPressed = false;
      if (n < G.speedK - 1) handleEvents();
    }
    inp.stalkToggle = inp.leapPressed = inp.actPressed = inp.restToggle = inp.followToggle = inp.roarPressed = inp.markPressed = inp.dragPressed = false;
    T += sdt;
    handleEvents();
    // stof bij rennen
    const p = G.player; stepT -= dt;
    if (stepT <= 0) {
      stepT = 0.07;
      if (p.speed > 7 && !p.inWater) puff(p.x - Math.cos(p.h) * 0.8, p.y + 0.15, p.z - Math.sin(p.h) * 0.8, 0.9, 0.9);
      if (p.inWater && p.speed > 1.5) puff(p.x, 0.1, p.z, 0.7, 0.5, 0xdfe8e8);
      for (const q of G.prey) if (q.vis && q.speed > 8 && Math.random() < 0.35) puff(q.x, q.y + 0.15, q.z, 1.1, 1.1);
    }
    updateGore(sdt, focus);
    { const g = G.grip; growlT -= dt; if (g && g.holding && growlT <= 0) { growlT = 0.9 + Math.random() * 0.5; sfx.growl(); } if (p.act === 'eat' && growlT <= 0) { growlT = 0.5 + Math.random() * 0.7; sfx.tear(); } }
    for (const d of dust) if (d.life > 0) { d.life -= sdt; const k = 1 - d.life / d.max; d.s.position.x += d.vx * sdt; d.s.position.y += d.vy * sdt; d.s.position.z += d.vz * sdt; d.s.scale.setScalar(d.size * (0.6 + k * 2.2)); d.s.material.opacity = (1 - k) * 0.38 * (0.25 + 0.75 * sky.dayF); if (d.life <= 0) d.s.visible = false; }
  }
  updateCamera(dt, !G.started);
  sky.update(G.time, focus, cam.dist * 1.25 + 22);
  renderer.toneMappingExposure = sky.exposure;
  { const rn = SE.rain; rain.mesh.visible = rn > 0.02;
    if (rn > 0.02) { sky.sun.intensity *= 1 - 0.62 * rn; sky.hemi.intensity *= 1 - 0.2 * rn; rainC.setRGB(0.5, 0.55, 0.6).multiplyScalar(0.12 + 0.88 * sky.dayF); scene.fog.color.lerp(rainC, rn * 0.8); scene.background.copy(scene.fog.color);
      const ru = rain.U; ru.uF.value.copy(focus); ru.uT.value = T; ru.uA.value = rn * 0.42; ru.uW.value.set(G.wind.x, G.wind.z); ru.uL.value = 0.3 + 0.7 * sky.dayF; }
    scene.fog.density = 0.0021 * (1 + 1.6 * rn); water.material.uniforms.uFogD.value = scene.fog.density * 0.9; ambience('regen', 0.3 * rn); }
  { const big = cam.dist > 52; grass.U.uTile.value = big ? 132 : 64; grass.U.uWide.value = big ? 1.9 : 1; }
  { const gf = grassFar.U, nt = grass.U.uTile.value; gf.uTile.value = nt * 3.6; gf.uWide.value = grass.U.uWide.value * 2.7; gf.uTall.value = 1.25; gf.uInner.value = nt * 0.44; gf.uT.value = T; gf.uFocus.value.copy(focus); gf.uLion.value.set(G.player.x, G.player.y, G.player.z); gf.uWind.value.set(G.wind.x, G.wind.z); gf.uGust.value = grass.U.uGust.value; }
  { const am = G.aim; aimRing.visible = !!am && G.started; if (am) { const q = am.q, r = (q.S.L || 1.4) * 0.75 * (1 + 0.06 * Math.sin(T * 6)); aimRing.position.set(q.x, W.groundY(q.x, q.z) + 0.25, q.z); aimRing.scale.setScalar(r); aimRing.material.color.setHex(am.ok ? 0xff4a2a : 0xffffff); aimRing.material.opacity = am.ok ? 0.95 : 0.45; } }
  grass.U.uT.value = T; grass.U.uFocus.value.copy(focus); grass.U.uLion.value.set(G.player.x, G.player.y, G.player.z); grass.U.uWind.value.set(G.wind.x, G.wind.z);
  flora.wind.value = T; flora.lionU.value.set(G.player.x, G.player.y + 0.8, G.player.z);
  const wu = water.material.uniforms; wu.uT.value = T; wu.uSun.value.copy(sky.dir); wu.uSunC.value.copy(sky.sunCol).multiplyScalar(sky.sun.intensity * 0.5); wu.uSky.value.copy(scene.fog.color).lerp(sky.skyCol, 0.5).multiplyScalar(lerp(0.3, 1, sky.dayF)); wu.uFogC.value.copy(scene.fog.color); wu.uFogD.value = scene.fog.density; wu.uAmb.value = sky.amb;
  const mu = motes.uniforms; mu.uF.value.copy(focus); mu.uT.value = T; mu.uW.value.set(G.wind.x, G.wind.z); mu.uA.value = 0.25 + 0.75 * sky.dayF; mu.uS.value = renderer.getPixelRatio();
  grade.uniforms.uNight.value = 1 - sky.dayF; grade.uniforms.uWarm.value = sky.duskF; grade.uniforms.uHurt.value = G.player.health < 35 ? 0.5 - G.player.health / 70 : 0;
  // geluid
  ambience('savanne_dag', 0.14 * sky.dayF); ambience('savanne_nacht', 0.16 * (1 - sky.dayF));
  for (const q of G.pointers) { const dx = q.x - cam.x, dz = q.z - cam.z, d = Math.hypot(dx, dz) || 1, fx = -Math.cos(cam.yaw), fz = -Math.sin(cam.yaw); const sx = (dx * -fz + dz * fx) / d, sy = -(dx * fx + dz * fz) / d, rad = Math.min(window.innerWidth, window.innerHeight) * (q.prey ? 0.27 : 0.36); q.sx = window.innerWidth / 2 + sx * rad; q.sy = window.innerHeight / 2 + sy * rad; q.deg = Math.atan2(sx, -sy) * 180 / Math.PI; q.d = Math.hypot(q.x - G.player.x, q.z - G.player.z); }
  miniT -= dt; if (miniT <= 0 && G.started && !photo) { miniT = 0.2; drawMini(); }
  if (!photo && G.started) { updateHud(dt, project); setWind((Math.atan2(G.wind.z, G.wind.x) - (cam.yaw + Math.PI)) * 180 / Math.PI + 90); }
  if (!window.LION || !window.LION.noRender) composer.render();
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  frame(dt);
  // te traag? dan automatisch iets minder zwaar
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 2) { const fps = fpsN / fpsAcc; fpsNow = fps; window.LION.fps = fps; fpsAcc = 0; fpsN = 0; if (fps < 28) lowT++; else lowT = 0; if (lowT >= 2) { lowT = 0; const gi = grass.mesh.geometry; const gfi = grassFar.mesh.geometry; if (gfi.instanceCount > 12000) gfi.instanceCount = Math.max(12000, gfi.instanceCount * 0.75 | 0); if (gi.instanceCount > 20000) gi.instanceCount = Math.max(20000, gi.instanceCount * 0.75 | 0); else if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); resize(); } } }
  requestAnimationFrame(loop);
}
initDenUI($('den')); $('kcam').textContent = cam.fix ? 'camera vrij' : 'camera vast';
window.LION = { H, RU, AUTO, autoStep, command, practice, handleEvents, setOverlay, drawMini, F, makeAnimal, SPECIES, place, G, W, P, RL, D, V, SE, TR, DN, L, X, startFire, takeDown, toggleDen, onKill, animate, cam, frame, update, save, load, setChapter, start, inp, keys, sky, renderer, scene, camera, THREE, GO, setCamFix, catPt, preyPt, animPerson, setPaused: (v) => { paused = v; } };
frame(0.016);
$('load').style.opacity = 0; setTimeout(() => $('load').remove(), 700);
if (!qs.get('manual')) requestAnimationFrame((t) => { last = t; loop(t); });
