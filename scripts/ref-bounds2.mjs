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
  const [a, b] = await Promise.all([load(refSrc), load(appSrc)]);
  const ctxOf = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x; };
  const ra = ctxOf(a), rb = ctxOf(b);
  const runs = (ctx, y, x0, x1, classify) => {
    const res = [];
    let start = x0, last = null;
    for (let x = x0; x <= x1; x++) {
      const c = classify(ctx.getImageData(x, y, 1, 1).data);
      if (c !== last) {
        if (last && x - start >= 1) res.push(`${last}:${start}-${x - 1}`);
        last = c; start = x;
      }
    }
    if (last) res.push(`${last}:${start}-${x1}`);
    return res;
  };
  const white = (d) => (d[0] > 250 && d[1] > 250 && d[2] > 250) ? 'white' : ((d[0] > 225 && d[1] > 225) ? 'stage' : 'other');
  const sample = (ctx, pts) => pts.map(([x, y]) => {
    const d = ctx.getImageData(x, y, 1, 1).data;
    return `${x},${y}=${d[0]},${d[1]},${d[2]}`;
  });
  const res = {
    topRef: runs(ra, 30, 1050, 1220, white),
    topApp: runs(rb, 30, 1050, 1220, white),
    railHeaderRef: runs(ra, 30, 1210, 1440, white),
    railHeaderApp: runs(rb, 30, 1210, 1440, white),
    // gray extents of zoom pill and more button at their mid row
    toolRef: runs(ra, 80, 1210, 1440, (d) => (Math.max(...d.slice(0, 3)) - Math.min(...d.slice(0, 3)) > 25) ? 'color' : d[0] > 252 ? 'white' : d[0] > 243 ? 'offwhite' : d[0] > 233 ? 'light' : d[0] > 200 ? 'grey' : 'dark'),
    toolApp: runs(rb, 80, 1210, 1440, (d) => (Math.max(...d.slice(0, 3)) - Math.min(...d.slice(0, 3)) > 25) ? 'color' : d[0] > 252 ? 'white' : d[0] > 243 ? 'offwhite' : d[0] > 233 ? 'light' : d[0] > 200 ? 'grey' : 'dark'),
    colors: {
      ref: sample(ra, [[1250, 80], [1290, 270], [1260, 275], [1300, 400], [1250, 400], [1260, 180], [1300, 135], [720, 710], [1160, 760], [720, 760], [40, 210], [100, 300], [80, 175], [150, 325], [50, 1180 - 900]]),
      app: sample(rb, [[420, 80], [470, 270], [440, 275], [480, 400], [430, 400], [440, 180], [480, 135], [720, 710], [1160, 760], [720, 760], [40, 210], [100, 300], [80, 175], [150, 325]]),
    },
  };
  // media plate bounds row 345
  res.mediaRef = runs(ra, 345, 20, 220, (d) => d[0] > 251 ? 'white' : d[0] > 240 ? 'tile' : 'dark');
  res.mediaApp = runs(rb, 345, 20, 220, (d) => d[0] > 251 ? 'white' : d[0] > 240 ? 'tile' : 'dark');
  // device card bounds and thumb bounds
  res.devRef = runs(ra, 220, 10, 230, (d) => (Math.max(...d.slice(0, 3)) - Math.min(...d.slice(0, 3)) > 18) ? 'color' : d[0] > 250 ? 'white' : d[0] > 241 ? 'card' : 'dark');
  res.devApp = runs(rb, 220, 10, 230, (d) => (Math.max(...d.slice(0, 3)) - Math.min(...d.slice(0, 3)) > 18) ? 'color' : d[0] > 250 ? 'white' : d[0] > 241 ? 'card' : 'dark');
  // preview screen and card screen colors
  res.screens = {
    ref: sample(ra, [[1300, 140], [1300, 230], [1300, 360], [1300, 460], [1260, 380], [1260, 450], [1400, 380], [1400, 450]]),
    app: sample(rb, [[1300, 140], [1300, 230], [1300, 360], [1300, 460], [1260, 380], [1260, 450], [1400, 380], [1400, 450]]),
  };
  return res;
}, { refSrc, appSrc });
console.log(JSON.stringify(out, null, 1));
await browser.close();
