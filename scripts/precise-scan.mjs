import { chromium } from 'playwright';
import { readFileSync } from 'fs';

const files = {
  ref: 'artifacts/reference/shots-so/01-editor-empty.png',
  app: 'artifacts/screenshots/shots-parity/01-editor-empty.png',
};

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
await page.setContent('<html></html>');

const result = await page.evaluate(async (files) => {
  const load = (src) =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = src;
    });
  const out = {};
  for (const [name, b64] of Object.entries(files)) {
    const img = await load('data:image/png;base64,' + b64);
    const canvas = document.createElement('canvas');
    canvas.width = 1440;
    canvas.height = 900;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const px = (x, y) => {
      const d = ctx.getImageData(x, y, 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const colRuns = (x, y0, y1, pred) => {
      const runs = [];
      let start = null;
      for (let y = y0; y <= y1; y += 1) {
        const hit = pred(...px(x, y));
        if (hit && start === null) start = y;
        if (!hit && start !== null) {
          runs.push([start, y - 1]);
          start = null;
        }
      }
      if (start !== null) runs.push([start, y1]);
      return runs;
    };
    const rowRuns = (y, x0, x1, pred) => {
      const runs = [];
      let start = null;
      for (let x = x0; x <= x1; x += 1) {
        const hit = pred(...px(x, y));
        if (hit && start === null) start = x;
        if (!hit && start !== null) {
          runs.push([start, x - 1]);
          start = null;
        }
      }
      if (start !== null) runs.push([start, x1]);
      return runs;
    };
    const nonWhite = (r, g, b) => r < 250 || g < 250 || b < 250;
    const dark = (r, g, b) => r < 120 && g < 120 && b < 120;
    // rail tool pills: columns containing any non-white in y64..101
    const toolCols = rowRuns(82, 1216, 1432, (...c) => nonWhite(...c));
    // vertical extent of zoom pill at x1230 (fill), and tilt at x1330
    out[name] = {
      savePillRow: rowRuns(28, 6, 260, (r, g, b) => r < 250 || g < 250 || b < 250),
      savePillCol: colRuns(60, 6, 50, (r, g, b) => r < 250 || g < 250 || b < 250),
      toolCols,
      zoomCol: colRuns(1232, 58, 105, (...c) => nonWhite(...c)),
      tiltCol: colRuns(1334, 58, 105, (...c) => nonWhite(...c)),
      moreCol: colRuns(1418, 58, 105, (...c) => nonWhite(...c)),
      zoomTextInk: rowRuns(82, 1238, 1300, dark),
      previewCol: colRuns(1240, 100, 270, (r, g, b) => r < 245 || g < 245 || b < 245),
      previewScreenRow: rowRuns(180, 1230, 1420, (r, g, b) => r < 225 || g < 225 || b < 225),
      zoomRow: colRuns(1320, 255, 312, (r, g, b) => r < 245 || g < 245 || b < 245),
      zoomWhite: rowRuns(282, 1220, 1425, (r, g, b) => r > 248 && g > 248 && b > 248),
      zoomSegCol: colRuns(1236, 258, 310, (r, g, b) => r > 248 && g > 248 && b > 248),
      layoutsInk: rowRuns(318, 1216, 1300, (r, g, b) => r < 160),
      layoutsInkCol: colRuns(1234, 306, 332, (r, g, b) => r < 160),
      card1Col: colRuns(1230, 325, 500, (r, g, b) => r < 245 || g < 245 || b < 245),
      card1RingRow: rowRuns(340, 1216, 1434, dark),
      card1ScreenRow: rowRuns(380, 1216, 1434, (r, g, b) => r < 240 || g < 240 || b < 240),
      card1ScreenCol: colRuns(1324, 330, 500, (r, g, b) => r < 240 || g < 240 || b < 240),
      toolbarCols: rowRuns(850, 530, 910, (...c) => nonWhite(...c)),
      toolbarRow: colRuns(575, 812, 890, (...c) => nonWhite(...c)),
      panelHeadings: [
        ['Device', 166, 192],
        ['Media', 262, 292],
        ['Style', 410, 442],
        ['Border', 686, 720],
        ['Shadow', 836, 876],
      ].map(([label, y0, y1]) => [label, colRuns(30, y0, y1, (r, g, b) => r < 190)]),
    };
  }
  return out;
}, Object.fromEntries(Object.entries(files).map(([k, v]) => [k, readFileSync(v).toString('base64')])));

console.log(JSON.stringify(result, null, 1));
await browser.close();
