// ===== terrein en water =====
import * as THREE from 'three';
import { SE } from './season.js';
import { SIZE, HALF, N, H, MAPN } from './world.js';
import { makeNoise, rng, clamp } from './util.js';

function canvasTex(size, fn, srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), im = g.createImageData(size, size);
  fn(im.data, size, g);
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
function dataTex(arr, srgb) {
  const t = new THREE.DataTexture(arr, MAPN, MAPN, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
}

export function makeDetailTextures() {
  const S = 512, P = 8;
  const a = makeNoise(11), b = makeNoise(22), c = makeNoise(33), r = rng(5);
  const per = (n, x, y, f, o) => n.fbm(x / S * P * f, y / S * P * f, o, P * f);
  // grasbodem: lichte, warme ondergrond met strootjes; de kleur komt uit de tintkaart
  const grass = canvasTex(S, (d) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4;
      let v = 0.62 + 0.3 * per(a, x, y, 1, 4) + 0.22 * (per(b, x, y, 8, 2) - 0.5) + 0.2 * (per(c, x * 0.25, y * 3, 6, 2) - 0.5);
      v = clamp(v, 0, 1.2);
      d[k] = 215 * v; d[k + 1] = 208 * v; d[k + 2] = 196 * v; d[k + 3] = 255;
    }
  });
  const dirt = canvasTex(S, (d) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4;
      let v = 0.74 + 0.4 * (per(b, x, y, 1, 5) - 0.5) + 0.12 * (per(c, x, y, 10, 2) - 0.5);
      const crack = Math.abs(per(a, x, y, 3, 3) - 0.5) < 0.012 ? 0.7 : 1;
      const peb = per(c, x, y, 22, 1) > 0.8 ? 1.1 : 1;
      v *= crack * peb;
      d[k] = 168 * v; d[k + 1] = 128 * v; d[k + 2] = 92 * v; d[k + 3] = 255;
    }
  });
  const sand = canvasTex(S, (d) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4;
      const v = 0.82 + 0.25 * (per(c, x, y, 2, 4) - 0.5) + 0.18 * (r() - 0.5);
      d[k] = 212 * v; d[k + 1] = 186 * v; d[k + 2] = 140 * v; d[k + 3] = 255;
    }
  });
  const rock = canvasTex(S, (d) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4;
      let v = 0.6 + 0.7 * (per(a, x, y, 1, 5) - 0.5) + 0.35 * (per(b, x * 3, y * 0.4, 3, 3) - 0.5);
      const lichen = per(c, x, y, 4, 3) > 0.66 ? 1 : 0;
      d[k] = (172 + lichen * 12) * v; d[k + 1] = (146 + lichen * 18) * v; d[k + 2] = (120 - lichen * 14) * v; d[k + 3] = 255;
    }
  });
  // hoogteruis -> normaalkaart (reliëf in de bodem)
  const hgt = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) hgt[y * S + x] = per(a, x, y, 2, 5) + 0.35 * per(b, x, y, 14, 2);
  const normal = canvasTex(S, (d) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = (y * S + x) * 4, xp = (x + 1) % S, xm = (x + S - 1) % S, yp = (y + 1) % S, ym = (y + S - 1) % S;
      const dx = (hgt[y * S + xp] - hgt[y * S + xm]) * 9, dy = (hgt[yp * S + x] - hgt[ym * S + x]) * 9;
      const l = 1 / Math.hypot(dx, dy, 1);
      d[k] = (-dx * l * 0.5 + 0.5) * 255; d[k + 1] = (-dy * l * 0.5 + 0.5) * 255; d[k + 2] = (l * 0.5 + 0.5) * 255; d[k + 3] = 255;
    }
  }, false);
  const macro = canvasTex(256, (d) => {
    const m = makeNoise(77);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const k = (y * 256 + x) * 4, v = m.fbm(x / 256 * 6, y / 256 * 6, 5, 6) * 255;
      const w = m.fbm(x / 256 * 16 + 9, y / 256 * 16, 3, 16) * 255;
      d[k] = v; d[k + 1] = w; d[k + 2] = v; d[k + 3] = 255;
    }
  }, false);
  return { grass, dirt, sand, rock, normal, macro };
}

export function makeHeightTexture() {
  const a = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) a[i] = THREE.DataUtils.toHalfFloat(H[i]);
  const t = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

