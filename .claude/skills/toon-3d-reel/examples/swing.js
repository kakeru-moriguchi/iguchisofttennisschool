// ソフトテニスの打ち方（右利き）。t=0 が打点の瞬間。秒で指定する。
// 腰 → 胸 → 手 → ラケット面 の順に少しずつ遅れて動く。フォアもバックも同じ面（A面）で打つ。
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;

// 行き過ぎない曲線補間（単調3次）。keys: [[時刻, 値], ...]
export function track(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  const slope = i => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
  const tan = i => {
    if (i === 0 || i === n - 1) return 0;                 // 始めと終わりは止まる
    const a = slope(i - 1), b = slope(i);
    if (a * b <= 0) return 0;
    const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / a + w2 / b);
  };
  let i = 0; while (t > keys[i + 1][0]) i++;
  const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * keys[i][1] + (u3 - 2 * u2 + u) * h * tan(i) + (-2 * u3 + 3 * u2) * keys[i + 1][1] + (u3 - u2) * h * tan(i + 1);
}
const vecTrack = (keys, t) => new THREE.Vector4(...[1, 2, 3, 4].map(k => track(keys.map(a => [a[0], a[k] ?? 0]), t)));
// 足：区間 [開始, 終了, 着地点] の間だけ動き、それ以外は完全に止まる（足すべり防止）
function foot(start, steps, t) {
  let p = start;
  for (const [t0, t1, to, lift = 0.09] of steps) {
    if (t >= t1) { p = to; continue; }
    if (t > t0) {
      const u = (t - t0) / (t1 - t0), e = u * u * (3 - 2 * u);
      const q = p.map((v, i) => v + (to[i] - v) * e);
      return new THREE.Vector4(q[0], Math.sin(Math.PI * u) * lift, q[1], q[2]);
    }
    break;
  }
  return new THREE.Vector4(p[0], 0, p[1], p[2]);
}
// ラケットの向き：[時刻, 先の向き, A面の向き] を回転としてつなぐ
function racketTrack(keys, t) {
  const quat = ([, shaft, normal]) => {
    const y = V(...shaft).normalize(), z = V(...normal); z.addScaledVector(y, -z.dot(y)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  };
  const n = keys.length;
  let q;
  if (t <= keys[0][0]) q = quat(keys[0]); else if (t >= keys[n - 1][0]) q = quat(keys[n - 1]);
  else {
    let i = 0; while (t > keys[i + 1][0]) i++;
    // 時間の進み方だけなめらかにして、打点の前後で面が止まらないようにする
    const s = track(keys.map((k, j) => [k[0], j]), t);
    q = quat(keys[i]).slerp(quat(keys[i + 1]), THREE.MathUtils.clamp(s - i, 0, 1));
  }
  return { shaft: V(0, 1, 0).applyQuaternion(q), normal: V(0, 0, 1).applyQuaternion(q) };
}

const READY = { R: [-.2, 0, -.15], L: [.2, 0, .15], hand: [-.08, 1.0, .33], off: [.10, 1.08, .36] };
export const SWINGS = {
  forehand: {
    //            構え        引き終わり    ため          打点      振り抜き    戻り
    hipYaw:   [[-1.05, 0], [-.55, -75], [-.26, -78], [-.02, -18], [.18, 12], [.5, 12], [.95, 0]],
    chestYaw: [[-1.05, 0], [-.50, -98], [-.20, -104], [0, -22], [.24, 48], [.5, 48], [.95, 0]],
    pelvis:   [[-1.05, 0, .82, 0], [-.55, -.06, .80, -.10], [-.26, -.06, .755, -.06], [0, -.02, .80, .10], [.25, .02, .83, .16], [.5, .02, .83, .16], [.95, 0, .82, 0]],
    handR:    [[-1.05, ...READY.hand], [-.75, -.30, 1.12, .12], [-.45, -.42, 1.16, -.34], [-.20, -.44, .92, -.38], [-.08, -.50, .84, -.06], [0, -.44, .90, .32], [.08, -.24, 1.08, .50], [.24, .16, 1.32, .36], [.5, .18, 1.32, .32], [.95, ...READY.hand]],
    racket: [[-1.05, [.35, .75, .5], [.6, 0, .6]], [-.75, [-.2, .95, .1], [-.5, 0, .8]], [-.45, [-.25, .75, -.6], [-.9, 0, .3]], [-.20, [-.25, .05, -.95], [-.95, -.25, .2]], [-.08, [-.75, -.25, -.6], [-.6, -.1, .75]],
      [0, [-.98, -.12, .1], [.05, 0, 1]], [.08, [-.35, .15, .92], [.9, -.1, .35]], [.24, [.75, .45, -.4], [-.3, -.4, -.85]], [.5, [.7, .4, -.5], [-.4, -.4, -.8]], [.95, [.35, .75, .5], [.6, 0, .6]]],
    handL:    [[-1.05, ...READY.off], [-.75, -.18, 1.16, .22], [-.5, -.42, 1.12, .20], [-.2, -.34, 1.12, .32], [0, .18, 1.06, .30], [.22, .30, 1.12, .10], [.5, .28, 1.1, .12], [.95, ...READY.off]],
    elbowR: [-.5, -.7, -.5], elbowL: [.5, -.8, 0],
    footR: [[-.95, -.70, [-.24, -.22, -1.35]], [.12, .34, [-.20, -.06, -.5], .05], [.62, .92, READY.R]],
    footL: [[-.46, -.14, [.10, .30, -.65]], [.66, .95, READY.L]],
    ball: -1,
  },
  backhand: {
    hipYaw:   [[-1.05, 0], [-.55, 80], [-.26, 84], [-.02, 42], [.18, 18], [.5, 16], [.95, 0]],
    chestYaw: [[-1.05, 0], [-.50, 112], [-.20, 118], [0, 58], [.24, 0], [.5, -6], [.95, 0]],
    pelvis:   [[-1.05, 0, .82, 0], [-.55, .06, .80, -.10], [-.26, .06, .755, -.05], [0, .03, .80, .14], [.25, .0, .83, .19], [.5, .0, .83, .19], [.95, 0, .82, 0]],
    handR:    [[-1.05, ...READY.hand], [-.75, .20, 1.08, .24], [-.45, .34, 1.06, -.14], [-.20, .36, .90, -.12], [-.08, .42, .84, .16], [0, .34, .90, .50], [.08, .10, 1.06, .66], [.24, -.34, 1.36, .46], [.5, -.36, 1.36, .42], [.95, ...READY.hand]],
    racket: [[-1.05, [.35, .75, .5], [.6, 0, .6]], [-.75, [.4, .9, .1], [.7, 0, .6]], [-.45, [.25, .65, -.7], [.95, 0, .2]], [-.20, [.2, .05, -.97], [.95, -.25, .2]], [-.08, [.75, -.25, -.6], [.6, -.1, .75]],
      [0, [.98, -.12, .1], [-.05, 0, 1]], [.08, [.4, .15, .9], [-.9, -.1, .4]], [.24, [-.55, .7, .4], [-.6, -.2, -.6]], [.5, [-.5, .75, .4], [-.6, -.2, -.6]], [.95, [.35, .75, .5], [.6, 0, .6]]],
    handL:    [[-1.05, ...READY.off], [-.75, .30, 1.20, .22], [-.45, .34, 1.18, -.12], [-.2, .36, 1.08, -.14], [0, .36, 1.02, -.16], [.22, .40, 1.05, -.16], [.5, .38, 1.02, -.08], [.95, ...READY.off]],
    elbowR: [-.3, -.9, .1], elbowL: [.5, -.6, -.5],
    footL: [[-.95, -.70, [.24, -.22, 1.35]], [.12, .34, [.22, -.04, .6], .05], [.62, .92, READY.L]],
    footR: [[-.46, -.14, [-.02, .32, .75]], [.66, .95, READY.R]],
    ball: 1,
  },
};

export function swingPose(kind, t) {
  const s = SWINGS[kind], deg = k => track(s[k], t) * D;
  const pelvis = vecTrack(s.pelvis, t), hR = vecTrack(s.handR, t), hL = vecTrack(s.handL, t);
  const idle = Math.sin(t * 9) * .006 * (Math.abs(t) > .95 ? 1 : 0);
  return {
    pelvis: V(pelvis.x, pelvis.y + idle, pelvis.z), hipYaw: deg('hipYaw'), chestYaw: deg('chestYaw'),
    lean: .10, bend: .10, tilt: 0,
    handR: V(hR.x, hR.y, hR.z), handL: V(hL.x, hL.y, hL.z), elbowR: V(...s.elbowR), elbowL: V(...s.elbowL),
    ...racketTrack(s.racket, t),
    footR: foot(READY.R, s.footR, t), footL: foot(READY.L, s.footL, t),
    // 打点まで顔はボールに残し、打ってから相手を見る
    headYaw: track([[-.9, 0], [-.35, 20 * s.ball], [.06, 28 * s.ball], [.32, 0]], t) * D,
    headPitch: track([[-.9, .02], [-.1, .16], [.06, .16], [.32, .02]], t),
    face: { shout: t > -.06 && t < .3, blink: t > .72 && t < .8 },
  };
}
