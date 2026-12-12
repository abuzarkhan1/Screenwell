import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const src = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const srcApp = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
async function crop(name, which, x, y, w, h, scale = 4) {
  const s = which === 'ref' ? src : srcApp;
  await page.setContent(`<html><body style="margin:0;background:#111"><div style="width:${w * scale}px;height:${h * scale}px;overflow:hidden;position:relative;background:#111">
    <img src="${s}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
  </div></body></html>`);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/${name}.png`, clip: { x: 0, y: 0, width: w * scale, height: h * scale } });
}
await crop('ref-preview-6x', 'ref', 1215, 100, 220, 165, 5);
await crop('ref-card1-4x', 'ref', 1215, 330, 220, 165, 4);
await crop('ref-icon-8x', 'ref', 690, 345, 60, 62, 8);
await crop('app-icon-8x', 'app', 690, 310, 65, 62, 8);
await crop('ref-header-5x', 'ref', 1215, 6, 220, 60, 5);
await crop('app-header-5x', 'app', 1215, 6, 220, 60, 5);
const samples = await page.evaluate(async (src) => {
  const img = new Image();
  await new Promise((res) => { img.onload = res; img.src = src; });
  const c = document.createElement('canvas'); c.width = 1440; c.height = 900;
  const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
  return [[1300, 115], [1300, 125], [1300, 135], [1300, 180], [1300, 235], [1300, 245], [1300, 250], [1263, 180], [1396, 180], [1240, 180], [1420, 180]].map(([x, y]) => ({ p: [x, y], rgb: [...ctx.getImageData(x, y, 1, 1).data].slice(0, 3) }));
}, src);
console.log(JSON.stringify(samples));
await browser.close();
