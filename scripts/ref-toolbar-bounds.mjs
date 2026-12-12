import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent(`<html><body style="margin:0"><img id="img" src="${refSrc}" style="display:none"></body></html>`);
await page.waitForFunction(() => document.querySelector('#img')?.complete);
await page.waitForTimeout(200);
const result = await page.evaluate(() => {
  const img = document.querySelector('#img');
  const canvas = document.createElement('canvas');
  canvas.width = 1440; canvas.height = 900;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const out = [];
  for (const x of [600, 640, 720, 760, 860]) {
    const runs = [];
    let start = null;
    let last = null;
    for (let y = 790; y < 900; y++) {
      const d = ctx.getImageData(x, y, 1, 1).data;
      const c = d[0] > 245 && d[1] > 245 && d[2] > 245 ? 'white' : d[0] > 236 && d[1] > 236 && d[2] > 236 ? 'light' : d[0] > 224 && d[0] < 234 && d[1] > 224 && d[1] < 234 ? 'stage' : 'other';
      if (c !== last) {
        if (last && y - start > 1) runs.push(`${last}:${start}-${y - 1}`);
        last = c; start = y;
      }
    }
    if (last) runs.push(`${last}:${start}-899`);
    out.push({ x, runs });
  }
  return out;
});
console.log(JSON.stringify(result, null, 1));
await browser.close();
