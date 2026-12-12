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
  const ctxOf = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x; };
  const dataOf = (ctx) => ctx.getImageData(0, 0, 1440, 900).data;
  const refD = dataOf(ctxOf(refImg));
  const appD = dataOf(ctxOf(appImg));
  const px = (d, x, y) => { const i = (y * 1440 + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };

  // Row profile inside a region: count pixels that are not (near) white and not the stage grey.
  const regionBlocks = (d, x0, x1, y0, y1, isInk) => {
    const rows = [];
    for (let y = y0; y <= y1; y++) {
      let n = 0, minX = 1e9, maxX = -1, sum = [0, 0, 0];
      for (let x = x0; x <= x1; x++) {
        const c = px(d, x, y);
        if (isInk(c)) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2]; }
      }
      rows.push(n ? { n, minX, maxX, avg: sum.map((v) => Math.round(v / n)) } : null);
    }
    const blocks = [];
    let start = -1;
    for (let i = 0; i <= rows.length; i++) {
      const on = rows[i] && rows[i].n > 1;
      if (on && start < 0) start = i;
      if (!on && start >= 0) {
        let minX = 1e9, maxX = -1, n = 0, sum = [0, 0, 0];
        for (let j = start; j < i; j++) { const r = rows[j]; if (!r) continue; minX = Math.min(minX, r.minX); maxX = Math.max(maxX, r.maxX); n += r.n; sum[0] += r.avg[0] * r.n; sum[1] += r.avg[1] * r.n; sum[2] += r.avg[2] * r.n; }
        blocks.push({ y: y0 + start, y2: y0 + i - 1, minX, maxX, avg: sum.map((v) => Math.round(v / n)) });
        start = -1;
      }
    }
    return blocks;
  };

  const nonWhite = (c) => !(c[0] > 250 && c[1] > 250 && c[2] > 250);
  const panelRegion = [8, 224, 8, 892];
  const res = {
    refPanel: regionBlocks(refD, ...panelRegion, nonWhite),
    appPanel: regionBlocks(appD, ...panelRegion, nonWhite),
  };

  // Row runs inside the tab capsule (x 11..216) at a few y values, and inside device row / media tile
  const runs = (d, y, x0, x1, cls) => {
    const out = []; let start = x0, last = null;
    for (let x = x0; x <= x1; x++) {
      const c = cls(px(d, x, y));
      if (c !== last) { if (last !== null) out.push(`${last}:${start}-${x - 1}`); last = c; start = x; }
    }
    if (last !== null) out.push(`${last}:${start}-${x1}`);
    return out;
  };
  const grayCls = (c) => (c[0] > 250 && c[1] > 250) ? 'w' : (Math.max(...c) - Math.min(...c) > 20) ? 'color' : c[0] > 240 ? 'g240' : c[0] > 230 ? 'g230' : c[0] > 200 ? 'g200' : c[0] > 120 ? 'g120' : 'dark';
  res.tabMidRef = runs(refD, 80, 8, 224, grayCls);
  res.tabMidApp = runs(appD, 80, 8, 224, grayCls);
  res.deviceRowRef = runs(refD, 200, 8, 224, grayCls);
  res.deviceRowApp = runs(appD, 200, 8, 224, grayCls);
  res.mediaTileRef = runs(refD, 350, 8, 224, grayCls);
  res.mediaTileApp = runs(appD, 350, 8, 224, grayCls);

  // sample colors in panel
  const pts = [[30, 130], [100, 130], [30, 190], [50, 195], [120, 190], [30, 280], [100, 300], [30, 350], [60, 350], [30, 430], [200, 430], [30, 880]];
  res.samples = {
    ref: pts.map(([x, y]) => `${x},${y}=${px(refD, x, y).join(',')}`),
    app: pts.map(([x, y]) => `${x},${y}=${px(appD, x, y).join(',')}`),
  };
  return res;
}, { refSrc, appSrc });

console.log(JSON.stringify(out, null, 1));
await browser.close();
