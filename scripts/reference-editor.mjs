import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto('https://shots.so/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);

// Enter the editor
const start = page.getByRole('button', { name: 'Start Creating' });
if (await start.count()) {
  await start.first().click();
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: 'artifacts/reference/shots-so/01-editor-empty.png' });

const info = await page.evaluate(() => {
  const pick = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      text: (el.innerText || '').slice(0, 120),
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      bg: cs.backgroundColor,
      color: cs.color,
      font: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      radius: cs.borderRadius,
      border: cs.border,
      shadow: cs.boxShadow,
    };
  };
  const buttons = Array.from(document.querySelectorAll('button')).map(b => ({ text: b.innerText.trim().slice(0, 40), ...pick(b) }));
  return {
    title: document.title,
    url: location.href,
    body: pick(document.body),
    text: document.body.innerText.slice(0, 2500),
    buttons: buttons.slice(0, 60),
    fonts: Array.from(new Set(Array.from(document.querySelectorAll('*')).slice(0, 2000).map(e => getComputedStyle(e).fontFamily))).slice(0, 10),
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
