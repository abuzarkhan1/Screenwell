import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';

const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent('<html></html>');

const out = await page.evaluate(async ({ refSrc, appSrc }) => {
  const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
  const [refImg, appImg] = await Promise.all([load(refSrc), load(appSrc)]);
  const ctxOf = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x; };
  const ctxs = { ref: ctxOf(refImg), app: ctxOf(appImg) };

  const scan = (ctx, x0, x1, y0, y1, threshold = 249) => {
    const rows = [];
    for (let y = y0; y <= y1; y++) {
      let count = 0, minX = 1e9, maxX = -1;
      for (let x = x0; x <= x1; x++) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        if (Math.min(d[0], d[1], d[2]) < threshold) { count++; if (x < minX) minX = x; if (x > maxX) maxX = x; }
      }
      rows.push({ y, count, minX, maxX });
    }
    const blocks = [];
    let start = null;
    for (const r of rows) {
      if (r.count > 0 && start === null) start = r;
      if ((r.count === 0 || r.y === y1) && start !== null) {
        blocks.push({ top: start.y, bottom: r.count === 0 ? r.y - 1 : r.y, minX: Math.min(...rows.filter(q => q.y >= start.y && q.y <= (r.count === 0 ? r.y - 1 : r.y)).map(q => q.minX)), maxX: Math.max(...rows.filter(q => q.y >= start.y && q.y <= (r.count === 0 ? r.y - 1 : r.y)).map(q => q.maxX)) });
        start = null;
      }
    }
    return blocks;
  };

  const runsAt = (ctx, y, x0, x1, threshold = 249) => {
    const runs = [];
    let s = null, lastInk = null;
    for (let x = x0; x <= x1; x++) {
      const d = ctx.getImageData(x, y, 1, 1).data;
      const isInk = Math.min(d[0], d[1], d[2]) < threshold;
      if (isInk && s === null) s = x;
      if (!isInk && s !== null) { runs.push([s, x - 1]); s = null; }
    }
    if (s !== null) runs.push([s, x1]);
    return runs;
  };

  const sampleRow = (ctx, y, x0, x1) => runsAt(ctx, y, x0, x1);

  const result = {};
  for (const [name, ctx] of Object.entries(ctxs)) {
    result[name] = {
      panel: scan(ctx, 6, 226, 6, 893),
      rail: scan(ctx, 1214, 1438, 6, 893),
    };
    // horizontal runs at a few meaningful rows
    result[name].panelRows = {
      tabs: sampleRow(ctx, 80, 6, 226, 252),
      presetsMid: sampleRow(ctx, 133, 6, 226),
      deviceMid: sampleRow(ctx, 216, 6, 226),
      mediaMid: sampleRow(ctx, 340, 6, 226),
      styleMid: sampleRow(ctx, 470, 6, 226),
    };
    result[name].railRows = {
      header: sampleRow(ctx, 30, 1214, 1438, 252),
      tools: sampleRow(ctx, 84, 1214, 1438),
      preview: sampleRow(ctx, 182, 1214, 1438),
      zoom: sampleRow(ctx, 283, 1214, 1438),
      cards: sampleRow(ctx, 350, 1214, 1438),
    };
  }
  return result;
}, { refSrc, appSrc });

const fmt = (blocks) => blocks.map(b => `y${b.top}-${b.bottom} h${b.bottom - b.top + 1} x${b.minX}-${b.maxX}`).join('\n');
for (const name of ['ref', 'app']) {
  console.log(`===== ${name.toUpperCase()} PANEL =====`);
  console.log(fmt(out[name].panel));
  console.log(`--- panel rows ---`);
  for (const [k, v] of Object.entries(out[name].panelRows)) console.log(k, JSON.stringify(v));
  console.log(`===== ${name.toUpperCase()} RAIL =====`);
  console.log(fmt(out[name].rail));
  console.log(`--- rail rows ---`);
  for (const [k, v] of Object.entries(out[name].railRows)) console.log(k, JSON.stringify(v));
}
await browser.close();
