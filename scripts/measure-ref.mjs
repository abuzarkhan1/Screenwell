import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('file://' + process.cwd() + '/artifacts/reference/shots-so/01-editor-empty.png');
const data = await page.evaluate(async () => {
  const img = document.querySelector('img');
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  const at = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3);
  const row = (y, step = 1) => {
    const out = [];
    let prev = '';
    for (let x = 0; x < 1440; x += step) {
      const p = at(x, y).join(',');
      if (p !== prev) { out.push([x, p]); prev = p; }
    }
    return out;
  };
  const col = (x, step = 1) => {
    const out = [];
    let prev = '';
    for (let y = 0; y < 900; y += step) {
      const p = at(x, y).join(',');
      if (p !== prev) { out.push([y, p]); prev = p; }
    }
    return out;
  };
  return {
    size: [img.naturalWidth, img.naturalHeight],
    row300: row(300).slice(0, 40),
    row80: row(80, 40),
    col150: col(150),
    col1300: col(1300),
    col700: col(700),
    samples: {
      artboard: [at(250, 80), at(700, 80), at(1190, 80), at(250, 780), at(700, 780), at(1190, 780)],
      screen: [at(700, 200), at(400, 400)],
      bg: [at(5, 400)],
    },
  };
});
console.log(JSON.stringify(data, null, 1));
await browser.close();
