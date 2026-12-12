import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });

async function crop(name, src, x, y, w, h, scale = 4) {
  await page.setContent(`<html><body style="margin:0;background:#111"><div style="position:absolute;left:0;top:0;width:${w * scale}px;height:${h * scale}px;overflow:hidden;background:#111">
      <img src="${src}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
    </div></body></html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/${name}.png`, clip: { x: 0, y: 0, width: w * scale, height: h * scale } });
}

await crop('ref-rail-header-4x', refSrc, 1220, 4, 220, 100, 4);
await crop('ref-toolbar-4x', refSrc, 530, 815, 390, 70, 4);
await crop('ref-empty-screen-4x', refSrc, 690, 350, 120, 130, 4);

// precise bounds by scanning pixels
async function bounds(src) {
  await page.setContent(`<html><body style="margin:0"><img id="img" src="${src}" style="display:none"></body></html>`);
  await page.waitForFunction(() => document.querySelector('#img')?.complete);
  await page.waitForTimeout(200);
  return page.evaluate(() => {
    const img = document.querySelector('#img');
    const canvas = document.createElement('canvas');
    canvas.width = 1440; canvas.height = 900;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const near = (x, y, [r, g, b], tol = 3) => {
      const d = ctx.getImageData(x, y, 1, 1).data;
      return Math.abs(d[0] - r) <= tol && Math.abs(d[1] - g) <= tol && Math.abs(d[2] - b) <= tol;
    };
    const empty = [235, 235, 235];
    const rowY = 400;
    let left = 240, right = 1200;
    for (let x = 240; x < 1200; x++) if (near(x, rowY, empty)) { left = x; break; }
    for (let x = 1200; x > 240; x--) if (near(x, rowY, empty)) { right = x; break; }
    const midX = 700;
    let top = 72, bottom = 792;
    for (let y = 72; y < 792; y++) if (near(midX, y, empty)) { top = y; break; }
    for (let y = 792; y > 72; y--) if (near(midX, y, empty)) { bottom = y; break; }
    const artboardAt = [];
    for (const x of [250, 720, 1190]) {
      const d = ctx.getImageData(x, 76, 1, 1).data;
      artboardAt.push([x, d[0], d[1], d[2]]);
    }
    return { emptyLeft: left, emptyRight: right, emptyTop: top, emptyBottom: bottom, artboardAt };
  });
}

console.log('ref bounds', await bounds(refSrc));
console.log('app bounds', await bounds(appSrc));
await browser.close();
