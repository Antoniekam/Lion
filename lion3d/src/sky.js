// ===== licht: zon, maan, dag en nacht, schaduw die de camera volgt =====
import * as THREE from 'three';
import { clamp, lerp, smooth } from './util.js';

const C = (r, g, b) => new THREE.Color(r, g, b);
const K = {
  sunHi: C(1.0, 0.95, 0.86), sunLo: C(1.0, 0.62, 0.36), moon: C(0.5, 0.62, 1.0),
  skyDay: C(0.74, 0.82, 0.98), skyDusk: C(0.85, 0.55, 0.45), skyNight: C(0.2, 0.3, 0.62),
  gndDay: C(0.62, 0.5, 0.32), gndNight: C(0.08, 0.09, 0.14),
  fogDay: C(0.74, 0.79, 0.80), fogDusk: C(0.86, 0.58, 0.40), fogNight: C(0.035, 0.05, 0.10),
};
export function makeSky(scene, shadowSize) {
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
  const hemi = new THREE.HemisphereLight(0xffffff, 0x886644, 1);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.FogExp2(0xcccccc, 0.0034);
  scene.background = new THREE.Color();
  const S = { sun, hemi, dir: new THREE.Vector3(), dayF: 1, duskF: 0, elev: 1, sunCol: new THREE.Color(), skyCol: new THREE.Color(), amb: 1, exposure: 1 };
  const tmp = new THREE.Color(), right = new THREE.Vector3(), up = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  S.update = (hour, focus, range) => {
    const a = ((hour - 6) / 12) * Math.PI, e = Math.sin(a);
    const day = smooth((e + 0.06) / 0.28), dusk = clamp(1 - Math.abs(e) / 0.32, 0, 1) * (e > -0.25 ? 1 : 0);
    S.dayF = day; S.duskF = dusk; S.elev = e;
    const isDay = e > -0.04;
    const b = isDay ? a : ((hour + (hour < 12 ? 24 : 0) - 18) / 12) * Math.PI;
    S.dir.set(Math.cos(b) * 0.9, Math.max(isDay ? 0.2 : 0.5, Math.sin(b)), 0.42).normalize();   // de maan staat nooit zo laag dat de vlakte zwart wordt
    if (isDay) { S.sunCol.copy(K.sunLo).lerp(K.sunHi, smooth(e / 0.45)); sun.intensity = 4.4 * smooth((e + 0.04) / 0.16); }
    else { S.sunCol.copy(K.moon); sun.intensity = 1.2 * smooth((-e - 0.04) / 0.09); }
    sun.color.copy(S.sunCol);
    S.skyCol.copy(K.skyNight).lerp(K.skyDay, day).lerp(K.skyDusk, dusk * 0.6);
    hemi.color.copy(S.skyCol); hemi.groundColor.copy(K.gndNight).lerp(K.gndDay, day);
    hemi.intensity = lerp(0.8, 0.78, day);
    tmp.copy(K.fogNight).lerp(K.fogDay, day).lerp(K.fogDusk, dusk * 0.75);
    scene.fog.color.copy(tmp); scene.background.copy(tmp);
    S.amb = lerp(0.16, 1, day);
    S.exposure = lerp(1.5, 1.0, day);
    // schaduwkader volgt de camera, verspringt per hele texel (geen flikkering)
    const sc = sun.shadow.camera;
    if (sc.right !== range) { sc.left = -range; sc.right = range; sc.top = range; sc.bottom = -range; sc.near = 10; sc.far = 700; sc.updateProjectionMatrix(); }
    right.crossVectors(UP, S.dir).normalize(); up.crossVectors(S.dir, right).normalize();
    const tex = (2 * range) / sun.shadow.mapSize.x;
    const fr = focus.dot(right), fu = focus.dot(up), fd = focus.dot(S.dir);
    sun.target.position.copy(right).multiplyScalar(Math.round(fr / tex) * tex).addScaledVector(up, Math.round(fu / tex) * tex).addScaledVector(S.dir, fd);
    sun.position.copy(sun.target.position).addScaledVector(S.dir, 320);
    sun.target.updateMatrixWorld();
  };
  return S;
}
