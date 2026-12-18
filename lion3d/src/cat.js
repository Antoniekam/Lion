// ===== leeuw en leeuwin uit een echt 3D-model met skelet (models/lion.glb) =====
// Model: "Lion Animated" van Zee (sketchfab.com/zamanozitech), CC BY 4.0. Kleur, manen en het mengen van houdingen doen we zelf.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, makeNoise, clamp, lerp, smooth } from './util.js';

export const CAT = { ready: false, tpl: {}, NB: 0, F: 0, Q: null, Pp: null };
const FPS = 24, lin = (v) => Math.pow(v, 2.2);
// stukken van de opname (in beelden van 1/24 s)
const EYE = [0.132, 0.808];   // plek van het oog: afstand achter de neuspunt en hoogte, als deel van de modelhoogte
const REST = [-0.3, 1.6, 0.2, 0.8, -1.7, 0, 1.2, 40];   // draaiingen van voor- en achterpoten en de zakking van de romp bij liggen
const SEG = { stand: 0, walk: [2, 32], run: [33, 44], leap: [46, 59], crouch: 62, eat: [80, 118] };
const nz = makeNoise(99);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

function matFur(fs = 0) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    if (fs) {
      sh.uniforms.uFs = { value: fs };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFur;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vFur; uniform float uFs;
        float fh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float fn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(fh(i), fh(i+vec3(1,0,0)), f.x), mix(fh(i+vec3(0,1,0)), fh(i+vec3(1,1,0)), f.x), f.y), mix(mix(fh(i+vec3(0,0,1)), fh(i+vec3(1,0,1)), f.x), mix(fh(i+vec3(0,1,1)), fh(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 q = vFur * uFs; float fine = fn(q * vec3(26.0, 70.0, 70.0)) * 0.6 + fn(q * vec3(60.0, 150.0, 150.0)) * 0.4; float broad = fn(q * 7.0);
          diffuseColor.rgb *= (0.84 + 0.26 * fine) * (0.9 + 0.2 * broad); }`);
    }
    sh.fragmentShader = sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.2);\noutgoingLight += outgoingLight * rimF * 0.22;\n#include <opaque_fragment>'); };
  return m;
}

export async function loadCat(url, lowPoly) {
  const buf = await (await fetch(url)).arrayBuffer();
  const g = await new GLTFLoader().parseAsync(buf, '');
  const clip = g.animations[0], scene = g.scene;
  const meshes = []; scene.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const mesh = meshes.find(m => /_LP_/.test(m.name) === !!lowPoly && !/_SLP_/.test(m.name)) || meshes[0];
  for (const m of meshes) if (m !== mesh) m.parent.remove(m);
  mesh.name = 'catmesh'; mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
  const bones = mesh.skeleton.bones, NB = bones.length, F = Math.round(clip.duration * FPS) + 1;
  // houdingen per beeld
  const Q = new Float32Array(F * NB * 4), Pp = new Float32Array(F * NB * 3);
  const idx = new Map(bones.map((b, i) => [b.name, i]));
  for (let f = 0; f < F; f++) for (let i = 0; i < NB; i++) { const b = bones[i]; Q.set([b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], (f * NB + i) * 4); Pp.set([b.position.x, b.position.y, b.position.z], (f * NB + i) * 3); }
  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf('.'), i = idx.get(tr.name.slice(0, dot)), prop = tr.name.slice(dot + 1); if (i === undefined) continue;
    const it = tr.createInterpolant();
    for (let f = 0; f < F; f++) { const v = it.evaluate(Math.min(clip.duration, f / FPS)); if (prop === 'quaternion') Q.set([v[0], v[1], v[2], v[3]], (f * NB + i) * 4); else if (prop === 'position') Pp.set([v[0], v[1], v[2]], (f * NB + i) * 3); }
  }
  { const j = bones.findIndex(b => b.name.startsWith('Lion_Head_Jaw')); for (const f of [0, 1]) for (let c = 0; c < 4; c++) Q[(f * NB + j) * 4 + c] = Q[(10 * NB + j) * 4 + c]; }
  Object.assign(CAT, { NB, F, Q, Pp, names: bones.map(b => b.name) });
  const bi = (n) => bones.findIndex(b => b.name.startsWith(n));
  CAT.legs = ['l', 'r'].map(sd => ({ f: ['FrontLeg_Hip', 'FrontLeg_Knee', 'FrontLeg_Ankle'].map(n => bi('Lion_' + sd + '_' + n)), h: ['HindLeg_Hip', 'HindLeg_Knee1', 'HindLeg_Knee2', 'HindLeg_Ankle'].map(n => bi('Lion_' + sd + '_' + n)), cl: bi('Lion_' + sd + '_Clavicle') }));
  CAT.root = bi('Lion_ROOTSHJnt'); CAT.neck = [bi('Lion_Neck_01'), bi('Lion_Neck_02'), bi('Lion_Neck_Top')]; CAT.spine = [bi('Lion_Spine_03'), bi('Lion_Spine_04'), bi('Lion_Spine_Top')];
  // staande houding zetten en opmeten
  const setFrame = (f) => { for (let i = 0; i < NB; i++) { bones[i].quaternion.fromArray(Q, (f * NB + i) * 4); bones[i].position.fromArray(Pp, (f * NB + i) * 3); } };
  setFrame(SEG.stand);
  const inner = new THREE.Group(); inner.name = 'inner'; inner.add(scene); inner.updateMatrixWorld(true);
  const wp = (i) => new THREE.Vector3().setFromMatrixPosition(bones[i].matrixWorld);
  const head = wp(bi('Lion_Head_Top')), rootP = wp(CAT.root);
  inner.rotation.y = Math.atan2(head.z - rootP.z, head.x - rootP.x); inner.updateMatrixWorld(true);
  // punten in modelruimte (x = vooruit, y = omhoog)
  const pos = mesh.geometry.attributes.position, n = pos.count, wpos = new Float32Array(n * 3), bb = new THREE.Box3();
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, _v); _v.applyMatrix4(mesh.matrixWorld); wpos.set([_v.x, _v.y, _v.z], i * 3); bb.expandByPoint(_v); }
  const H = bb.max.y - bb.min.y;
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(wpos, 3)); tg.setIndex(mesh.geometry.index); tg.computeVertexNormals(); const wn = tg.attributes.normal;
  const jaw = wp(bi('Lion_Head_Jaw')), headTop = wp(bi('Lion_Head_Top')), neckTop = wp(CAT.neck[2]), tailTip = wp(bi('Lion_Tail_01_05')), tail4 = wp(bi('Lion_Tail_01_04'));
  const noseX = (() => { let m = -1e9; for (let i = 0; i < n; i++) m = Math.max(m, wpos[i * 3]); return m; })();
  const feetY0 = bb.min.y;
  const feetY = bb.min.y;
  // ogen: zoek het oppervlak van de kop met een straal van opzij
  const probe = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(); tg.computeBoundingSphere(); tg.computeBoundingBox();
  const eyes = []; for (const sz of [1, -1]) { rc.set(new THREE.Vector3(noseX - H * EYE[0], feetY + H * EYE[1], sz * H), new THREE.Vector3(0, 0, -sz)); const hit = rc.intersectObject(probe)[0]; if (hit) eyes.push(hit.point.clone().add(new THREE.Vector3(0, 0, -sz * H * 0.004))); }
  const eyeP = eyes[0] || null;
  let noseP = new THREE.Vector3(noseX, feetY0 + 0.75 * H, 0); for (let i = 0; i < n; i++) if (wpos[i * 3] > noseX - 1e-5) noseP.set(wpos[i * 3], wpos[i * 3 + 1], 0);
  const ell = (px, py, pz, sx, sy, sz, col, rz = 0, ry = 0, seg = 10) => { const g = new THREE.SphereGeometry(1, seg, 8); g.scale(sx * H, sy * H, sz * H); g.rotateZ(rz); g.rotateY(ry); g.translate(px, py, pz); const k = g.attributes.position.count, cl = new Float32Array(k * 3); for (let i = 0; i < k; i++) { cl[i * 3] = lin(col[0]); cl[i * 3 + 1] = lin(col[1]); cl[i * 3 + 2] = lin(col[2]); } g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.deleteAttribute('uv'); return g.toNonIndexed(); };
  const addEyes = (t, bones2, base) => {
    const hb = bones2[bi('Lion_Neck_Top')], parts = [], brow = [base[0] * 0.8, base[1] * 0.78, base[2] * 0.74];
    for (const e of eyes) {
      const sz = Math.sign(e.z);
      parts.push(ell(e.x - 0.002 * H, e.y, e.z - sz * 0.003 * H, 0.021, 0.0125, 0.01, [0.07, 0.045, 0.03], -0.22));                 // amandelvormige rand
      parts.push(ell(e.x + 0.001 * H, e.y - 0.0005 * H, e.z + sz * 0.0015 * H, 0.0115, 0.0105, 0.0075, [0.86, 0.6, 0.16]));         // amberkleurige iris
      parts.push(ell(e.x + 0.003 * H, e.y, e.z + sz * 0.0062 * H, 0.0055, 0.0062, 0.004, [0.02, 0.015, 0.01], 0, 0, 8));           // pupil
      parts.push(ell(e.x + 0.006 * H, e.y + 0.0185 * H, e.z - sz * 0.006 * H, 0.04, 0.0125, 0.022, brow, -0.42, sz * 0.25));          // zware wenkbrauw, schuin naar de neus
      parts.push(ell(e.x + 0.034 * H, e.y - 0.02 * H, e.z - sz * 0.012 * H, 0.026, 0.0055, 0.006, [0.2, 0.13, 0.09], -0.6, sz * 0.2)); // traanstreep
    }
    parts.push(ell(noseP.x - 0.012 * H, noseP.y + 0.006 * H, 0, 0.02, 0.019, 0.034, [0.13, 0.08, 0.07]));                            // brede neus
    const m = new THREE.Mesh(mergeGeometries(parts), matFur()); m.geometry.computeVertexNormals(); m.name = 'face'; hb.attach(m);
    // bloed rond de bek en op de kin (zichtbaar na de keelbeet en het eten)
    const red = [0.36, 0.02, 0.015], bl = [ell(noseP.x - 0.03 * H, noseP.y - 0.018 * H, 0, 0.044, 0.03, 0.05, red), ell(noseP.x - 0.045 * H, noseP.y - 0.052 * H, 0, 0.04, 0.022, 0.04, red)];
    const bm = new THREE.Mesh(mergeGeometries(bl), new THREE.MeshStandardMaterial({ color: 0x5a0705, roughness: 0.35, transparent: true, opacity: 0, depthWrite: false })); bm.geometry.computeVertexNormals(); bm.name = 'blood'; bm.visible = false; hb.attach(bm);
  };
  const colors = (base, belly, dark) => {
    const c = new Float32Array(n * 3), tl = tailTip.distanceTo(tail4);
    for (let i = 0; i < n; i++) {
      const x = wpos[i * 3], y = wpos[i * 3 + 1], z = wpos[i * 3 + 2], ny = wn.getY(i), hy = (y - bb.min.y) / H;
      let r = base[0], g2 = base[1], b = base[2]; const mixTo = (t, k) => { r = lerp(r, t[0], k); g2 = lerp(g2, t[1], k); b = lerp(b, t[2], k); };
      const tone = 0.9 + 0.2 * nz.fbm(x / H * 9, y / H * 9 + z / H * 7, 3); r *= tone; g2 *= tone; b *= tone;
      if (ny > 0.3) { const k = 1 - 0.2 * smooth((ny - 0.3) / 0.6) * (x < neckTop.x ? 1 : 0.4); r *= k; g2 *= k; b *= k; }           // rug iets donkerder
      mixTo(belly, 0.75 * smooth((-ny - 0.25) / 0.6) * smooth((hy - 0.12) / 0.2));                         // buik en borst licht
      mixTo(belly, 0.3 * smooth((0.42 - hy) / 0.3));                                                       // poten lichter naar beneden
      _v.set(x, y, z); const dj = _v.distanceTo(jaw) / H, dn = (noseX - x) / H;
      if (x > neckTop.x) { mixTo(belly, 0.7 * smooth((0.16 - dj) / 0.1)); if (dn < 0.03 && y > feetY0 + 0.6 * H) mixTo([0.2, 0.12, 0.1], smooth((0.03 - dn) / 0.015)); }   // snuit, neus
      if (x > neckTop.x && eyeP) {
        const ex = eyeP.x, ey = eyeP.y, az = Math.abs(z);
        if (x > ex && y > ey - 0.02 * H && az < 0.035 * H) mixTo([0.5, 0.36, 0.22], 0.55 * smooth((0.035 * H - az) / (0.02 * H)) * smooth((x - ex) / (0.03 * H)));          // donkere neusrug
        if (y > ey + 0.05 * H && x < ex - 0.03 * H && az > 0.05 * H && wn.getX(i) < 0.1) mixTo(dark, 0.7 * smooth((-wn.getX(i) + 0.1) / 0.5));                               // achterkant oren donker
        const de = Math.hypot(x - ex, y - ey, az - Math.abs(eyeP.z)) / H; if (de < 0.045) mixTo([0.16, 0.1, 0.07], 0.75 * smooth((0.045 - de) / 0.022));                         // donkere oogrand
        if (dn < 0.11 && y < ey - 0.035 * H && az > 0.012 * H) mixTo([0.97, 0.94, 0.86], 0.6 * smooth((0.11 - dn) / 0.05));                                                    // lichte snorkussens en kin
      }
      const dt = _v.distanceTo(tailTip); if (dt < tl * 1.1 && x < rootP.x) mixTo(dark, smooth((tl * 1.1 - dt) / (tl * 0.5)));   // staartpluim
      c[i * 3] = lin(r); c[i * 3 + 1] = lin(g2); c[i * 3 + 2] = lin(b);
    }
    return c;
  };
  const build = (kind, S, base, belly, dark, sc, mane) => {
    // per soort een eigen exemplaar met eigen kleur en maat
    const t = skClone(inner); let m; t.traverse(o => { if (o.isSkinnedMesh) m = o; });
    m.geometry = m.geometry.clone(); m.geometry.setAttribute('color', new THREE.BufferAttribute(colors(base, belly, dark), 3)); m.material = matFur(1 / H);
    t.updateMatrixWorld(true); addEyes(t, m.skeleton.bones, base); if (mane) addMane(t, m.skeleton.bones, bi, H);
    const s = S.sh * 1.0 / H * 1.22; t.scale.set(s * sc[0], s * sc[1], s * sc[2]);
    t.position.set(-rootP.x * 0 , -feetY * s * sc[1], 0);
    // midden van het lijf boven de oorsprong
    const cx = (wp(bi('Lion_Spine_02')).x) ; t.position.x = -(Math.cos(0) * cx) * s * sc[0];
    t.userData.bones = m.skeleton.bones; t.userData.H = H * s * sc[1]; t.userData.rootRest = rootP.y;
    CAT.tpl[kind] = t;
  };
  CAT.build = build; CAT.ready = true;
}

// manen: een volle, zachte kraag van overlappende lokken die langs het lijf naar achteren en omlaag liggen,
// vastgemaakt aan de botten zodat ze meebewegen. Geen stekels: elke lok is een platte, ronde vorm.
function addMane(t, bones, bi, H) {
  t.updateMatrixWorld(true);   // t heeft hier alleen zijn draaiing: wereld = modelruimte (x vooruit, y omhoog)
  const P = (name) => new THREE.Vector3().setFromMatrixPosition(bones[bi(name)].matrixWorld);
  const head = P('Lion_Head_Top'), nT = P('Lion_Neck_Top'), sT = P('Lion_Spine_Top'), s4 = P('Lion_Spine_04');
  const r = rng(515), m0 = [0.80, 0.62, 0.36], m1 = [0.55, 0.36, 0.19], m2 = [0.2, 0.125, 0.075];
  const groups = { 'Lion_Neck_Top': [], 'Lion_Neck_02': [], 'Lion_Neck_01': [], 'Lion_Spine_Top': [] };
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), nrm = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), mtx = new THREE.Matrix4(), bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3();
  const mixc = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const A = nT.clone().lerp(head, 0.35), B = sT.clone().lerp(s4, 0.25), axis = B.clone().sub(A), L = axis.length(); axis.normalize();
  const side = new THREE.Vector3(0, 0, 1), upP = new THREE.Vector3().crossVectors(side, axis).normalize();
  const keyOf = (u) => (u < 0.3 ? 'Lion_Neck_Top' : u < 0.55 ? 'Lion_Neck_02' : u < 0.8 ? 'Lion_Neck_01' : 'Lion_Spine_Top');
  const radAt = (u) => H * lerp(0.15, 0.275, smooth(u * 1.6)) * (u > 0.8 ? lerp(1, 0.72, (u - 0.8) / 0.2) : 1);
  const colAt = (u, under) => (u < 0.3 ? mixc(m0, m1, u / 0.3) : mixc(m1, m2, smooth((u - 0.3) / 0.5 + under * 0.3)));
  // een vorm toevoegen: ellipsoïde met lengte langs d, plat tegen de kraag (normaal n), kleur loopt van wortel naar punt
  const lock = (p, d, n, len, wid, thk, col, key, seg = 9) => {
    const g = new THREE.SphereGeometry(1, seg, 6); g.scale(len * 0.5, thk * 0.5, wid * 0.5); g.translate(len * 0.32, 0, 0);
    bx.copy(d).normalize(); bz.crossVectors(bx, n).normalize(); by.crossVectors(bz, bx).normalize(); mtx.makeBasis(bx, by, bz); g.applyMatrix4(mtx); g.translate(p.x, p.y, p.z);
    const pa = g.attributes.position, na = g.attributes.normal, k = pa.count, cl = new Float32Array(k * 3), sh = 0.96 + r() * 0.08;
    for (let i = 0; i < k; i++) {
      const tt = clamp(((pa.getX(i) - p.x) * bx.x + (pa.getY(i) - p.y) * bx.y + (pa.getZ(i) - p.z) * bx.z) / len + 0.2, 0, 1), f = sh * (0.9 + 0.14 * tt);
      let cc = col; if (!cc) { const vx = pa.getX(i) - A.x, vy = pa.getY(i) - A.y, vz = pa.getZ(i) - A.z, uu = clamp((vx * axis.x + vy * axis.y + vz * axis.z) / L, 0, 1), dn = -(vx * upP.x + vy * upP.y + vz * upP.z) / H; cc = colAt(uu * 0.95, smooth(dn / 0.3)); }
      cl[i * 3] = lin(cc[0] * f); cl[i * 3 + 1] = lin(cc[1] * f); cl[i * 3 + 2] = lin(cc[2] * f);
      // zachte belichting: normaal grotendeels die van de kraag, niet van de losse lok
      nrm.set(na.getX(i), na.getY(i), na.getZ(i)).multiplyScalar(0.35).addScaledVector(n, 0.65).normalize(); na.setXYZ(i, nrm.x, nrm.y, nrm.z);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.deleteAttribute('uv'); groups[key].push(g.toNonIndexed());
  };
  // ondervacht: dichte basis onder de lokken
  for (const [u, key] of [[0.14, 'Lion_Neck_Top'], [0.36, 'Lion_Neck_02'], [0.58, 'Lion_Neck_01'], [0.8, 'Lion_Spine_Top']]) {
    const rad = radAt(u) * 0.9, ctr = A.clone().addScaledVector(axis, u * L).addScaledVector(up, -H * 0.05 * u);
    const g = new THREE.SphereGeometry(1, 14, 10); g.scale(L * 0.34, rad * 1.02, rad * 0.86);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, axis)); g.translate(ctr.x, ctr.y, ctr.z);
    const col = colAt(u, 0.3), k = g.attributes.position.count, cl = new Float32Array(k * 3); for (let i = 0; i < k; i++) { cl[i * 3] = lin(col[0] * 0.8); cl[i * 3 + 1] = lin(col[1] * 0.8); cl[i * 3 + 2] = lin(col[2] * 0.8); }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.deleteAttribute('uv'); groups[key].push(g.toNonIndexed());
  }
  // borstmanen: donkere bef onder de hals
  for (const [u, dy, key] of [[0.3, 0.2, 'Lion_Neck_02'], [0.55, 0.3, 'Lion_Neck_01'], [0.78, 0.33, 'Lion_Spine_Top']]) {
    const ctr = A.clone().addScaledVector(axis, u * L * 0.8).addScaledVector(up, -H * dy), g = new THREE.SphereGeometry(1, 12, 9); g.scale(H * 0.15, H * 0.17, H * 0.15); g.translate(ctr.x, ctr.y, ctr.z);
    const col = mixc(m1, m2, 0.75), k = g.attributes.position.count, cl = new Float32Array(k * 3); for (let i = 0; i < k; i++) { cl[i * 3] = lin(col[0] * 0.8); cl[i * 3 + 1] = lin(col[1] * 0.8); cl[i * 3 + 2] = lin(col[2] * 0.8); }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.deleteAttribute('uv'); groups[key].push(g.toNonIndexed());
    for (let row = 0; row < 3; row++) for (let q = 0; q < 11; q++) {
      const an = -2.3 + (q + (row % 2) * 0.5 + (r() - 0.5) * 0.4) / 10.5 * 4.6, n = new THREE.Vector3(Math.cos(an), 0.15 - row * 0.2, Math.sin(an)).normalize();
      const p = ctr.clone().addScaledVector(n, H * 0.15).addScaledVector(up, H * (0.09 - row * 0.085));
      dir.set(0, -1, 0).addScaledVector(n, 0.2).addScaledVector(side, (r() - 0.5) * 0.2);
      lock(p, dir, n, H * (0.17 + r() * 0.06), H * (0.1 + r() * 0.03), H * 0.05, mixc(m1, m2, 0.72 + r() * 0.1), key);
    }
  }
  // lokken in ringen, van achter naar voren zodat ze als dakpannen over elkaar vallen
  const rings = 13;
  for (let ri = 0; ri < rings; ri++) {
    const u = 0.04 + (ri / (rings - 1)) * 0.92, cnt = Math.round(lerp(22, 34, smooth(u * 1.5)));
    for (let k = 0; k < cnt; k++) {
      const th = ((k + (ri % 2) * 0.5 + (r() - 0.5) * 0.5) / cnt) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);   // c = 1 boven, -1 onder
      const under = smooth((-c + 0.1) / 0.9);
      if (u < 0.13 && c > -0.35) continue;   // voorhoofd en wangen vrij
      const rad = radAt(u), ext = u * (1 + under * 0.55);
      const ctr = A.clone().addScaledVector(axis, ext * L * (1 - under * 0.45)).addScaledVector(up, -under * u * H * 0.34);
      nrm.copy(upP).multiplyScalar(c).addScaledVector(side, s).normalize(); const n = nrm.clone();
      const p = ctr.clone().addScaledVector(upP, c * rad * (c > 0 ? 0.96 : 1.08)).addScaledVector(side, s * rad * 0.84);
      // richting: langs het lijf naar achteren en omlaag, maar een klein beetje naar buiten
      dir.copy(axis).multiplyScalar(0.85).addScaledVector(up, -0.45 - under * 0.5).addScaledVector(side, (r() - 0.5) * 0.3); dir.addScaledVector(n, -dir.dot(n)).normalize().addScaledVector(n, 0.16 + r() * 0.1);
      const len = H * (0.17 + r() * 0.07) * (1 + under * 0.45), wid = H * (0.1 + r() * 0.04), thk = H * (0.05 + r() * 0.02);
      lock(p, dir, n, len, wid, thk, null, keyOf(u));
    }
  }
  // kraag rond het gezicht: korte, lichte lokken die naar achteren krullen
  for (let k = 0; k < 26; k++) {
    const th = (k / 26) * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); if (c > 0.8) continue;
    const rad = radAt(0.06) * (c < 0 ? 1.0 : 0.9), n = new THREE.Vector3().copy(upP).multiplyScalar(c).addScaledVector(side, s).normalize();
    const p = A.clone().addScaledVector(axis, -L * 0.05).addScaledVector(n, rad).addScaledVector(up, c < 0 ? c * H * 0.03 : 0);
    dir.copy(axis).multiplyScalar(0.7).addScaledVector(n, 0.55).addScaledVector(up, -0.15);
    lock(p, dir, n, H * (0.15 + r() * 0.04), H * 0.1, H * 0.055, mixc(m0, m1, 0.1 + r() * 0.08 + (c < 0 ? 0.15 : 0)), 'Lion_Neck_Top');
  }
  const mat = matFur(1 / H);
  for (const key in groups) { if (!groups[key].length) continue; const mm = new THREE.Mesh(mergeGeometries(groups[key]), mat); mm.castShadow = true; mm.name = 'mane'; bones[bi(key)].attach(mm); }
}

export function makeCat(kind, S, seed) {
  const tpl = CAT.tpl[kind], inner = skClone(tpl), root = new THREE.Group(); root.add(inner);
  let mesh; inner.traverse(o => { if (o.isSkinnedMesh) mesh = o; });
  const bones = mesh.skeleton.bones, r = rng(seed * 31 + 7);
  let blood = null; inner.traverse(o => { if (o.name === 'blood') blood = o; }); if (blood) blood.material = blood.material.clone();
  return { cat: true, kind, S, root, inner, bones, blood, bloody: 0, cur: new Float32Array(CAT.NB * 4).fill(NaN), curP: new Float32Array(CAT.NB * 3), a: new Float32Array(CAT.NB * 4), b: new Float32Array(CAT.NB * 4), pa: new Float32Array(CAT.NB * 3), pb: new Float32Array(CAT.NB * 3),
    t: r() * 10, ph: r(), pounce: 0, pounceDur: 0.45, crouch: 0, lie: 0, side: 0, runF: 0, eatF: 0, yaw: 0, pitch: 0, baseY: inner.position.y, baseX: inner.position.x, lieSide: r() < 0.5 ? 1 : -1, H: tpl.userData.H, qY: new THREE.Quaternion().setFromAxisAngle(AX.y, tpl.rotation.y) };
}

// houding op een (gebroken) beeldnummer, in out/outP
function sample(f, out, outP) {
  const { NB, Q, Pp, F } = CAT; f = clamp(f, 0, F - 1.001); const f0 = Math.floor(f), k = f - f0, a = f0 * NB, b = (f0 + 1) * NB;
  for (let i = 0; i < NB; i++) { _q.fromArray(Q, (a + i) * 4); _q2.fromArray(Q, (b + i) * 4); _q.slerp(_q2, k).toArray(out, i * 4); }
  for (let i = 0; i < NB * 3; i++) outP[i] = Pp[a * 3 + i] + (Pp[b * 3 + i] - Pp[a * 3 + i]) * k;
}
function blendInto(A, k) { // a = meng(a, b, k)
  const NB = CAT.NB; for (let i = 0; i < NB; i++) { _q.fromArray(A.a, i * 4); _q2.fromArray(A.b, i * 4); _q.slerp(_q2, k).toArray(A.a, i * 4); }
  for (let i = 0; i < NB * 3; i++) A.pa[i] += (A.pb[i] - A.pa[i]) * k;
}
// lus met zachte naad: het einde vloeit over in het begin
function loop(A, seg, ph, toB) {
  const [f0, f1] = seg, n = f1 - f0, x = (ph - Math.floor(ph)) * n, out = toB ? A.b : A.a, outP = toB ? A.pb : A.pa;
  sample(f0 + x, out, outP);
  const w = Math.min(3, n * 0.25); if (x > n - w) { const sv = A._s || (A._s = new Float32Array(CAT.NB * 4)), sp = A._sp || (A._sp = new Float32Array(CAT.NB * 3)); sample(f0, sv, sp); const k = (x - (n - w)) / w, NB = CAT.NB;
    for (let i = 0; i < NB; i++) { _q.fromArray(out, i * 4); _q2.fromArray(sv, i * 4); _q.slerp(_q2, k).toArray(out, i * 4); } for (let i = 0; i < NB * 3; i++) outP[i] += (sp[i] - outP[i]) * k; }
}
// draai een bot om een as in modelruimte (na de houding)
function twist(A, i, axis, ang) {
  if (Math.abs(ang) < 1e-4) return; const b = A.bones[i];
  _q3.copy(A.qY); let p = b.parent; const chain = []; while (p && p !== A.inner) { chain.push(p); p = p.parent; }
  for (let k = chain.length - 1; k >= 0; k--) _q3.multiply(chain[k].quaternion);          // ouder-oriëntatie in modelruimte
  _q.setFromAxisAngle(axis, ang); _q2.copy(_q3).invert().multiply(_q).multiply(_q3);    // omgezet naar de ruimte van de ouder
  b.quaternion.premultiply(_q2);
}

export function animateCat(A, dt, st) {
  const S = A.S, sp = st.speed || 0, mode = st.mode, k = 1 - Math.exp(-dt * 7); A.t += dt;
  A.crouch = lerp(A.crouch, mode === 'stalk' ? 1 : 0, k); A.lie = lerp(A.lie, mode === 'rest' ? 1 : 0, 1 - Math.exp(-dt * 3)); A.side = lerp(A.side, mode === 'dead' ? 1 : 0, 1 - Math.exp(-dt * 5));
  const bite = mode === 'bite', hang = mode === 'hang', shake = st.shake || 0;
  A.eatF = lerp(A.eatF, mode === 'eat' || mode === 'drink' || bite ? 1 : 0, 1 - Math.exp(-dt * (bite ? 9 : 4)));
  A.hangF = lerp(A.hangF || 0, hang ? (st.rear ?? 1) : 0, 1 - Math.exp(-dt * 14));
  A.runF = lerp(A.runF, smooth((sp - 3.2) / 3.2), k);
  const moving = smooth(sp / 0.5), sc = A.H / 1.2;
  A.ph += dt * sp / (lerp(1.75, 4.1, A.runF) * sc * (1 - 0.3 * A.crouch));
  // basis: staan, lopen, rennen
  loop(A, SEG.walk, A.ph, false);
  if (A.runF > 0.01) { loop(A, SEG.run, A.ph, true); blendInto(A, A.runF); }
  if (moving < 0.99) { sample(SEG.stand, A.b, A.pb); blendInto(A, 1 - moving); }
  if (A.crouch > 0.01) { sample(SEG.crouch, A.b, A.pb); blendInto(A, A.crouch * (0.62 - 0.14 * moving)); }
  if (A.eatF > 0.01) { const [e0, e1] = SEG.eat, x = (A.t * (mode === 'drink' ? 0.25 : 0.5)) % 2, tri = x < 1 ? x : 2 - x; sample(e0 + (mode === 'drink' ? 4 + tri * 6 : bite ? (globalThis.BITEF ?? 14) + Math.sin(A.t * 17) * 1.5 * shake : tri * (e1 - e0)), A.b, A.pb); blendInto(A, A.eatF); }
  if (A.hangF > 0.01) { sample(SEG.leap[0] + (globalThis.HANGF ?? 0.4) + Math.sin(A.t * 13) * 0.4, A.b, A.pb); blendInto(A, A.hangF); }
  if (hang || bite) A.pounce = Math.min(A.pounce, 0.08);
  if (A.pounce > 0) { A.pounce -= dt; const u = 1 - clamp(A.pounce / A.pounceDur, 0, 1); sample(lerp(SEG.leap[0] + 3, SEG.leap[1], u), A.b, A.pb); blendInto(A, smooth(Math.min(u * 6, (1 - u) * 5 + 0.25, 1))); A._pk = 1; }
  const lieK = Math.max(A.lie, A.side); const rb0 = 0;
  if (lieK > 0.01) { sample(SEG.stand, A.b, A.pb); blendInto(A, lieK * 0.85); }
  // naar de botten, met zachte overgang
  const NB = CAT.NB, first = Number.isNaN(A.cur[0]), kk = first ? 1 : 1 - Math.exp(-dt * (A.pounce > 0 ? 30 : 16)), R = CAT.root;
  for (let i = 0; i < NB; i++) { const b = A.bones[i]; if (first) _q.fromArray(A.a, i * 4); else { _q.fromArray(A.cur, i * 4); _q2.fromArray(A.a, i * 4); _q.slerp(_q2, kk); } _q.toArray(A.cur, i * 4); b.quaternion.copy(_q); }
  for (let i = 0; i < NB * 3; i++) A.curP[i] = first ? A.pa[i] : A.curP[i] + (A.pa[i] - A.curP[i]) * kk;
  for (let i = 0; i < NB; i++) A.bones[i].position.fromArray(A.curP, i * 3);
  // op de plaats blijven: alleen de hoogte van de romp volgt de opname
  const rb = A.bones[R], f0 = SEG.stand * NB + R; rb.position.x = CAT.Pp[f0 * 3]; rb.position.z = CAT.Pp[f0 * 3 + 2];
  if (A.pounce > 0) rb.position.y = lerp(rb.position.y, CAT.Pp[f0 * 3 + 1], 0.75);
  // kop: kijken, alert, ademen
  const ty = clamp(st.lookYaw || 0, -1.1, 1.1) + A.lie * A.lieSide * -0.25, tp = (mode === 'alert' ? 0.32 : 0) + A.lie * 0.3 + (mode === 'idle' ? Math.sin(A.t * 0.6) * 0.03 : 0);
  A.yaw = lerp(A.yaw, ty, 1 - Math.exp(-dt * 5)); A.pitch = lerp(A.pitch, tp, 1 - Math.exp(-dt * 5));
  const shk = (bite || hang ? Math.sin(A.t * 21) * 0.1 : mode === 'eat' ? Math.sin(A.t * 14) * 0.07 * Math.max(0, Math.sin(A.t * 1.9)) : 0) * shake;
  for (const i of CAT.neck) { twist(A, i, AX.y, -A.yaw / 3 + shk); twist(A, i, AX.z, (A.pitch - (st.dip || 0)) / 3); }
  const br = Math.sin(A.t * (mode === 'rest' ? 1.3 : 2.2)) * 0.012 * (1 - moving); twist(A, CAT.spine[1], AX.z, br);
  // rusten: op de buik, poten gevouwen (sfinx)
  A.low = lerp(A.low || 0, mode === 'eat' ? st.low || 0 : 0, 1 - Math.exp(-dt * 5));
  if (A.lie > 0.01 || A.low > 0.01) {
    const L = Math.max(A.lie, A.low), RP = globalThis.RP || REST;
    rb.position.y -= L * RP[7];
    for (const lg of CAT.legs) { twist(A, lg.f[0], AX.z, L * RP[0]); twist(A, lg.f[1], AX.z, L * RP[1]); twist(A, lg.f[2], AX.z, L * RP[2]); twist(A, lg.h[0], AX.z, L * RP[3]); twist(A, lg.h[1], AX.z, L * RP[4]); twist(A, lg.h[2], AX.z, L * RP[5]); twist(A, lg.h[3], AX.z, L * RP[6]); }
  }
  // dood: op de zij
  const roll = A.side * 1.5 * A.lieSide;
  if (A.blood) { A.blood.visible = A.bloody > 0.02; A.blood.material.opacity = Math.min(0.92, A.bloody); }
  A.inner.rotation.x = roll; const hh = A.H * 0.62, sr = Math.sin(Math.abs(roll)), cr = Math.cos(roll);
  A.inner.position.y = A.baseY * cr + A.side * A.H * 0.2; A.inner.position.z = -Math.sign(roll || 1) * sr * hh * 0.55;
}
