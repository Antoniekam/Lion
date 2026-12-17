// ===== seizoenen: regentijd en droge tijd, buien, en de grote trek van de kuddes =====
import * as THREE from 'three';
import * as W from './world.js';
import { clamp, lerp, smooth, TAU } from './util.js';

export const YEAR = 6;   // dagen per jaar: 3 regentijd, 3 droge tijd
export const SE = { uGreen: { value: 1 }, uWet: { value: 0 }, rain: 0, wet: 0, dry: false, yd: 0, name: 'Regentijd', was: null, trek: 0, severe: false, year: 0 };

export const yearDay = (G) => (((G.day - 1) + G.time / 24 + 1) % YEAR + YEAR) % YEAR;
// buien vallen alleen in de regentijd, in vlagen
function shower(yd) { return yd < 2.9 && Math.sin(yd * TAU * 1.7 + 4.2) + 0.55 * Math.sin(yd * TAU * 4.3 + 1) > 0.72; }

// elke trekkende kudde krijgt een plek voor de regentijd (thuis) en een plek bij de rivier voor de droge tijd
export function initSeason(G) {
  let k = 0;
  for (const hd of G.herds) {
    if (hd.kind === 'koe') continue;
    hd.home = { x: hd.x, z: hd.z };
    if (hd.kind === 'gazelle') continue;   // gazelles blijven waar ze zijn
    const side = hd.z > W.riverZ(hd.x) ? 1 : -1; let best = null;
    for (let i = 0; i < 40 && !best; i++) {
      const x = clamp(hd.x * 0.55 + ((k * 197 + i * 61) % 420) - 210, -W.HALF + 160, W.HALF - 160), z = W.riverZ(x) + side * (38 + (i % 5) * 9);
      if (W.heightAt(x, z) > 0.9 && W.rockAt(x, z) < 0.1 && Math.abs(z) < W.HALF - 140 && !G.herds.some(o => o.dryHome && Math.hypot(o.dryHome.x - x, o.dryHome.z - z) < 60)) best = { x, z };
    }
    hd.dryHome = best || hd.home; k++;
  }
  SE.was = null;
}
export const anchorOf = (hd) => (SE.dry && hd.dryHome) || hd.home;

// na laden of bij de start: kuddes staan meteen op de plek die bij het seizoen hoort
export function seasonSnap(G) {
  SE.yd = yearDay(G); SE.dry = SE.yd >= 3; SE.was = SE.dry; SE.trek = 0;
  const p = G.player;
  for (const hd of G.herds) {
    const a = hd.home && anchorOf(hd); if (!a || Math.hypot(a.x - hd.x, a.z - hd.z) < 150) continue;
    if (p && Math.hypot(hd.x - p.x, hd.z - p.z) < 170) continue;
    hd.x = hd.tx = a.x; hd.z = hd.tz = a.z; hd.trek = false;
    for (const m of hd.members) if (m.state !== 'down') { m.x = a.x + m.ox; m.z = a.z + m.oz; m.state = 'graze'; m.alert = 0; }
  }
}

export function updateSeason(G, dt, tscale, emit) {
  const yd = SE.yd = yearDay(G); SE.dry = yd >= 3; SE.year = Math.floor((G.day + G.time / 24) / YEAR);
  SE.severe = SE.dry && SE.year % 3 === 1;   // elk derde jaar is de droogte streng
  SE.name = SE.severe ? 'Strenge droogte' : SE.dry ? 'Droge tijd' : 'Regentijd';
  SE.uGreen.value = SE.dry ? 1 - smooth((yd - 3) / 1.3) : Math.max(smooth(yd / 0.7), 0);
  const target = shower(yd) ? 1 : 0;
  SE.rain = clamp(SE.rain + (target - SE.rain > 0 ? 0.11 : -0.07) * dt * (tscale > 1 ? 3 : 1), 0, 1);
  SE.wet = clamp(SE.wet + (SE.rain > 0.3 ? 0.06 : -0.012) * dt * tscale, 0, 1); SE.uWet.value = SE.wet;
  if (SE.was === null) SE.was = SE.dry;
  if (SE.was !== SE.dry) {
    SE.was = SE.dry; SE.trek = 200;
    emit('season', SE.severe ? 'Strenge droogte: water is schaars en de kuddes krijgen geen jongen' : SE.dry ? 'De grote trek: de kuddes trekken naar de rivier' : 'De regens zijn terug, de kuddes verspreiden zich over de vlakte', { dry: SE.dry });
  }
  if (SE.trek > 0) SE.trek -= dt * tscale;
}

// ---------- regen: strepen die met de camera meebewegen ----------
export function makeRain(count) {
  const pos = new Float32Array(count * 6), tip = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); pos.set([x, y, z, x, y, z], i * 6); tip[i * 2 + 1] = 1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aTip', new THREE.BufferAttribute(tip, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uF: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 0 }, uW: { value: new THREE.Vector2(1, 0) }, uL: { value: 1 } },
    vertexShader: `attribute float aTip; uniform vec3 uF; uniform float uT; uniform vec2 uW; varying float vA;
      void main(){ vec3 p = position; float sp = 26.0 + 10.0*fract(p.x*37.0);
        vec3 w = vec3(p.x*70.0, p.y*34.0 - uT*sp, p.z*70.0); w.xz += uW*uT*5.0;
        w = vec3(mod(w.x - uF.x, 70.0) - 35.0 + uF.x, mod(w.y, 34.0) + uF.y - 6.0, mod(w.z - uF.z, 70.0) - 35.0 + uF.z);
        w.y += aTip*1.1; w.xz -= uW*aTip*0.22; vA = 1.0 - aTip*0.6;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`,
    fragmentShader: `uniform float uA, uL; varying float vA; void main(){ gl_FragColor = vec4(vec3(0.78,0.84,0.92)*uL, uA*vA); }`,
  });
  const mesh = new THREE.LineSegments(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 5;
  return { mesh, U: mat.uniforms };
}
