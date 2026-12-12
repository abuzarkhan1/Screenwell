import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;
await page.setContent(`<html></html>`);

const result = await page.evaluate(async ({ refSrc, appSrc }) => {
  const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
  const [a, b] = await Promise.all([load(refSrc), load(appSrc)]);
  const ctxOf = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x; };
  const ra = ctxOf(a), rb = ctxOf(b);
  const classify = (d) => {
    const sat = Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]);
    if (sat > 40) return 'color';
    const v = (d[0] + d[1] + d[2]) / 3;
    if (v > 248) return 'white';
    if (v > 236) return 'tile';
    if (v > 225) return 'grey';
    return 'dark';
  };
  const scanRow = (ctx, y, x0 = 1210, x1 = 1440) => {
    const runs = [];
    let start = x0, last = null;
    for (let x = x0; x <= x1; x++) {
      const c = classify(ctx.getImageData(x, y, 1, 1).data);
      if (c !== last) {
        if (last && x - start >= 2) runs.push(`${last}:${start}-${x - 1}`);
        last = c; start = x;
      }
    }
    if (last) runs.push(`${last}:${start}-${x1}`);
    return runs;
  };
  const scanCol = (ctx, x, y0 = 0, y1 = 900) => {
    const runs = [];
    let start = y0, last = null;
    for (let y = y0; y <= y1; y++) {
      const c = classify(ctx.getImageData(x, y, 1, 1).data);
      if (c !== last) {
        if (last && y - start >= 2) runs.push(`${last}:${start}-${y - 1}`);
        last = c; start = y;
      }
    }
    if (last) runs.push(`${last}:${start}-${y1}`);
    return runs;
  };
  const rows = {
    preview: 120,
    zoom: 283,
    layouts: 320,
    card1: 400,
    cardGap: 493,
    card2: 550,
    toolbar: 840,
  };
  const out = { ref: {}, app: {} };
  for (const [name, y] of Object.entries(rows)) {
    out.ref[name] = scanRow(ra, y);
    out.app[name] = scanRow(rb, y);
  }
  out.ref.col1300 = scanCol(ra, 1300, 90, 360);
  out.app.col1300 = scanCol(rb, 1300, 90, 360);
  out.ref.col600 = scanCol(ra, 600, 340, 540);
  out.app.col600 = scanCol(rb, 600, 340, 540);
  return out;
}, { refSrc, appSrc });

console.log(JSON.stringify(result, null, 1));
await browser.close();
