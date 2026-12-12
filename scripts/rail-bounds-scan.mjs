import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;
await page.setContent('<html></html>');

const out = await page.evaluate(async ({ refSrc, appSrc }) => {
  const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
  const [a, b] = await Promise.all([load(refSrc), load(appSrc)]);
  const ctxOf = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x; };
  const ra = ctxOf(a), rb = ctxOf(b);
  const cls = (d) => {
    const sat = Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]);
    if (sat > 30) return 'color';
    const v = (d[0] + d[1] + d[2]) / 3;
    if (v > 249) return 'white';
    if (v > 240) return 'offwhite';
    if (v > 228) return 'stage';
    if (v > 213) return 'grey';
    return 'dark';
  };
  const scanRow = (ctx, y, x0, x1) => {
    const runs = [];
    let start = x0, last = null;
    for (let x = x0; x <= x1; x++) {
      const c = cls(ctx.getImageData(x, y, 1, 1).data);
      if (c !== last) {
        if (last && x - start >= 2) runs.push(`${last}:${start}-${x - 1}`);
        last = c; start = x;
      }
    }
    if (last) runs.push(`${last}:${start}-${x1}`);
    return runs;
  };
  const rows = [20, 40, 80, 300, 500, 700, 860];
  const res = { ref: {}, app: {} };
  for (const y of rows) {
    res.ref[`y${y}`] = scanRow(ra, y, 1180, 1440);
    res.app[`y${y}`] = scanRow(rb, y, 1180, 1440);
  }
  for (const y of [20, 40, 500, 700]) {
    res.ref[`left${y}`] = scanRow(ra, y, 0, 260);
    res.app[`left${y}`] = scanRow(rb, y, 0, 260);
  }
  // exact color samples
  const samples = {};
  for (const [name, ctx] of [['ref', ra], ['app', rb]]) {
    samples[name] = {
      railBg: [...ctx.getImageData(1218, 500, 1, 1).data].slice(0, 3),
      panelBg: [...ctx.getImageData(210, 500, 1, 1).data].slice(0, 3),
      previewEdge: [...ctx.getImageData(1230, 120, 1, 1).data].slice(0, 3),
      stageBg: [...ctx.getImageData(1205, 60, 1, 1).data].slice(0, 3),
      toolbarBg: [...ctx.getImageData(560, 840, 1, 1).data].slice(0, 3),
    };
  }
  res.samples = samples;
  return res;
}, { refSrc, appSrc });
console.log(JSON.stringify(out, null, 1));
await browser.close();
