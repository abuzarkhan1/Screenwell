import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const src = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent('<html></html>');
const out = await page.evaluate(async (src) => {
  const img = new Image(); await new Promise((r) => { img.onload = r; img.src = src; });
  const c = document.createElement('canvas'); c.width = 1440; c.height = 900;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  const pts = [];
  for (let x = 250; x <= 1190; x += 40) pts.push([x, 90], [x, 780]);
  for (let y = 100; y <= 780; y += 40) pts.push([250, y], [1190, y]);
  const t = ([x, y]) => (((x - 240) + (y - 72)) / 1680);
  const rows = [];
  for (const p of pts) {
    const [r, g, b] = ctx.getImageData(p[0], p[1], 1, 1).data;
    rows.push({ p, t: +t(p).toFixed(3), rgb: [r, g, b] });
  }
  rows.sort((a, b) => a.t - b.t);
  // median color per t bin of .05
  const bins = [];
  for (let k = 0; k <= 1.001; k += 0.05) {
    const near = rows.filter((r) => Math.abs(r.t - k) < 0.035);
    if (!near.length) continue;
    const med = [0, 1, 2].map((i) => near.map((r) => r.rgb[i]).sort((a, b) => a - b)[Math.floor(near.length / 2)]);
    bins.push({ t: +k.toFixed(2), rgb: med, n: near.length });
  }
  return { bins, rows };
}, src);
console.log('BINS');
for (const b of out.bins) console.log(b.t, b.rgb.join(','), `#${b.rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`, b.n);
await browser.close();
