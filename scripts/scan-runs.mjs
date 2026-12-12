import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

async function scan(src, cols, rows) {
  await page.setContent(`<html><body style="margin:0"><img id="img" src="${src}" style="display:none"></body></html>`);
  await page.waitForFunction(() => document.querySelector('#img')?.complete);
  await page.waitForTimeout(200);
  return page.evaluate(({ cols, rows }) => {
    const img = document.querySelector('#img');
    const canvas = document.createElement('canvas');
    canvas.width = 1440; canvas.height = 900;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const cache = new Map();
    const get = (x, y) => {
      const key = x + ':' + y;
      if (cache.has(key)) return cache.get(key);
      const d = ctx.getImageData(x, y, 1, 1).data;
      const value = [d[0], d[1], d[2]];
      cache.set(key, value);
      return value;
    };
    const classify = (x, y) => {
      const [r, g, b] = get(x, y);
      if (r > 250 && g > 250 && b > 250) return 'white';
      if (Math.abs(r - 244) < 4 && Math.abs(g - 244) < 4 && Math.abs(b - 244) < 4) return 'tile';
      if (Math.abs(r - 235) < 3 && Math.abs(g - 235) < 3 && Math.abs(b - 235) < 3) return 'screen';
      if (Math.abs(r - 230) < 3 && Math.abs(g - 230) < 3 && Math.abs(b - 230) < 3) return 'stage';
      if (Math.abs(r - 236) < 4 && Math.abs(g - 236) < 4 && Math.abs(b - 236) < 4) return 'grey';
      if (r > 245 && g > 245 && b > 245) return 'nearwhite';
      if (r > g + 25 && r > b - 10) return 'gradient';
      return 'other';
    };
    const out = [];
    for (const x of cols) {
      const runs = [];
      let last = null;
      let start = 0;
      for (let y = 0; y <= 900; y++) {
        const c = y === 900 ? '__end__' : classify(x, y);
        if (c !== last) {
          if (last && y - start >= 3) runs.push({ color: last, start, end: y - 1, len: y - start });
          last = c;
          start = y;
        }
      }
      out.push({ x, runs });
    }
    const horizontal = [];
    for (const y of rows) {
      const runs = [];
      let last = null;
      let start = 0;
      for (let x = 0; x <= 1440; x++) {
        const c = x === 1440 ? '__end__' : classify(x, y);
        if (c !== last) {
          if (last && x - start >= 3) runs.push({ color: last, start, end: x - 1, len: x - start });
          last = c;
          start = x;
        }
      }
      horizontal.push({ y, runs });
    }
    return { out, horizontal };
  }, { cols, rows });
}

const cols = [120, 1254, 720];
const rows = [400, 30, 120, 845];
console.log('REF', JSON.stringify(await scan(refSrc, cols, rows), null, 1));
console.log('APP', JSON.stringify(await scan(appSrc, cols, rows), null, 1));
await browser.close();
