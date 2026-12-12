import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto('https://shots.so/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);
const start = page.getByRole('button', { name: 'Start Creating' });
if (await start.count()) {
  await start.first().click();
  await page.waitForTimeout(2500);
}
await page.screenshot({ path: 'artifacts/reference/shots-so/01-editor-empty.png' });

const outline = await page.evaluate(() => {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const els = Array.from(document.querySelectorAll('button, [role="button"], [role="tab"], input, select, textarea, a'));
  return els.filter(visible).map(el => {
    const r = el.getBoundingClientRect();
    return {
      tag: el.tagName,
      role: el.getAttribute('role') || '',
      text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      aria: el.getAttribute('aria-label') || '',
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      cls: (el.className && typeof el.className === 'string' ? el.className : '').slice(0, 120),
    };
  });
});
console.log(JSON.stringify(outline, null, 1));

// Save DOM structure of main containers
const structure = await page.evaluate(() => {
  const walk = (el, depth) => {
    if (depth > 6) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const node = {
      tag: el.tagName.toLowerCase(),
      cls: (typeof el.className === 'string' ? el.className : '').slice(0, 100),
      rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      bg: cs.backgroundColor,
      radius: cs.borderRadius,
      children: [],
    };
    for (const c of el.children) {
      const child = walk(c, depth + 1);
      if (child) node.children.push(child);
    }
    return node;
  };
  return walk(document.body, 0);
});
console.log('STRUCTURE', JSON.stringify(structure).slice(0, 12000));
await browser.close();
