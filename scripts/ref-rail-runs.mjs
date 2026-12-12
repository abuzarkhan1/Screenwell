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
  const runs = [];
  let start = null;
  let last = null;
  for (let y = 0; y < 900; y++) {
    const d = ctx.getImageData(1300, y, 1, 1).data;
    const sat = Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]);
    const c = sat > 40 ? 'gradient' : d[0] > 247 ? 'white' : d[0] > 240 ? 'offwhite' : d[0] > 220 ? 'grey' : 'dark';
    if (c !== last) {
      if (last && y - start >= 2) runs.push(`${last}:${start}-${y - 1}`);
      last = c; start = y;
    }
  }
  if (last) runs.push(`${last}:${start}-899`);
  const screenTop = [];
  for (let y = 100; y < 300; y++) {
    const d = ctx.getImageData(1300, y, 1, 1).data;
    if (d[0] > 230 && d[0] < 240 && d[1] > 230 && d[2] > 230) screenTop.push(y);
  }
  return { runs, screenTop: [screenTop[0], screenTop[screenTop.length - 1]] };
});
console.log(JSON.stringify(result, null, 1));
await browser.close();
