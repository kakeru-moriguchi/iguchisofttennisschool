// 使い方: node render.mjs --three <node_modules/three> --out reel.mp4 [--audio 音.wav] [--w 540 --h 960]
import { spawn } from 'node:child_process'; import { once } from 'node:events';
import { openScene, options } from './browser.mjs';
const o = options({ out: 'reel.mp4', w: 1080, h: 1920, fps: 30 });
const s = await openScene({ three: o.three, w: +o.w, h: +o.h });
const total = await s.page.evaluate(() => window.FRAMES);
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(o.fps), '-i', '-',
  ...(o.audio ? ['-i', o.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-af', 'apad', '-shortest'] : []),
  // PNG(RGB) → 動画用の色へ。色の札（bt709）も付けて、端末ごとの色ずれを防ぐ
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', String(o.fps), '-movflags', '+faststart', o.out], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = once(ff, 'close');
for (let i = 0; i < total; i++) {
  if (!ff.stdin.write(await s.png('renderFrame', i))) await once(ff.stdin, 'drain');
  if (i % 30 === 0) console.log(`${i}/${total}`);
}
ff.stdin.end(); const [code] = await done; await s.close();
if (code) process.exit(code); console.log('できました', o.out);
