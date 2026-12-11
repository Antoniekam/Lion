// ===== bomen (acacia's), struiken en rotsen =====
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { trees, bushes, rocks, heightAt } from './world.js';
import { rng, makeNoise, lerp, clamp } from './util.js';

function leafTexture(seed, col) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = rng(seed);
  // takjes met rijen kleine blaadjes
  for (let s = 0; s < 70; s++) {
    const a = r() * 6.283, d = Math.pow(r(), 0.6) * 96, x0 = 128 + Math.cos(a) * d, y0 = 128 + Math.sin(a) * d, dir = r() * 6.283, len = 18 + r() * 26;
    const l = 0.5 + r() * 0.65; g.fillStyle = `rgb(${col[0] * l | 0},${col[1] * l | 0},${col[2] * l | 0})`;
    for (let t = 0; t < len; t += 2.2) for (const sd of [-1, 1]) {
      const x = x0 + Math.cos(dir) * t + Math.cos(dir + 1.57) * sd * (2.5 + r() * 2), y = y0 + Math.sin(dir) * t + Math.sin(dir + 1.57) * sd * (2.5 + r() * 2);
      g.save(); g.translate(x, y); g.rotate(dir + sd * 1.1); g.beginPath(); g.ellipse(0, 0, 3.4, 1.5, 0, 0, 6.283); g.fill(); g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function barkTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d'), n = makeNoise(3), im = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
    const v = 0.55 + 0.6 * (n.fbm(x / 64 * 8, y / 256 * 3, 4, 8) - 0.5) + (Math.abs(n.fbm(x / 64 * 16, y / 40, 2, 16) - 0.5) < 0.04 ? -0.25 : 0);
    const k = (y * 64 + x) * 4; im.data[k] = 128 * v; im.data[k + 1] = 108 * v; im.data[k + 2] = 88 * v; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function tube(pts, r0, r1, seg = 6) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const g = new THREE.TubeGeometry(curve, Math.max(3, pts.length * 3), 1, seg, false);
  // taps toelopend
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = uv.getX(i), rr = lerp(r0, r1, t);
    p.setXYZ(i, p.getX(i) + n.getX(i) * (rr - 1), p.getY(i) + n.getY(i) * (rr - 1), p.getZ(i) + n.getZ(i) * (rr - 1));
  }
  return g;
}
function card(x, y, z, s, rx, rz, ry, tintv, cx, cy, cz) {
  const g = new THREE.PlaneGeometry(s, s); g.rotateX(-Math.PI / 2 + rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z);
  // normalen wijzen vanuit het midden van de kruin naar buiten (zachte, rustige belichting)
  const n = g.attributes.normal, p = g.attributes.position, col = [];
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Vector3(p.getX(i) - cx, (p.getY(i) - cy) * 2.2 + 1.2, p.getZ(i) - cz).normalize();
    n.setXYZ(i, v.x, v.y, v.z); col.push(tintv[0], tintv[1], tintv[2]);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
function acacia(seed) {
  const r = rng(seed), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const H = 5.2 + r() * 2.6, R = 4.2 + r() * 2.4, fork = 1.9 + r() * 1.2, lean = (r() - 0.5) * 0.9;
  const wood = [], leaves = [];
  wood.push(tube([V(0, -0.3, 0), V(lean * 0.25, fork * 0.5, 0.05), V(lean * 0.6, fork, 0)], 0.36, 0.24, 7));
  const nb = 4 + (r() * 3 | 0);
  for (let b = 0; b < nb; b++) {
    const a = (b / nb) * 6.283 + r() * 0.7, rr = R * (0.55 + r() * 0.4), ex = lean + Math.cos(a) * rr, ez = Math.sin(a) * rr, ey = H - 0.5 - r() * 0.5;
    wood.push(tube([V(lean * 0.6, fork - 0.1, 0), V(lean + Math.cos(a) * rr * 0.4, lerp(fork, ey, 0.55), Math.sin(a) * rr * 0.4), V(ex, ey, ez)], 0.2, 0.05, 5));
    for (let s = 0; s < 2; s++) {
      const a2 = a + (s ? 0.75 : -0.75) + (r() - 0.5) * 0.4, r2 = rr * (0.75 + r() * 0.4), mx = lean + Math.cos(a) * rr * 0.5, mz = Math.sin(a) * rr * 0.5, my = lerp(fork, ey, 0.66);
      wood.push(tube([V(mx, my, mz), V(lean + Math.cos(a2) * r2 * 0.8, ey - 0.25, Math.sin(a2) * r2 * 0.8), V(lean + Math.cos(a2) * r2, ey + 0.1, Math.sin(a2) * r2)], 0.09, 0.03, 4));
    }
  }
  const nc = 190 + (r() * 60 | 0);
  for (let i = 0; i < nc; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * (R + 0.9), x = lean + Math.cos(a) * d, z = Math.sin(a) * d;
    const dome = (1 - (d / (R + 0.9)) ** 2) * 0.9, y = H - 0.35 + dome * r() + (r() - 0.5) * 0.5;
    const l = 0.55 + r() * 0.16 + clamp((y - H + 0.6) * 0.5, 0, 0.45);
    leaves.push(card(x, y, z, 1.5 + r() * 1.3, (r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r() * 6.283, [l, l, l * 0.92], lean, H, 0));
  }
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) };
}
function bush(seed) {
  const r = rng(seed), leaves = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, e = r() * 1.3, d = 0.75 * Math.pow(r(), 0.5);
    const x = Math.cos(a) * Math.sin(e) * d * 1.3, z = Math.sin(a) * Math.sin(e) * d * 1.3, y = 0.25 + Math.cos(e) * d * 0.95;
    const l = 0.6 + r() * 0.55;
    leaves.push(card(x, y, z, 0.8 + r() * 0.6, (r() - 0.5) * 2.4, (r() - 0.5) * 2.4, r() * 6.283, [l, l, l], 0, 0.3, 0));
  }
  return mergeGeometries(leaves);
}
function rockGeo(seed, det) {
  const n = makeNoise(seed), g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 0.72 + 0.5 * n.fbm(x * 1.1 + 5, y * 1.1 + z * 1.3, 3) + 0.12 * n.fbm(x * 4, z * 4 + y * 3, 2);
    const yy = y * k; p.setXYZ(i, x * k, yy < -0.25 ? -0.25 + (yy + 0.25) * 0.2 : yy, z * k);
  }
  g.computeVertexNormals();
  return g;
}
function fill(mesh, list, fn) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  list.forEach((o, i) => { fn(o, p, e, s); q.setFromEuler(e); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function makeFlora(rockTex) {
  const group = new THREE.Group();
  const leafT = leafTexture(1, [104, 120, 58]), leafT2 = leafTexture(2, [120, 128, 60]), bark = barkTexture();
  bark.repeat.set(2, 3);
  const barkM = new THREE.MeshStandardMaterial({ map: bark, roughness: 1 });
  const leafM = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
  const bushM = new THREE.MeshStandardMaterial({ map: leafT2, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
  // per stuk land een eigen groep, zodat alleen wat in beeld is getekend wordt
  const chunked = (geo, mat, list, put) => {
    const by = new Map();
    for (const o of list) { const k = Math.floor((o.x + 700) / 280) * 8 + Math.floor((o.z + 700) / 280); (by.get(k) || by.set(k, []).get(k)).push(o); }
    for (const l of by.values()) group.add(fill(new THREE.InstancedMesh(geo, mat, l.length), l, put));
  };
  const wind = { value: 0 }, lionU = { value: new THREE.Vector3() };
  for (const m of [leafM, bushM]) m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = wind; sh.uniforms.uLion = lionU;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLion; varying vec3 vWp;')
      .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
        { vec3 ab = uLion - cameraPosition; float tt = clamp(dot(vWp - cameraPosition, ab) / dot(ab, ab), 0.0, 0.97);
          float dl = length(vWp - (cameraPosition + ab*tt));
          float cut = 1.0 - smoothstep(2.2, 4.6, dl);
          float dith = fract(dot(floor(gl_FragCoord.xy), vec2(0.7548, 0.5698)));
          if (cut > dith + 0.04) discard; }`);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec3 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wq = instanceMatrix * vec4(position,1.0); vWp = (modelMatrix * wq).xyz;
        transformed.x += sin(uT*1.3 + wq.x*0.35 + wq.z*0.21) * 0.05 * (0.4+uv.y);
        transformed.y += sin(uT*1.9 + wq.x*0.5 + wq.z*0.4) * 0.035 * (0.4+uv.x);`);
  };
  for (let v = 0; v < 5; v++) {
    const list = trees.filter(t => t.v === v); if (!list.length) continue;
    const g = acacia(100 + v * 7);
    const put = (o, p, e, s) => { p.set(o.x, heightAt(o.x, o.z), o.z); e.set(0, o.rot, 0); s.setScalar(o.s); };
    chunked(g.wood, barkM, list, put); chunked(g.leaves, leafM, list, put);
  }
  for (let v = 0; v < 3; v++) {
    const list = bushes.filter(t => t.v === v); if (!list.length) continue;
    chunked(bush(300 + v), bushM, list, (o, p, e, s) => { p.set(o.x, heightAt(o.x, o.z) - 0.05, o.z); e.set(0, o.rot, 0); s.set(o.s * 1.2, o.s, o.s * 1.2); });
  }
  const rt = rockTex.clone(); rt.repeat.set(2, 2); rt.needsUpdate = true;
  const rockM = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.92, color: 0xd8cfc4 });
  for (let v = 0; v < 4; v++) {
    const putR = (o, p, e, s) => { p.set(o.x, heightAt(o.x, o.z) + o.s * 0.1, o.z); e.set(0, o.rot, 0); s.set(o.s, o.s * o.sy, o.s); };
    const big = rocks.filter(t => t.v === v && t.s >= 0.9), small = rocks.filter(t => t.v === v && t.s < 0.9);
    if (big.length) chunked(rockGeo(500 + v, 2), rockM, big, putR);
    if (small.length) chunked(rockGeo(500 + v, 1), rockM, small, putR);
  }
  return { group, wind, lionU };
}
