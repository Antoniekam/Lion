// node rec.js <uitmap> <van> <tot> [kwaliteit] [breedte] [hoogte]: neemt de beelden van..tot op (elke frame wordt wel doorgerekend)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => { const [out, from = '0', to = '1e9', q = 'high', w = '1280', h = '720'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => { if (m.type() === 'log') console.log('LOG', m.text()); });
  await p.addInitScript(() => { localStorage.clear(); localStorage.setItem('lion3d-diff', 'makkelijk'); window.setInterval = () => 0; let s = 12345; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); });
  await p.goto('http://localhost:8123/?manual=1&q=' + q + '&d=makkelijk'); await p.waitForFunction('window.LION', null, { timeout: 120000 }); await p.waitForTimeout(900);
  await p.evaluate(fs.readFileSync(path.join(__dirname, 'scene.js'), 'utf8'));
  const N = await p.evaluate('V$.n'); const t0 = Date.now(); let ph = '';
  for (let f = 0; f < N && f <= +to; f++) { const sh = process.env.FR ? process.env.FR.split(',').includes(String(f)) : f >= +from; const r = await p.evaluate((s) => { V$.frame(s); return V$.ph + ' ' + (LION.G.grip ? LION.G.grip.ph : ''); }, sh); if (r !== ph) { ph = r; console.log(f, (f / 30).toFixed(1) + 's', r); }
    if (sh) await p.screenshot({ path: path.join(out, String(f).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92, timeout: 120000 }); }
  console.log('klaar', ((Date.now() - t0) / 1000).toFixed(0) + 's'); await b.close(); })();
