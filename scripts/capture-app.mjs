import { chromium } from 'playwright';

const out = 'artifacts/screenshots/shots-parity';
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();

let loaded = false;
for (let attempt = 0; attempt < 30 && !loaded; attempt += 1) {
  try {
    await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded', timeout: 5000 });
    loaded = true;
  } catch {
    await page.waitForTimeout(1000);
  }
}
if (!loaded) throw new Error('Dev server did not become reachable.');
await page.waitForTimeout(2500);

const shot = async (name) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('captured', name);
};

await shot('01-editor-empty');

// Import an image through the hidden file input.
await page.locator('input[aria-label="Select a media file"]').setInputFiles('artifacts/screenshots/31-starter-template-library.png');
await page.waitForTimeout(1800);
await shot('02-image-imported');

// Convert it into a device frame and evidence the style previews.
await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone');
await page.waitForTimeout(1200);
await shot('02b-device-frame');
await page.locator('.frame-style-grid').scrollIntoViewIfNeeded();
await page.waitForTimeout(300);
await page.locator('.editor-panel').screenshot({ path: `${out}/02c-frame-styles.png` });
await page.locator('.panel-scroll').evaluate((el) => { el.scrollTop = 0 });

// Zoom menu from the top-right stage tools.
await page.getByRole('button', { name: 'Zoom', exact: true }).click();
await shot('05b-zoom-menu');
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Zoom', exact: true }).click();

// Tilt popover on the selected device.
await page.getByRole('button', { name: 'Tilt', exact: true }).click();
await shot('05c-tilt-menu');
await page.getByRole('button', { name: 'Tilt', exact: true }).click();

// Text tab
await page.getByRole('tab', { name: 'Text' }).click();
await shot('03-text-tab');

// Slide tab
await page.getByRole('tab', { name: '1 Slide' }).click();
await shot('04-slide-tab');

// Back to mockup, open aspect menu
await page.getByRole('tab', { name: 'Mockup' }).click();
await page.locator('.aspect-button').click();
await shot('05-aspect-menu');
await page.keyboard.press('Escape');
await page.locator('.aspect-button').click();

// Export dialog
await page.getByRole('button', { name: 'Export', exact: true }).click();
await shot('06-export-dialog');
await page.getByRole('button', { name: 'Close export' }).click();

// Projects dialog
await page.getByRole('button', { name: 'Projects', exact: true }).click();
await shot('07-projects-dialog');
await page.getByRole('button', { name: 'Close projects' }).click();

// 1024 viewport
await page.setViewportSize({ width: 1024, height: 768 });
await shot('08-1024');
await page.setViewportSize({ width: 1440, height: 900 });

// Dump layout metrics of the shell for the gap analysis
const metrics = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { sel, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], background: cs.backgroundColor, radius: cs.borderRadius, font: cs.fontFamily, fontSize: cs.fontSize };
  };
  return {
    viewport: [innerWidth, innerHeight],
    shell: pick('.app-shell'),
    topbar: pick('.topbar'),
    pill: pick('.pill'),
    tabs: pick('.widget-tabs'),
    panel: pick('.editor-panel'),
    stage: pick('.stage-column'),
    toolbar: pick('.canvas-toolbar'),
    canvas: pick('.canvas-viewport'),
  };
});
console.log(JSON.stringify(metrics, null, 2));
await browser.close();
