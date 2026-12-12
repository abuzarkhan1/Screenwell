import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const images = {
  ref: 'artifacts/reference/shots-so/01-editor-empty.png',
  app: 'artifacts/screenshots/shots-parity/01-editor-empty.png',
};
const srcs = Object.fromEntries(await Promise.all(Object.entries(images).map(async ([k, v]) => [k, `data:image/png;base64,${(await readFile(v)).toString('base64')}`])));

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent('<html></html>');

const regions = {
  zoomtabs: [6, 46, 226, 110, 5],
  savepill: [6, 6, 226, 52, 5],
  presets: [6, 108, 226, 156, 4],
  devicerow: [6, 168, 226, 252, 4],
  media: [6, 262, 226, 400, 3],
  style: [6, 404, 226, 600, 3],
  railheader: [1210, 6, 1438, 58, 5],
  railtools: [1210, 56, 1438, 110, 5],
  railpreview: [1210, 100, 1438, 265, 4],
  railzoom: [1210, 258, 1438, 336, 4],
  railcard: [1210, 328, 1438, 402, 4],
  toolbar: [520, 806, 920, 894, 3],
  tabstrip: [6, 50, 226, 110, 6],
};
const out = await page.evaluate(async ({ srcs, regions }) => {
  const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
  const imgs = {};
  for (const [k, src] of Object.entries(srcs)) imgs[k] = await load(src);
  const results = {};
  for (const [name, [x0, y0, x1, y1, scale]] of Object.entries(regions)) {
    results[name] = {};
    for (const [kind, img] of Object.entries(imgs)) {
      const w = (x1 - x0) * scale, h = (y1 - y0) * scale;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, 0, 0, w, h);
      results[name][kind] = c.toDataURL('image/png').split(',')[1];
    }
  }
  return results;
}, { srcs, regions });

import { writeFile, mkdir } from 'node:fs/promises';
await mkdir('artifacts/reference/shots-so/crops/zoom', { recursive: true });
for (const [name, kinds] of Object.entries(out)) {
  for (const [kind, b64] of Object.entries(kinds)) {
    await writeFile(`artifacts/reference/shots-so/crops/zoom/${name}-${kind}.png`, Buffer.from(b64, 'base64'));
  }
}
console.log('written', Object.keys(out).length * 2);
await browser.close();
