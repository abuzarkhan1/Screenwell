import { chromium } from 'playwright';

const out = 'artifacts/screenshots/shots-parity';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.screenshot({ path: `${out}/09-mobile-default.png` });
await page.getByRole('button', { name: 'Controls' }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/09b-mobile-controls.png` });
const state = await page.evaluate(() => {
  const panel = document.querySelector('.editor-panel');
  if (!panel) return null;
  const r = panel.getBoundingClientRect();
  return { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], open: panel.classList.contains('is-sheet-open') };
});
console.log(JSON.stringify(state));
await browser.close();
