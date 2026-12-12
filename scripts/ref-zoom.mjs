import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
async function crop(name, x, y, w, h, scale = 8) {
  await page.setContent(`<html><body style="margin:0;background:#111"><div style="position:absolute;left:0;top:0;width:${w * scale}px;height:${h * scale}px;overflow:hidden;background:#111">
      <img src="${refSrc}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
    </div></body></html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/${name}.png`, clip: { x: 0, y: 0, width: w * scale, height: h * scale } });
}
await crop('ref-black-circle-8x', 1226, 10, 36, 36, 12);
await crop('ref-tabs-8x', 8, 50, 212, 60, 6);
await crop('ref-shadow-6x', 8, 830, 212, 60, 6);
await browser.close();
