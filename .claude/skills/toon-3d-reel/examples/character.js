// 骨組み（腰→胸→頭、IKの手足）と、横から見ても崩れない顔・髪。
// 単位はメートル、+Y が上、キャラは +Z を向く。だからキャラの右手側は -X。
import * as THREE from 'three';
import { toon, outlined } from './toon.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

// ---- 2本の骨の IK。start と target はワールド座標、pole はひじ・ひざを曲げたい方向 ----
export function solveTwoBone(start, target, lenA, lenB, pole) {
  const dir = target.clone().sub(start);
  const raw = dir.length();
  const d = THREE.MathUtils.clamp(raw, Math.abs(lenA - lenB) + 1e-3, (lenA + lenB) * 0.998);
  dir.normalize();
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir));
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0).addScaledVector(dir, -dir.x);
  side.normalize();
  const a = (lenA * lenA - lenB * lenB + d * d) / (2 * d);
  const mid = start.clone().addScaledVector(dir, a).addScaledVector(side, Math.sqrt(Math.max(0, lenA * lenA - a * a)));
  return { mid, end: start.clone().addScaledVector(dir, d), miss: Math.max(0, raw - d) }; // miss>0 は手が届いていない
}

// ---- 頭の形。顔の部品もこの関数で表面に沿わせるので、斜め・横でも浮かない ----
const R = 0.125;
export function headSurface(dir) {              // dir: 頭の中心からの単位ベクトル
  const p = dir.clone().multiplyScalar(R);
  p.y *= 1.08;
  const low = Math.max(0, -dir.y);
  p.x *= 1 - 0.42 * low * low;                  // あごへ向けて細く
  p.z *= 1 - 0.12 * low;
  if (dir.z > 0) p.z += 0.016 * low * dir.z;    // あごを少し前へ
  // 鼻：頭の面そのものを盛り上げる。別部品にすると横顔で浮いて見える
  if (dir.z > 0) p.z += 0.012 * Math.exp(-((dir.x / 0.085) ** 2) - ((dir.y + 0.25) / 0.10) ** 2);
  return p;
}
// 顔の上の位置を「左右の角度・上下の角度（度）」で決め、表面から lift だけ浮かせる
function facePoint(yaw, pitch, lift) {
  const a = THREE.MathUtils.degToRad(yaw), b = THREE.MathUtils.degToRad(pitch);
  const p = headSurface(V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)));
  return p.addScaledVector(p.clone().normalize(), lift);
}
// 角度で描いた輪郭 edge(t)->[yaw,pitch] の中を、表面に沿った面で埋める
function facePatch(center, edge, color, lift, rings = 5, seg = 40) {
  const pos = [], idx = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s < seg; s++) {
    const [ex, ey] = edge((s / seg) * Math.PI * 2), k = r / rings;
    pos.push(...facePoint(center[0] + ex * k, center[1] + ey * k, lift).toArray());
  }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) {
    const a = r * seg + s, b = r * seg + (s + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
}
const oval = (w, h) => t => [Math.cos(t) * w, Math.sin(t) * h];

// ---- 髪の束。中心線に沿って先細り、少し平たい形。points は頭の中心からの座標 ----
function hairLock(points, width, material) {
  const curve = new THREE.CatmullRomCurve3(points), rows = 14, seg = 10, pos = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const u = i / rows, c = curve.getPoint(u), t = curve.getTangent(u);
    const out = c.clone().addScaledVector(t, -c.dot(t)).normalize(), side = t.clone().cross(out);
    const w = width * Math.max(0.02, Math.pow(1 - u, 0.7) * (0.75 + 0.6 * u));
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      pos.push(...c.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(out, Math.sin(a) * w * 0.45).toArray());
    }
  }
  for (let i = 0; i < rows; i++) for (let s = 0; s < seg; s++) {
    const a = i * seg + s, b = i * seg + (s + 1) % seg;
    idx.push(a, a + seg, b, b, a + seg, b + seg); // 表が外を向く順番（逆だと輪郭線の色で塗りつぶされる）
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return outlined(new THREE.Mesh(g, material), 3);
}

