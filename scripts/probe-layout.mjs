import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
const rects = await page.evaluate(() => {
  const out = {};
  for (const sel of ['.app-shell', '.workspace', '.editor-panel', '.panel-scroll', '.stage-column', '.stage-surface', '.canvas-toolbar', '.aspect-button', '.canvas-viewport']) {
    const el = document.querySelector(sel);
    if (!el) { out[sel] = null; continue; }
    const r = el.getBoundingClientRect();
    out[sel] = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  }
  out.scroll = [document.documentElement.scrollWidth, document.documentElement.scrollHeight];
  out.inner = [innerWidth, innerHeight];
  return out;
});
console.log(JSON.stringify(rects, null, 2));
await page.screenshot({ path: 'artifacts/screenshots/shots-parity/debug.png' });
await browser.close();
