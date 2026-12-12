import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
async function crop(name, x, y, w, h, scale = 4) {
  await page.setContent(`<html><body style="margin:0;background:#111"><div style="position:absolute;left:0;top:0;width:${w * scale}px;height:${h * scale}px;overflow:hidden;background:#111">
      <img src="${appSrc}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
    </div></body></html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/${name}.png`, clip: { x: 0, y: 0, width: w * scale, height: h * scale } });
}
await crop('app-topright-4x', 1080, 0, 360, 70, 4);
await crop('app-empty-3x', 650, 320, 150, 210, 3);
await crop('app-left-top-3x', 0, 0, 240, 420, 3);
await browser.close();