function buildHead(c) {
  const head = new THREE.Group();
  const g = new THREE.SphereGeometry(1, 128, 96), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const q = headSurface(V().fromBufferAttribute(p, i).normalize());
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  head.add(outlined(new THREE.Mesh(g, c.skin)));
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const b = outlined(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m), 3);
    b.position.set(x, y, z); b.scale.set(sx, sy, sz); head.add(b); return b;
  };
  for (const s of [-1, 1]) ball(0.026, c.skin, s * R * 0.98, -0.012, -0.004, 0.5, 1, 0.8); // 耳

  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(), at = [s * 25, -3];
    eye.add(facePatch(at, oval(11, 13), '#ffffff', 0.0010));
    const iris = new THREE.Group();
    iris.add(facePatch([at[0] - s, at[1] - 0.5], oval(7.5, 11), c.eye, 0.0018));
    iris.add(facePatch([at[0] - s, at[1] + 1], oval(4, 6.5), '#1a1420', 0.0026));
    iris.add(facePatch([at[0] - 3, at[1] + 5], oval(2.6, 3.2), '#ffffff', 0.0034)); // 光は左右とも同じ側
    eye.add(iris);
    // 上まつげ：下側の辺を持ち上げた三日月
    eye.add(facePatch([at[0], at[1] + 10], t => [Math.cos(t) * 13, Math.sin(t) * (Math.sin(t) > 0 ? 6 : -1.5) - Math.cos(t) ** 2 * 6], '#1a1420', 0.0040));
    const lid = facePatch([at[0], at[1] - 4], t => [Math.cos(t) * 11, Math.sin(t) * 1.3 - (1 - Math.cos(t) ** 2) * 2.5], '#1a1420', 0.0042);
    lid.visible = false;
    head.add(eye, lid);
    head.add(facePatch([at[0], 19], t => [Math.cos(t) * 11, Math.sin(t) * 1.7 - s * Math.cos(t) * -2.5], c.hairDark, 0.0042)); // まゆ
    eyes.push({ eye, lid });
  }
  const mouth = facePatch([0, -33], t => [Math.cos(t) * 9, Math.sin(t) * 1.3 + Math.cos(t) ** 2 * 2], '#7a2436', 0.0015);
  const open = facePatch([0, -34], t => [Math.cos(t) * 8, Math.sin(t) * (Math.sin(t) > 0 ? 2 : 7)], '#7a2436', 0.0015);
  head.add(mouth, open);

  // 頭を包む髪（後ろと上だけ）＋前髪・横髪・後ろ髪の束
  const cap = new THREE.SphereGeometry(1, 40, 28), cp = cap.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const d = V().fromBufferAttribute(cp, i).normalize();
    // 顔の前だけ髪をへこませて頭の内側へ隠す
    const face = THREE.MathUtils.smoothstep(d.z, 0.12, 0.42) * (1 - THREE.MathUtils.smoothstep(d.y, 0.42, 0.62));
    const neck = 1 - THREE.MathUtils.smoothstep(d.y, -0.75, -0.45);
    const q = headSurface(d).multiplyScalar(1.13 - 0.33 * Math.max(face, neck));
    cp.setXYZ(i, q.x, q.y, q.z);
  }
  cap.computeVertexNormals();
  head.add(outlined(new THREE.Mesh(cap, c.hair)));
  const at = (yaw, pitch, k) => facePoint(yaw, pitch, 0).multiplyScalar(k);
  for (const [y0, y1, end, w] of [[-20, -52, 4, .030], [-10, -30, 13, .030], [0, -7, 9, .030], [12, 17, 13, .030], [22, 42, 6, .030]])
    head.add(hairLock([at(y0, 66, 1.08), at((y0 + y1) / 2, 42, 1.17), at(y1, end, 1.14)], w, c.hair));
  for (const s of [-1, 1]) {
    head.add(hairLock([at(s * 55, 50, 1.08), at(s * 72, 10, 1.17), at(s * 70, -28, 1.16)], .030, c.hair));
    head.add(hairLock([at(s * 115, 30, 1.05), at(s * 125, -15, 1.17), at(s * 130, -48, 1.28)], .042, c.hair));
  }
  for (const y of [155, 180, 205]) head.add(hairLock([at(y, 30, 1.05), at(y, -15, 1.17), at(y, -50, 1.32)], .045, c.hair));

  head.userData.setFace = ({ blink = false, shout = false }) => {
    for (const e of eyes) { e.eye.visible = !blink; e.lid.visible = blink; }
    mouth.visible = !shout; open.visible = shout;
  };
  head.userData.setFace({});
  return head;
}

