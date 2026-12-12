import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.setContent(`<html><body style="margin:0;background:#111"><img id="ref" src="${refSrc}" style="display:none"><img id="app" src="${appSrc}" style="display:none"></body></html>`);
await page.waitForFunction(() => document.querySelector('#ref')?.complete && document.querySelector('#app')?.complete);
await page.waitForTimeout(300);

async function sample(imgId, points) {
  return page.evaluate(({ imgId, points }) => {
    const img = document.querySelector(imgId);
    const canvas = document.createElement('canvas');
    canvas.width = 1440; canvas.height = 900;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 1440, 900);
    return points.map(([x, y]) => {
      const d = ctx.getImageData(x, y, 1, 1).data;
      return `(${x},${y}) rgb(${d[0]},${d[1]},${d[2]})`;
    });
  }, { imgId, points });
}

const points = [
  [250, 90], [720, 90], [1190, 90],
  [250, 780], [720, 780], [1190, 780],
];
console.log('REF gradient:', await sample('#ref', points));
console.log('APP gradient:', await sample('#app', points));
console.log('REF chrome:', await sample('#ref', [[40, 30], [150, 30], [1360, 30], [1240, 30], [1375, 30], [60, 200], [140, 850]]));
console.log('APP chrome:', await sample('#app', [[40, 30], [150, 30], [1360, 30], [1240, 30], [1375, 30], [60, 200], [140, 850]]));

async function crop(name, src, x, y, w, h, scale = 2) {
  await page.setContent(`<html><body style="margin:0;background:#111"><div style="position:absolute;left:0;top:0;width:${w * scale}px;height:${h * scale}px;overflow:hidden;background:#111">
      <img src="${src}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
    </div></body></html>`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/${name}.png`, clip: { x: 0, y: 0, width: w * scale, height: h * scale } });
}

await crop('ref-left-panel', refSrc, 0, 0, 240, 900, 2);
await crop('ref-rail', refSrc, 1215, 0, 225, 900, 2);
await crop('ref-top-chrome', refSrc, 0, 0, 1440, 120, 1.5);
await crop('ref-bottom', refSrc, 500, 800, 440, 100, 2.5);
await crop('ref-empty', refSrc, 340, 140, 760, 580, 1.1);

await crop('app-left-panel', appSrc, 0, 0, 240, 900, 2);
await crop('app-rail', appSrc, 1215, 0, 225, 900, 2);
await crop('app-top-chrome', appSrc, 0, 0, 1440, 120, 1.5);
await crop('app-bottom', appSrc, 500, 800, 440, 100, 2.5);
await crop('app-empty', appSrc, 340, 140, 760, 580, 1.1);

console.log('crops written');
await browser.close();
