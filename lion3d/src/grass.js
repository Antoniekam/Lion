// ===== wuivend gras: pollen die met de camera meeschuiven =====
import * as THREE from 'three';
import { SIZE, N } from './world.js';
import { rng } from './util.js';
import { SE } from './season.js';

export function makeGrass(count, blades, heightT, tintT) {
  const r = rng(42);
  // één pol = 3 gebogen sprieten
  const pos = [], uv = [], idx = [];
  const rows = 3, bw = blades >= 5 ? 0.028 : 0.04;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a), lean = 0.18 + 0.12 * (b % 3), off = 0.05 + 0.03 * (b % 2);
    const base = pos.length / 3;
    for (let i = 0; i < rows; i++) {
      const t = i / (rows - 1), w = bw * (1 - t * 0.8), bend = lean * t * t;
      for (const sgn of [-1, 1]) {
        pos.push(ca * sgn * w + sa * bend + off * sa, t, sa * sgn * w - ca * bend - off * ca);
        uv.push(sgn * 0.5 + 0.5, t);
      }
      if (i < rows - 1) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const off = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { off[i * 4] = r(); off[i * 4 + 1] = r(); off[i * 4 + 2] = r(); off[i * 4 + 3] = r(); }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.instanceCount = count;
  const U = { uFocus: { value: new THREE.Vector3() }, uT: { value: 0 }, uH: { value: heightT }, uTint: { value: tintT }, uLion: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2(1, 0) }, uTile: { value: 64 }, uGust: { value: 1 }, uWide: { value: 1 }, uInner: { value: 0 }, uTall: { value: 1 }, uGreen: SE.uGreen, uWet: SE.uWet, uFlat: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] } };
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aOff; uniform vec3 uFocus, uLion; uniform float uT, uTile, uGust, uWide, uGreen, uWet, uInner, uTall; uniform vec2 uWind; uniform sampler2D uH, uTint; uniform vec4 uFlat[4]; varying vec3 vG;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0,1.0,0.0);')
      .replace('#include <begin_vertex>', `
      vec2 wp = mod(aOff.xy*uTile - uFocus.xz, uTile) - uTile*0.5 + uFocus.xz;
      vec2 wu = wp / ${SIZE.toFixed(1)};
      float gh = texture2D(uH, wu*(${(N - 1).toFixed(1)}/${N.toFixed(1)}) + 0.5).r;
      vec4 tn = texture2D(uTint, wu + 0.5);
      tn.rgb = mix(tn.rgb, vec3(dot(tn.rgb, vec3(0.3,0.5,0.2))) * vec3(0.60,1.0,0.36), uGreen*0.8) * (1.0 - 0.15*uWet);
      float dfo = length(wp - uFocus.xz) / (uTile*0.5);
      float keep = step(aOff.z, tn.a*3.0) * (1.0 - smoothstep(0.8, 0.98, dfo)) * mix(1.0, smoothstep(uInner*0.8, uInner, length(wp - uFocus.xz)), step(0.001, uInner)) * step(abs(wu.x),0.5) * step(abs(wu.y),0.5);
      float tallK = smoothstep(0.45, 0.85, tn.a);
      float hh = mix(0.13, 0.62, tallK) * (0.6 + 0.9*aOff.w*aOff.w) * keep * uTall;
      float flatK = 0.0, bloodK = 0.0;
      for (int i = 0; i < 4; i++) { vec4 f = uFlat[i]; if (f.z > 0.01) { float fk = 1.0 - smoothstep(f.z*0.5, f.z, length(wp - f.xy)); flatK = max(flatK, fk); bloodK = max(bloodK, (1.0 - smoothstep(f.z*0.25, f.z*0.7, length(wp - f.xy))) * f.w); } }
      hh *= 1.0 - 0.86*flatK;
      float ang = aOff.w * 6.283; float ca = cos(ang), sa = sin(ang);
      vec3 lp = vec3(position.x*ca - position.z*sa, position.y, position.x*sa + position.z*ca);
      lp.xz *= (1.0 + aOff.z*0.8) * uWide;
      vec3 transformed = vec3(wp.x, gh, wp.y) + vec3(lp.x, lp.y*hh, lp.z) * step(0.001, keep);
      float ph = dot(wp, uWind)*0.16 - uT*1.7;
      float sway = (sin(ph) * 0.6 + sin(ph*2.3 + aOff.z*6.0)*0.25 + sin(uT*3.1 + aOff.w*20.0)*0.12) * uGust;
      float t2 = position.y*position.y;
      transformed.xz += uWind * (sway*0.16 + 0.07*uGust) * t2 * hh * 1.6;
      vec2 dl = wp - uLion.xz; float dd = length(dl);
      float push = (1.0 - smoothstep(0.3, 1.5, dd)) * t2;
      transformed.xz += normalize(dl + 0.0001) * push * 0.55; transformed.y -= push * 0.3 * hh;
      float tipv = 0.62 + 0.5*position.y;
      vec3 dry = vec3(dot(tn.rgb, vec3(0.4,0.45,0.15))) * vec3(1.18, 1.05, 0.72);
      vG = mix(tn.rgb, dry, aOff.z*aOff.z*(0.5 - 0.35*uGreen)) * tipv * (0.92 + 0.14*fract(aOff.w*7.0)) * mix(0.9, 1.06, tallK);
      vG = mix(vG, vec3(0.2, 0.01, 0.008) * (0.6 + 0.6*position.y), bloodK * (0.35 + 0.65*step(0.45, fract(aOff.w*13.0 + aOff.z*7.0))));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vG * 1.2;');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.receiveShadow = true;
  return { mesh, U };
}