function buildRacket(c) { // 手元が原点、+Y が先、+Z が「A面」。A面の印で面の返りを確かめる
  const g = new THREE.Group();
  const grip = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.2, 12), c.dark), 3);
  grip.position.y = 0.05; g.add(grip);
  for (const s of [-1, 1]) {
    const a = V(0, 0.14, 0), b = V(s * 0.07, 0.36, 0);
    const shaft = outlined(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, a.distanceTo(b), 8), c.racket), 3);
    shaft.position.copy(a).lerp(b, 0.5); shaft.quaternion.setFromUnitVectors(UP, b.sub(a).normalize()); g.add(shaft);
  }
  const rim = outlined(new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.009, 10, 48), c.racket), 3);
  rim.scale.y = 1.25; rim.position.y = 0.47; g.add(rim);
  const pts = [];
  for (let i = -5; i <= 5; i++) {
    const u = i / 6, h = Math.sqrt(1 - u * u);
    pts.push(V(u * .115, .47 - h * .143, 0), V(u * .115, .47 + h * .143, 0), V(-h * .115, .47 + u * .143, 0), V(h * .115, .47 + u * .143, 0));
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#f4f4f4' })));
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ color: '#e8443a' }));
  mark.position.set(0, 0.47, 0.002); mark.name = 'faceA'; g.add(mark); // CircleGeometry は表だけ見える
  return g;
}

export const BODY = { hipY: 0.86, upper: 0.27, fore: 0.25, thigh: 0.41, shin: 0.41, ankle: 0.07, sweet: 0.47 };

