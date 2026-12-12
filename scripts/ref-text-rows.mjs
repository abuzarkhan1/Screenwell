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
  const rows = [];
  for (let y = 0; y < 900; y++) {
    let count = 0;
    for (let x = 8; x < 130; x++) {
      const d = ctx.getImageData(x, y, 1, 1).data;
      if (d[0] < 210 && d[1] < 210 && d[2] < 210) count++;
    }
    rows.push({ y, count });
  }
  const groups = [];
  let start = null, prev = null, max = 0;
  for (const row of rows) {
    if (row.count > 4) {
      if (start === null) start = row.y;
      prev = row.y;
      max = Math.max(max, row.count);
    } else if (start !== null && row.y - prev > 3) {
      groups.push({ top: start, bottom: prev, max });
      start = null; max = 0;
    }
  }
  if (start !== null) groups.push({ top: start, bottom: prev, max });
  return groups;
});
console.log(JSON.stringify(result, null, 1));
await browser.close();
