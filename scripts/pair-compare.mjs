import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const REF = 'artifacts/reference/shots-so/01-editor-empty.png';
const APP = 'artifacts/screenshots/shots-parity/01-editor-empty.png';
const refSrc = `data:image/png;base64,${(await readFile(REF)).toString('base64')}`;
const appSrc = `data:image/png;base64,${(await readFile(APP)).toString('base64')}`;

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.setContent(`<html><body style="margin:0"></body></html>`);

async function regionStats() {
  return page.evaluate(async ({ refSrc, appSrc }) => {
    const load = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = src; });
    const [a, b] = await Promise.all([load(refSrc), load(appSrc)]);
    const mk = (img) => { const c = document.createElement('canvas'); c.width = 1440; c.height = 900; c.getContext('2d').drawImage(img, 0, 0); return c.getContext('2d'); };
    const ra = mk(a), rb = mk(b);
    const regions = {
      topbar: [0, 0, 1440, 55],
      tabs: [0, 50, 230, 110],
      leftPanel: [0, 110, 230, 790],
      stageTop: [240, 60, 980, 200],
      stageMid: [240, 280, 980, 380],
      stageBottom: [240, 660, 980, 240],
      toolbar: [520, 800, 400, 100],
      railHeader: [1220, 0, 220, 70],
      railTools: [1230, 65, 205, 100],
      railCards: [1220, 300, 220, 600],
      emptyCard: [340, 150, 760, 570],
    };
    const out = {};
    for (const [name, [x, y, w, h]] of Object.entries(regions)) {
      const da = ra.getImageData(x, y, w, h).data;
      const db = rb.getImageData(x, y, w, h).data;
      let sum = 0, n = 0;
      for (let i = 0; i < da.length; i += 4) {
        sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
        n += 3;
      }
      out[name] = +(sum / n).toFixed(2);
    }
    return out;
  }, { refSrc, appSrc });
}

async function profile() {
  return page.evaluate(async ({ appSrc }) => {
    const img = new Image();
    await new Promise((res) => { img.onload = res; img.src = appSrc; });
    const c = document.createElement('canvas'); c.width = 1440; c.height = 900;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const rows = [];
    for (let y = 120; y < 728; y++) {
      let count = 0;
      for (let x = 360; x < 1080; x++) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        if (d[0] < 190 && d[1] < 190 && d[2] < 190) count++;
      }
      if (count > 3) rows.push(y);
    }
    const groups = [];
    let start = null, prev = null;
    for (const y of rows) {
      if (start === null) { start = y; prev = y; continue; }
      if (y - prev > 4) { groups.push([start, prev]); start = y; }
      prev = y;
    }
    if (start !== null) groups.push([start, prev]);
    const cols = [];
    for (const [top, bottom] of groups) {
      let minX = 9999, maxX = 0;
      for (let y = top; y <= bottom; y++) {
        for (let x = 360; x < 1080; x++) {
          const d = ctx.getImageData(x, y, 1, 1).data;
          if (d[0] < 190 && d[1] < 190 && d[2] < 190) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
        }
      }
      cols.push({ top, bottom, minX, maxX });
    }
    return cols;
  }, { appSrc });
}

console.log('REGION DIFF');
console.log(JSON.stringify(await regionStats(), null, 1));
console.log('APP EMPTY INK ROWS');
console.log(JSON.stringify(await profile(), null, 1));

async function pair(name, x, y, w, h, scale = 3) {
  await page.setContent(`<html><body style="margin:0;background:#111">
    <div style="display:flex;gap:8px;padding:8px;background:#111">
      <div style="width:${w * scale}px;height:${h * scale}px;overflow:hidden;position:relative">
        <img src="${refSrc}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
      </div>
      <div style="width:${w * scale}px;height:${h * scale}px;overflow:hidden;position:relative">
        <img src="${appSrc}" style="position:absolute;left:${-x * scale}px;top:${-y * scale}px;width:${1440 * scale}px;height:${900 * scale}px;image-rendering:pixelated">
      </div>
    </div></body></html>`);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `artifacts/reference/shots-so/crops/pair-${name}.png`, clip: { x: 0, y: 0, width: w * scale * 2 + 24, height: h * scale + 16 } });
}

await pair('empty', 600, 320, 260, 220, 3);
await pair('topright', 1060, 0, 380, 110, 3);
await pair('toolbar', 520, 800, 420, 90, 3);
await pair('lefttop', 0, 0, 235, 420, 2.6);
await pair('railcards', 1215, 60, 225, 500, 2.6);
await browser.close();
