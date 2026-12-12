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
  for (let y = 160; y < 706; y++) {
    let dark = 0;
    let minX = 1440, maxX = 0;
    for (let x = 420; x < 1020; x++) {
      const d = ctx.getImageData(x, y, 1, 1).data;
      if (d[0] < 215 && d[1] < 215 && d[2] < 215) { dark++; minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
    }
    if (dark) rows.push({ y, dark, minX, maxX });
  }
  const runs = [];
  let start = null, prev = null;
  for (const row of rows) {
    if (start === null) start = row;
    else if (row.y - prev.y > 2) {
      runs.push({ top: start.y, bottom: prev.y, minX: Math.min(...rows.filter(r => r.y >= start.y && r.y <= prev.y).map(r => r.minX)), maxX: Math.max(...rows.filter(r => r.y >= start.y && r.y <= prev.y).map(r => r.maxX)) });
      start = row;
    }
    prev = row;
  }
  if (start) runs.push({ top: start.y, bottom: prev.y, minX: Math.min(...rows.filter(r => r.y >= start.y && r.y <= prev.y).map(r => r.minX)), maxX: Math.max(...rows.filter(r => r.y >= start.y && r.y <= prev.y).map(r => r.maxX)) });
  return runs;
});
console.log(JSON.stringify(result, null, 1));
await browser.close();