export function makeTerrain(maps, tex) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, N - 1, N - 1);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < N * N; i++) p.setY(i, H[i]);
  geo.computeVertexNormals();
  const splatT = dataTex(maps.splat, false), tintT = dataTex(maps.tint, true);
  tex.normal.repeat.set(SIZE / 7, SIZE / 7);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, normalMap: tex.normal, normalScale: new THREE.Vector2(0.45, 0.45) });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSplat: { value: splatT }, uTint: { value: tintT }, uG: { value: tex.grass }, uD: { value: tex.dirt }, uS: { value: tex.sand }, uR: { value: tex.rock }, uM: { value: tex.macro }, uGreen: SE.uGreen, uWet: SE.uWet });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D uSplat,uTint,uG,uD,uS,uR,uM; uniform float uGreen, uWet;`)
      .replace('#include <map_fragment>', `
      vec2 wu = vW.xz / ${SIZE.toFixed(1)} + 0.5;
      vec4 sp = texture2D(uSplat, wu); vec4 tn = texture2D(uTint, wu);
      vec3 mc = texture2D(uM, vW.xz * 0.0041).rgb; float n2 = texture2D(uM, vW.xz * 0.031).g;
      float gl = texture2D(uG, vW.xz * 0.21).r * texture2D(uG, vW.xz * 0.043).r;
      vec3 tg = mix(tn.rgb, vec3(dot(tn.rgb, vec3(0.3,0.5,0.2))) * vec3(0.60,1.0,0.36), uGreen*0.8);
      vec3 g = tg * clamp(gl * 5.2, 0.5, 1.35) * 0.86;
      vec3 d = texture2D(uD, vW.xz * 0.17).rgb * (0.8 + 0.4 * mc.r);
      vec3 s = texture2D(uS, vW.xz * 0.23).rgb;
      vec3 r = texture2D(uR, vW.xz * 0.11).rgb * (0.75 + 0.5 * n2);
      float wd = smoothstep(0.32, 0.62, sp.r + (n2 - 0.5) * 0.45);
      float ws = smoothstep(0.30, 0.65, sp.g + (n2 - 0.5) * 0.3);
      float wr = smoothstep(0.30, 0.60, sp.b + (mc.g - 0.5) * 0.5);
      vec3 col = mix(g, d, wd); col = mix(col, s, ws); col = mix(col, r, wr);
      col *= 0.86 + 0.28 * mc.r;
      col *= mix(1.0, 0.5, smoothstep(0.45, 0.0, vW.y));   // natte oever
      col *= 1.0 - 0.24*uWet;
      diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.96 - 0.3*uWet, 0.45, smoothstep(0.35, 0.0, vW.y));');
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, splatT, tintT };
}

export function makeWater(heightT, macro) {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uH: { value: heightT }, uN: { value: macro }, uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.7, 0.2) }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.5, 0.7, 0.9) }, uFogC: { value: new THREE.Color() }, uFogD: { value: 0.003 }, uAmb: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }`,
    fragmentShader: `
      varying vec3 vW; uniform sampler2D uH,uN; uniform float uT,uFogD,uAmb; uniform vec3 uSun,uSunC,uSky,uFogC;
      void main(){
        vec2 hu = vW.xz/${SIZE.toFixed(1)}*(${(N - 1).toFixed(1)}/${N.toFixed(1)})+0.5; float e = ${(0.7 / N).toFixed(6)};
        float h = (texture2D(uH, hu).r*2.0 + texture2D(uH, hu+vec2(e,0.0)).r + texture2D(uH, hu-vec2(e,0.0)).r + texture2D(uH, hu+vec2(0.0,e)).r + texture2D(uH, hu-vec2(0.0,e)).r) / 6.0;
        vec2 p = vW.xz;
        float depth = -h + (texture2D(uN, p*0.09).r - 0.5)*0.07 + sin(uT*0.8 + p.x*0.3 + p.y*0.2)*0.012; if(depth < 0.0) discard;
        vec2 n1 = texture2D(uN, p*0.031 + vec2(uT*0.012, uT*0.007)).rg - 0.5;
        vec2 n2 = texture2D(uN, p*0.083 - vec2(uT*0.017, -uT*0.011)).gr - 0.5;
        vec3 n = normalize(vec3((n1.x+n2.x)*0.55, 1.0, (n1.y+n2.y)*0.55));
        vec3 v = normalize(cameraPosition - vW);
        float fr = 0.04 + 0.96*pow(1.0 - max(dot(n,v),0.0), 4.0);
        vec3 shallow = vec3(0.26,0.30,0.18), deep = vec3(0.035,0.09,0.10);
        vec3 body = mix(shallow, deep, smoothstep(0.0,1.2,depth)) * uAmb;
        vec3 hv = normalize(v + uSun);
        float spec = pow(max(dot(n,hv),0.0), 220.0) * 2.5;
        vec3 col = mix(body, uSky, fr*0.6) + uSunC*spec;
        float edge = smoothstep(0.0, 0.10, depth);
        float foam = (1.0 - smoothstep(0.0, 0.07, depth + (n1.x+n2.y)*0.05)) * 0.22;
        col = mix(col, vec3(0.85,0.85,0.78)*uAmb, foam);
        float a = mix(0.0, mix(0.4, 0.94, smoothstep(0.0,0.8,depth)), edge) + foam*0.4;
        float fd = length(cameraPosition - vW); float f = 1.0 - exp(-uFogD*uFogD*fd*fd);
        col = mix(col, uFogC, f);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.y = 0; mesh.renderOrder = 2;
  return mesh;
}
