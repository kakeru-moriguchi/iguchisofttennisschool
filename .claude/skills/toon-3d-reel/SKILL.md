---
name: toon-3d-reel
description: three.jsで、アニメ塗り（トゥーン）と黒い輪郭線の3Dキャラを1コマずつ描き、ffmpegで縦型リール（1080x1920・30fps）にするときに使う。漫画風リール、ソフトテニスのラリー、フォア・バックの打ち方、アニメ顔や髪の立体化、骨組み・IK、足運び、カメラワーク、コマ書き出し、できばえ確認のどれかが出てきたら読む。実写動画の編集や字幕だけの作業には使わない。
---

# 漫画風3Dリール（toon-3d-reel）

キャラ・動き・カメラ・書き出しを、**動く見本 `examples/` を写して直す**形で作る。ゼロから書き直さない。

## 守ること

1. 絵は「コマ番号」だけで決める。`Date.now`、`requestAnimationFrame`、`Math.random`、`AnimationMixer.update(経過時間)` に頼らない。
2. 打点は必ずコマの上に置く（`t = コマ番号 / 30`）。間に落ちると当たる絵が出ない。
3. 先に打点の姿勢を作り、ボールの通り道をラケットの中心に合わせる。逆にしない。
4. ソフトテニスは**フォアもバックも同じ面で打つ**。バックは片手。硬式の両手バックにしない。
5. 数値の確認が通っても終わりではない。一覧画像を必ず目で見て、おかしければ直してもう一度。

## 始め方

```bash
cp -r .claude/skills/toon-3d-reel/examples <作業フォルダ>/reel   # リポジトリの外の作業場所で
cd <作業フォルダ> && npm init -y && npm i three@0.188.0
node reel/check.mjs  --three node_modules/three --outdir check               # 数値＋一覧画像（まずこれ）
node reel/render.mjs --three node_modules/three --out try.mp4 --w 540 --h 960  # 軽い試し書き
node reel/render.mjs --three node_modules/three --out reel.mp4 --audio 音.wav   # 本番（音はなくてもよい）
node reel/check.mjs  --three node_modules/three --outdir check --video reel.mp4
```

playwright と ffmpeg が入っていることが前提。このサイトの `package.json` には何も足さない。

## 見本の中身

| ファイル | 役割 |
|---|---|
| `toon.js` | 塗り `toon(明, 影)` と輪郭線 `outlined(mesh, 太さpx)`。骨入りの SkinnedMesh でも使える |
| `character.js` | 体、IK、顔、髪の束、ラケット。`apply(pose)` で姿勢をつける |
| `swing.js` | フォア・バックの時間表。`swingPose('forehand', t)`、t=0 が打点 |
| `scene.js` | コート、ボール、カメラ、`renderFrame(i)`。話ごとに主に直すのはここ |
| `render.mjs` / `check.mjs` | 書き出し／確認 |

## 進め方

1. 話を「カット表」にする：コマ範囲、誰が、何を、カメラ、音。→ `references/camera-and-export.md`
2. キャラを作り、正面・斜め・横・後ろの一覧で見る。→ `references/toon-and-face.md`
3. 動きを、止め絵7枚（構え・引き・ため・振り出し・打点・振り抜き・終わり）で決めてからつなぐ。→ `references/motion.md`
4. カメラ、線や文字の演出を足す。
5. 小さく書き出して見る → 直す → 本番 → 動画の形を確認。

全6話では、`toon.js`・`character.js`・`swing.js` を共通にし、話ごとに `scene.js` だけを分ける。色・背たけ・髪の値もキャラごとに1か所へまとめると、話をまたいで顔が変わらない。

見本の限界：手は丸い形で指はなく、服のゆれもない。手元の大写しや風の場面では足す必要がある。
