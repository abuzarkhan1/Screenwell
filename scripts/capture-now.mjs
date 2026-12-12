import { chromium } from 'playwright';

const out = 'artifacts/screenshots/shots-parity';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/01-editor-empty.png` });

const measure = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], bg: cs.backgroundColor, radius: cs.borderRadius, font: cs.fontSize, color: cs.color };
  };
  return {
    body: pick('body'),
    panel: pick('.editor-panel'),
    tabs: pick('.widget-tabs'),
    rail: pick('.stage-rail'),
    stage: pick('.stage-column'),
    surface: pick('.stage-surface'),
    toolbar: pick('.canvas-toolbar'),
    empty: pick('.empty-artwork'),
    status: pick('.canvas-status'),
    topLeft: pick('.app-menu-button'),
    newShot: pick('.navbar-new-shot-button'),
    railHeader: pick('.rail-header'),
  };
});
console.log(JSON.stringify(measure, null, 1));
await browser.close();
