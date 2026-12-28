// 手元だけの小さなサーバー（127.0.0.1）と Chromium を立ち上げる共通部品
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), here = path.dirname(fileURLToPath(import.meta.url));

export async function openScene({ three, w = 1080, h = 1920 }) {
  if (!three || !fs.existsSync(path.join(three, 'build/three.module.js'))) throw new Error('--three に node_modules/three の場所を渡してください');
  const { chromium } = require('playwright');
  const roots = { '/three/': path.resolve(three, 'build') + '/', '/': here + '/' };
  const mime = { '.html': 'text/html', '.js': 'text/javascript' };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname), pre = url.startsWith('/three/') ? '/three/' : '/';
    const file = path.resolve(roots[pre], url.slice(pre.length));
    if (!(file + '/').startsWith(roots[pre]) || !mime[path.extname(file)] || !fs.existsSync(file)) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': mime[path.extname(file)] }); fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?w=${w}&h=${h}`);
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 }).catch(e => { throw new Error(errors.join('\n') || e.message); });
  const png = async (fn, ...args) => {
    const url = await page.evaluate(([f, a]) => { window[f](...a); return document.querySelector('canvas').toDataURL('image/png'); }, [fn, args]);
    if (errors.length) throw new Error(errors.join('\n'));
    return Buffer.from(url.split(',')[1], 'base64');
  };
  return { page, png, errors, close: async () => { await browser.close(); server.close(); } };
}
export function options(defaults) { // --名前 値
  const o = { ...defaults }, a = process.argv.slice(2);
  for (let i = 0; i < a.length; i += 2) o[a[i].replace(/^--/, '')] = a[i + 1];
  return o;
}