export function createCharacter(color = {}) {
  const c = {
    skin: toon('#ffd9bd', '#e8a493'), hair: toon('#3b2f4a', '#231a33', { rim: 0.12 }), hairDark: '#2a2036',
    shirt: toon('#2fa866', '#1c7358'), shorts: toon('#24304f', '#151b36'), shoe: toon('#ffffff', '#b3b9dc'),
    dark: toon('#333344', '#1c1c2c'), racket: toon('#ffd23c', '#d08a2c'), eye: '#2f7d5b', ...color,
  };
  const root = new THREE.Group(), pelvis = new THREE.Group(), chest = new THREE.Group(), head = buildHead(c), racket = buildRacket(c);
  root.add(pelvis, racket); pelvis.add(chest); chest.position.y = 0.16; chest.add(head); head.position.set(0, 0.475, 0.015);
  const blob = (parent, m, x, y, z, sx, sy, sz) => {
    const b = outlined(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), m)); b.position.set(x, y, z); b.scale.set(sx, sy, sz); parent.add(b);
  };
  blob(pelvis, c.shorts, 0, 0.02, 0, .150, .13, .115);
  // 胴体は回転体。肩は丸く、腰は細く、前後に薄く
  const prof = [[0, -.17], [.118, -.17], [.122, -.10], [.120, 0], [.138, .1], [.158, .19], [.150, .25], [.10, .295], [.05, .315], [0, .32]].map(a => new THREE.Vector2(...a));
  const torso = outlined(new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(40), 40), c.shirt));
  torso.scale.z = 0.72; chest.add(torso);
  const neck = outlined(new THREE.Mesh(new THREE.CylinderGeometry(.042, .046, .14, 16), c.skin)); neck.position.y = .355; chest.add(neck);

  // 手足の部品。半径をつなぎ目でそろえると、関節に余計な線が出ない
  const limb = (r0, r1, len, m) => {
    const g = new THREE.CapsuleGeometry(1, len, 10, 20, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), t = THREE.MathUtils.clamp((y + len / 2) / len, 0, 1), r = r0 + (r1 - r0) * t;
      const capY = Math.abs(y) > len / 2 ? Math.sign(y) * (len / 2 + (Math.abs(y) - len / 2) * r) : y;
      p.setXYZ(i, p.getX(i) * r, capY, p.getZ(i) * r);
    }
    g.computeVertexNormals();
    const mesh = outlined(new THREE.Mesh(g, m)); root.add(mesh); return mesh;
  };
  const sleeve = (r0, r1, len, m, on) => { const s = limb(r0, r1, len, m); on.add(s); return s; };
  const arms = {}, legs = {};
  for (const s of ['R', 'L']) {
    const a = arms[s] = { upper: limb(.042, .034, BODY.upper, c.skin), fore: limb(.034, .026, BODY.fore, c.skin), hand: new THREE.Group() };
    sleeve(.054, .054, .13, c.shirt, a.upper).position.y = .075;
    blob(a.hand, c.skin, 0, 0, 0, .036, .042, .036); root.add(a.hand);
    const l = legs[s] = { upper: limb(.068, .050, BODY.thigh, c.skin), fore: limb(.050, .036, BODY.shin, c.skin), foot: new THREE.Group() };
    sleeve(.086, .084, .2, c.shorts, l.upper).position.y = .09;
    blob(l.foot, c.shoe, 0, -.028, .045, .046, .042, .115); root.add(l.foot);
  }
  root.traverse(o => { if (o.isMesh && o.name !== 'outline') o.castShadow = true; });

  const place = (m, a, b) => { m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); };
  const toRoot = (obj, v) => root.worldToLocal(obj.localToWorld(v));

  // pose は swing.js が返す形。座標はすべて root から見た値。
  function apply(p) {
    pelvis.position.copy(p.pelvis); pelvis.rotation.set(p.lean, p.hipYaw, 0, 'YXZ');
    chest.rotation.set(p.bend, p.chestYaw - p.hipYaw, p.tilt, 'YXZ');
    // 顔はボールを見る：胸の回転を打ち消してから、見たい向きへ
    head.rotation.set(p.headPitch - p.bend - p.lean, THREE.MathUtils.clamp(p.headYaw - p.chestYaw, -1.35, 1.35), 0, 'YXZ');
    head.userData.setFace(p.face ?? {});
    root.updateMatrixWorld(true);
    const miss = {};
    const twist = new THREE.Matrix4().makeBasis(p.shaft.clone().cross(p.normal).normalize(), p.shaft, p.normal);
    racket.quaternion.setFromRotationMatrix(twist);
    for (const s of ['R', 'L']) {
      const k = s === 'R' ? -1 : 1, a = arms[s], l = legs[s];
      const sh = toRoot(chest, V(k * .165, .235, 0));
      const ik = solveTwoBone(sh, p['hand' + s], BODY.upper, BODY.fore, p['elbow' + s]);
      place(a.upper, ik.mid, sh); place(a.fore, ik.end, ik.mid); a.hand.position.copy(ik.end);
      const hip = toRoot(pelvis, V(k * .085, -.02, 0)), f = p['foot' + s];
      const ankle = V(f.x, f.y + BODY.ankle, f.z), yaw = f.w;
      const lk = solveTwoBone(hip, ankle, BODY.thigh, BODY.shin, V(Math.sin(yaw), 0.15, Math.cos(yaw))); // ひざはつま先の向きへ
      place(l.upper, lk.mid, hip); place(l.fore, lk.end, lk.mid);
      l.foot.position.copy(lk.end); l.foot.rotation.set(Math.min(f.y * 4, .7), yaw, 0, 'YXZ');
      miss['hand' + s] = ik.miss; miss['foot' + s] = lk.miss;
    }
    racket.position.copy(arms.R.hand.position); // 目標ではなく実際の手に付ける（離れない）
    root.updateMatrixWorld(true);
    return miss;
  }
  const sweetSpot = () => racket.localToWorld(V(0, BODY.sweet, 0));
  const faceNormal = () => V(0, 0, 1).transformDirection(racket.matrixWorld);
  return { root, head, racket, apply, sweetSpot, faceNormal };
}
