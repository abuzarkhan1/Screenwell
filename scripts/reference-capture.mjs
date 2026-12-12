import { chromium } from 'playwright';
import fs from 'node:fs';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto('https://shots.so/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);
const start = page.getByRole('button', { name: 'Start Creating' });
if (await start.count()) { await start.first().click(); await page.waitForTimeout(2500); }

const out = 'artifacts/reference/shots-so';
const shot = async (name, fullPage = false) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${name}.png`, fullPage });
  console.log('captured', name);
};

// Helper: click first visible button whose text equals/contains label
const clickText = async (label, { contains = false } = {}) => {
  const buttons = page.locator('button, [role="button"]');
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    const b = buttons.nth(i);
    if (!(await b.isVisible())) continue;
    const t = (await b.innerText().catch(() => ''))?.trim() || '';
    if (contains ? t.includes(label) : t === label) {
      await b.click({ timeout: 5000 }).catch(e => console.log('click failed', label, e.message.split('\n')[0]));
      await page.waitForTimeout(900);
      return true;
    }
  }
  console.log('not found:', label);
  return false;
};

await shot('01-editor-empty');

// Design tokens
const tokens = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      sel, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      background: cs.backgroundColor, color: cs.color, font: cs.fontFamily, fontSize: cs.fontSize,
      fontWeight: cs.fontWeight, radius: cs.borderRadius, border: cs.border, shadow: cs.boxShadow,
      padding: cs.padding, gap: cs.gap,
    };
  };
  return {
    viewport: [innerWidth, innerHeight],
    dpr: devicePixelRatio,
    title: document.title,
    body: pick('body'),
    canvasArea: pick('canvas, .canvas-container, [class*="canvas"]'),
    panel: pick('[class*="panel"]'),
    buttons: ['.navbar-new-shot-button', '.widget-simple-button', '.panel-switch-button', '.bg-panel-dim'].map(pick),
    fonts: Array.from(new Set(Array.from(document.querySelectorAll('h1,h2,h3,p,button,span')).slice(0, 400).map(e => getComputedStyle(e).fontFamily))),
    cssVars: (() => {
      const cs = getComputedStyle(document.documentElement);
      const vars = {};
      for (let i = 0; i < cs.length; i++) {
        const name = cs[i];
        if (name.startsWith('--')) vars[name] = cs.getPropertyValue(name).trim();
      }
      return vars;
    })(),
  };
});
fs.writeFileSync(`${out}/design-tokens.json`, JSON.stringify(tokens, null, 2));

// Text tab
await clickText('Text');
await shot('02-text-tab');
await clickText('Mockup');

// Slide tab
await clickText('1 Slide');
await shot('03-slide-tab');
await clickText('Mockup');

// Presets
await clickText('Presets');
await shot('04-presets');
await clickText('Presets');

// Scroll left panel to bottom
const panel = page.locator('[class*="panel"]').first();
await page.mouse.move(120, 500);
await page.mouse.wheel(0, 600);
await shot('05-mockup-scrolled');
await page.mouse.wheel(0, -900);

// Export
await clickText('Export');
await shot('06-export');
await page.keyboard.press('Escape');
await page.waitForTimeout(500);

// Size menu
await clickText('4:3');
await shot('07-size-menu');
await page.keyboard.press('Escape');
await page.waitForTimeout(400);

// Animate
await clickText('Animate');
await shot('08-animate');
await page.waitForTimeout(500);

// Zoom / Tilt
await clickText('Zoom');
await shot('09-zoom-panel');
await clickText('Tilt');
await shot('10-tilt-panel');

// Import media if there is a file input
const fileInputs = await page.locator('input[type=file]').count();
console.log('file inputs:', fileInputs);
if (fileInputs) {
  await page.locator('input[type=file]').first().setInputFiles('artifacts/screenshots/31-starter-template-library.png');
  await page.waitForTimeout(2500);
  await shot('11-media-imported');
  // select device on canvas
  const canvas = page.locator('canvas').first();
  if (await canvas.count()) {
    const box = await canvas.boundingBox();
    if (box) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await shot('12-canvas-selected'); }
  }
}

// Mobile-ish narrow viewport capture
await page.setViewportSize({ width: 1024, height: 768 });
await shot('13-narrow-1024');
await page.setViewportSize({ width: 1440, height: 900 });

await browser.close();
