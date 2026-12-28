// 1コマずつ描く見本：フォア→バックのラリー、4秒・30fps。
// 約束：絵は「コマ番号」だけで決まる。時計（Date.now / requestAnimationFrame）と Math.random は使わない。
import * as THREE from 'three';
import { toon, outlined, resolution } from './toon.js';
import { createCharacter } from './character.js';
import { swingPose } from './swing.js';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') ?? 1080), H = +(q.get('h') ?? 1920), FPS = 30, FRAMES = 120;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H); document.body.append(renderer.domElement);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap; // くっきりした影
// 線の太さは 1080x1920 が基準。小さい試し書きでも同じ見え方になる
resolution.value.set(1080, 1080 * H / W);

const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fd3f4');
const sun = new THREE.DirectionalLight('#fff', 1); sun.position.set(2.5, 4, 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1.5 }); scene.add(sun);
const flat = (color, w, h, x, z, y = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); return m; };
flat('#4fae74', 60, 60, 0, 0); flat('#ffffff', 12, .06, 0, -.75, .004); flat('#ffffff', .06, 24, -3, 10, .004); flat('#ffffff', .06, 24, 3, 10, .004);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ color: '#12324a', opacity: .35 }));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = .008; shadow.receiveShadow = true; scene.add(shadow);

const hero = createCharacter(); scene.add(hero.root);
const ball = outlined(new THREE.Mesh(new THREE.SphereGeometry(.033, 24, 16), toon('#ffffff', '#b9c4ea')), 3); ball.castShadow = true; scene.add(ball);
const camera = new THREE.PerspectiveCamera(32, W / H, .1, 100);

// 打点は必ずコマの上に置く（コマの間に落ちると、当たる絵が1枚も出ない）
const HITS = [{ kind: 'forehand', t: 32 / FPS }, { kind: 'backhand', t: 88 / FPS }];
// 打点の位置は、実際に打つ姿勢を作ってラケットの中心から取る（ボールと面が必ず合う）
for (const h of HITS) { hero.apply(swingPose(h.kind, 0)); h.point = hero.sweetSpot(); }
const active = t => (t < 2.0 ? HITS[0] : HITS[1]);

function ballAt(t) { // 打点の前は1回はずんで来る、後は飛んで行く
  const h = active(t), d = t - h.t, p = h.point;
  if (d >= -.001) return V(p.x * (1 - d * .5), p.y + 2.6 * d - 4.9 * d * d, p.z + .033 + 17 * d);
  const bounce = -.42, z = p.z + .033 - d * 8, x = p.x - d * .15 * p.x;
  if (d > bounce) { const u = (d - bounce) / -bounce; return V(x, .033 + (p.y - .033) * (1 - (1 - u) ** 2), z); }
  const e = bounce - d; return V(x, .033 + 3.4 * e - 1.6 * e * e, z);
}

function drawState(t) {
  const h = active(t);
  const miss = hero.apply(swingPose(h.kind, t - h.t));
  ball.position.copy(ballAt(t)); ball.visible = ball.position.y > 0 && ball.position.z < 14;
  const d = t - h.t, hit = d > -.001 && d < 1.5 / FPS;     // 当たった 1〜2 コマだけつぶす
  ball.scale.set(hit ? 1.25 : 1, hit ? 1.25 : 1, hit ? .55 : 1);
  return miss;
}
const VIEWS = { front: [0, 1, 1], q: [-.75, 1, .75], side: [-1, 1, .02], qL: [.75, 1, .75], back: [0, 1, -1], top: [-.5, 2.6, .7] };
function look(name, target, dist) { const v = V(...VIEWS[name]); v.y = name === 'top' ? v.y : 0; camera.position.copy(target).addScaledVector(v.normalize(), dist); camera.lookAt(target); camera.updateProjectionMatrix(); }

window.FRAMES = FRAMES;
window.renderFrame = i => {
  const t = i / FPS, h = active(t), d = t - h.t;
  const miss = drawState(t);
  // カット1は打つ側の斜め前、カット2も同じ側の線を越えない。寄りはゆっくり、当たりで小さく揺らす
  const push = THREE.MathUtils.smoothstep(d, -.9, 0), shake = d >= 0 && d < .2 ? Math.sin(d * 150) * .02 * (1 - d / .2) : 0;
  const s = h.kind === 'forehand' ? -1 : 1;
  camera.fov = 38 - 3 * push;
  camera.position.set(s * 1.7 + shake, 1.15 + shake, 4.6); camera.lookAt(s * .3, .92, .1);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  return miss;
};
// 確認用：同じ瞬間をいろいろな角度から。kind と t（打点=0）を渡す
window.renderPose = (kind, t, view = 'side', close = false) => {
  hero.apply(swingPose(kind, t)); ball.visible = false; hero.racket.visible = !close; camera.fov = 26;
  const target = close ? hero.head.getWorldPosition(V(0, 0, 0)) : V(0, .85, 0);
  look(view, target, close ? 1.3 : 7); renderer.render(scene, camera); hero.racket.visible = true;
};
// 数値の確認用
window.measure = i => {
  const t = i / FPS, h = active(t), p = swingPose(h.kind, t - h.t), miss = hero.apply(p);
  return { t, kind: h.kind, miss, sweet: hero.sweetSpot().toArray(), feet: [p.footR.toArray(), p.footL.toArray()] };
};
window.measureHits = () => HITS.map(h => {
  const miss = hero.apply(swingPose(h.kind, 0)), sweet = hero.sweetSpot(), n = hero.faceNormal();
  return { kind: h.kind, t: h.t, gap: ballAt(h.t).distanceTo(sweet), faceForward: n.z, miss };
});
renderer.debug.checkShaderErrors = true;
window.ready = true;
