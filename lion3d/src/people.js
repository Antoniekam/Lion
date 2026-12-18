// ===== mensen uit een echt 3D-model (models/human.glb, Quaternius Universal Base Characters, CC0) =====
// Het model heeft een skelet maar geen opnames: lopen, staan en speerwerpen worden hier op de botten gezet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { rng, lerp } from './util.js';

export const HUM = { tpl: null, H: 1.8 };
const lin = (c) => new THREE.Color(Math.pow(c[0], 2.2), Math.pow(c[1], 2.2), Math.pow(c[2], 2.2));
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];

export async function loadHuman(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  const g = await new GLTFLoader().parseAsync(buf, '');
  const scene = g.scene; scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene); HUM.h0 = box.max.y - box.min.y; HUM.y0 = box.min.y;
  scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; if (o.material.map) o.material.map.colorSpace = THREE.SRGBColorSpace; o.material.side = THREE.FrontSide; } });
  HUM.tpl = scene;
}

// doek om het lijf (shuka): een strak geruit kleed van schouder tot knie, vast aan de romp
function plaid(c1, c2) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 64, 64); x.fillStyle = c2; x.globalAlpha = 0.75;
  for (const p of [6, 38]) { x.fillRect(p, 0, 5, 64); x.fillRect(0, p, 64, 5); } x.globalAlpha = 0.5; for (const p of [22, 54]) { x.fillRect(p, 0, 2, 64); x.fillRect(0, p, 64, 2); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const CLOTH = [['#a31712', '#1a1a3a'], ['#b3261a', '#0f0f12'], ['#27408f', '#a31712'], ['#8a1a3c', '#1b1b1b']];

export function makePerson(seed, opt = {}) {
  if (!HUM.tpl) return null;
  const r = rng(seed), root = new THREE.Group(), inner = skClone(HUM.tpl), s = (opt.h || 1.72 + r() * 0.12) / HUM.h0;
  inner.scale.setScalar(s); inner.position.y = -HUM.y0 * s; inner.rotation.y = Math.PI / 2;   // het model kijkt langs +Z, het spel langs +X
  root.add(inner);
  const B = {}; inner.traverse(o => { if (o.isBone && BONES.includes(o.name)) B[o.name] = o; });
  inner.updateMatrixWorld(true);
  // rust: oriëntatie van elk bot en van zijn ouder in modelruimte (om draaiingen om modelassen te kunnen zetten)
  const rest = {}, inv = new THREE.Quaternion(); inner.getWorldQuaternion(inv); inv.invert();
  for (const n in B) { const b = B[n], pq = new THREE.Quaternion(); b.parent.getWorldQuaternion(pq); pq.premultiply(inv); rest[n] = { q: b.quaternion.clone(), pq, pqi: pq.clone().invert() }; }
  // kleed
  const pair = CLOTH[Math.floor(r() * CLOTH.length)], cm = new THREE.MeshStandardMaterial({ map: plaid(pair[0], pair[1]), roughness: 0.95, side: THREE.DoubleSide });
  const mk = (geo, bone, x, y, z) => { const m = new THREE.Mesh(geo, cm); m.castShadow = true; inner.add(m); m.position.set(x, y, z); inner.updateMatrixWorld(true); B[bone].attach(m); return m; };
  const U = HUM.h0;   // maten in modelruimte t.o.v. de lichaamslengte
  const KS = globalThis.HK || [0.092, 0.13, 0.3, 0.42, 0.112, 0.1, 0.17, 0.665, 0.92];
  const skirt = new THREE.CylinderGeometry(KS[0] * U, KS[1] * U, KS[2] * U, 16, 1, true); skirt.scale(1, 1, 1.02); mk(skirt, 'pelvis', 0, HUM.y0 + KS[3] * U, 0.012 * U);
  const torso = new THREE.CylinderGeometry(KS[4] * U, KS[5] * U, KS[6] * U, 16, 1, true); torso.scale(1, 1, KS[8]); mk(torso, 'spine_02', 0, HUM.y0 + KS[7] * U, 0.004 * U);
  // speer in de rechterhand
  const wood = new THREE.MeshStandardMaterial({ color: lin([0.33, 0.23, 0.14]), roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.4, metalness: 0.6 });
  const spear = new THREE.Group(); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 2.1, 6), wood), tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.28, 6), iron); tip.position.y = 1.18; sh.castShadow = true; spear.add(sh, tip);
  root.add(spear);
  return { root, inner, B, rest, spear, person: true, ph: r() * 6, aim: 0, sw: 0, s };
}
// draai een bot om assen in modelruimte (x = opzij, y = omhoog, z = vooruit), bovenop zijn rusthouding
function rot(A, n, x, y, z) {
  const b = A.B[n], R = A.rest[n]; if (!b) return;
  _q.setFromEuler(_e.set(x, y, z, 'YXZ')); _q2.copy(R.pqi).multiply(_q).multiply(R.pq);
  b.quaternion.copy(_q2).multiply(R.q);
}
export function animPerson(m, dt) {
  const A = m.A, P = globalThis.HP || POSE, sp = m.speed || 0, sw = Math.min(1, sp / 1.6), run = Math.min(1, Math.max(0, (sp - 2.2) / 3));
  A.ph += dt * (2.2 + sp * 1.35); A.sw = lerp(A.sw, sw, Math.min(1, dt * 6));
  A.aim = lerp(A.aim, m.wind > 0 ? 1 : 0, Math.min(1, dt * 8));
  const s = Math.sin(A.ph), c = Math.cos(A.ph), amp = (0.42 + 0.3 * run) * A.sw, br = Math.sin(A.ph * 0.31) * 0.02;
  rot(A, 'pelvis', 0.04 * run * A.sw, s * 0.07 * A.sw, c * 0.03 * A.sw);
  rot(A, 'spine_02', 0.05 * run + br, -s * 0.1 * A.sw, 0); rot(A, 'Head', -0.04, s * 0.05 * A.sw, 0);
  rot(A, 'thigh_l', -s * amp, 0, 0); rot(A, 'thigh_r', s * amp, 0, 0);
  rot(A, 'calf_l', Math.max(0, c) * amp * 1.5 + 0.05, 0, 0); rot(A, 'calf_r', Math.max(0, -c) * amp * 1.5 + 0.05, 0, 0);
  // armen: omlaag langs het lijf (het model staat met de armen gespreid), links zwaait mee
  rot(A, 'upperarm_l', s * amp * 0.8, 0, P[0]); rot(A, 'lowerarm_l', -0.25 - Math.max(0, s) * amp * 0.5, 0, 0);
  // rechts draagt de speer; bij het werpen gaat de arm omhoog en naar achteren
  const a = A.aim; rot(A, 'upperarm_r', lerp(-s * amp * 0.25, P[2], a), 0, lerp(-P[0], P[3], a)); rot(A, 'lowerarm_r', lerp(-0.2, P[4], a), 0, 0);
  // speer: in rust rechtop in de rechterhand met de punt omhoog, bij het werpen plat boven de schouder
  const h = A.B.hand_r; A.spear.visible = m.cd === undefined || m.cd < 1.4;
  if (h && A.spear.visible) { A.root.updateMatrixWorld(true); h.getWorldPosition(_v); A.root.worldToLocal(_v); A.spear.position.set(_v.x + 0.04, lerp(1.06, _v.y + 0.03, a), _v.z); A.spear.rotation.set(0, 0, lerp(0.05, -1.45, a)); }
}
const POSE = [-1.38, 0, 0, -0.95, -0.6];
