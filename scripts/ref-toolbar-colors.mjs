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
  for (let y = 790; y < 900; y += 2) {
    const d = ctx.getImageData(600, y, 1, 1).data;
    rows.push(`${y}: ${d[0]},${d[1]},${d[2]}`);
  }
  const cols = [];
  for (let x = 500; x < 940; x += 10) {
    const d = ctx.getImageData(x, 840, 1, 1).data;
    cols.push(`${x}: ${d[0]},${d[1]},${d[2]}`);
  }
  return { rows, cols };
});
console.log(result.rows.join('\n'));
console.log('--- row 840 ---');
console.log(result.cols.join('\n'));
await browser.close();
