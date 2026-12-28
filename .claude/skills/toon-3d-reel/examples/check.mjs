// 使い方: node check.mjs --three <node_modules/three> --outdir check [--video reel.mp4]
// 数値の確認と、目で見る一覧画像（顔の回転・打ち方の連続・別角度）を作る
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { openScene, options } from './browser.mjs';
const o = options({ outdir: 'check' }); fs.mkdirSync(o.outdir, { recursive: true });
const s = await openScene({ three: o.three, w: 360, h: 640 }); let bad = 0;
const test = (name, ok, info = '') => { console.log(ok ? 'OK ' : 'NG ', name, info); if (!ok) bad++; };

const hits = await s.page.evaluate(() => window.measureHits());
for (const h of hits) {
  test(`${h.kind}: ボールが面の中心に当たる`, h.gap < .05, h.gap.toFixed(3) + 'm');
  test(`${h.kind}: A面が相手を向く`, h.faceForward > .95, h.faceForward.toFixed(3));
}
const m = await s.page.evaluate(() => Array.from({ length: window.FRAMES }, (_, i) => window.measure(i)));
const worst = {}; for (const f of m) for (const [k, v] of Object.entries(f.miss)) if (v > (worst[k]?.v ?? 0)) worst[k] = { v, t: f.t };
test('手足が目標に届く（3cm以内）', Object.values(worst).every(w => w.v < .03), JSON.stringify(worst));
let slip = 0; for (let i = 1; i < m.length; i++) if (m[i].kind === m[i - 1].kind) for (const k of [0, 1]) {
  const a = m[i - 1].feet[k], b = m[i].feet[k]; if (a[1] === 0 && b[1] === 0) slip = Math.max(slip, Math.hypot(a[0] - b[0], a[2] - b[2])); }
test('床に着いた足がすべらない', slip < .01, slip.toFixed(4) + 'm/コマ');
const hash = async i => createHash('sha256').update(await s.png('renderFrame', i)).digest('hex');
test('打点がコマの上にある', hits.every(h => Math.abs(h.t * 30 - Math.round(h.t * 30)) < 1e-6));
const h1 = await hash(33); await hash(90); test('同じコマは何度描いても同じ', h1 === await hash(33));

async function sheet(name, list, cols) {
  const dir = fs.mkdtempSync(path.join(o.outdir, 'tmp-'));
  for (let i = 0; i < list.length; i++) fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.png`), await s.png(...list[i]));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, '%03d.png'), '-vf', `tile=${cols}x${Math.ceil(list.length / cols)}`, '-frames:v', '1', path.join(o.outdir, name)]);
  fs.rmSync(dir, { recursive: true });
}
await sheet('face.png', ['front', 'q', 'side', 'qL', 'back'].map(v => ['renderPose', 'forehand', -1.05, v, true]), 5);
for (const k of ['forehand', 'backhand']) await sheet(`${k}.png`, ['side', 'q', 'front'].flatMap(v => [-1.05, -.45, -.2, -.07, 0, .08, .24].map(t => ['renderPose', k, t, k === 'backhand' && v === 'q' ? 'qL' : v])), 7);
await sheet('contact.png', Array.from({ length: 20 }, (_, i) => ['renderFrame', i * 6]), 10);
if (o.video) {
  const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames,pix_fmt', '-of', 'json', o.video])).streams[0];
  test('動画の形', p.width === 1080 && p.height === 1920 && p.r_frame_rate === '30/1' && p.pix_fmt === 'yuv420p' && +p.nb_read_frames === m.length, JSON.stringify(p));
}
await s.close(); process.exit(bad ? 1 : 0);
