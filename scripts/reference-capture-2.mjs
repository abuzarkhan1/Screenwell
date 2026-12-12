import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('https://shots.so/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);
await page.getByRole('button', { name: 'Start Creating' }).first().click().catch(() => {});
await page.waitForTimeout(2200);

const out = 'artifacts/reference/shots-so';
const forceClick = async (label) => {
  const button = page.locator('button', { hasText: label }).first();
  if (await button.count()) {
    await button.click({ force: true, timeout: 5000 }).catch(async () => {
      await button.dispatchEvent('click');
    });
    await page.waitForTimeout(900);
    return true;
  }
  return false;
};

await forceClick('Presets');
await page.screenshot({ path: `${out}/04-presets.png` });

// Open export with a dispatched click if a pointer click is intercepted.
const exportButton = page.getByRole('button', { name: 'Export', exact: true }).first();
await exportButton.dispatchEvent('click');
await page.waitForTimeout(1200);
await page.screenshot({ path: `${out}/06-export.png` });

const text = await page.evaluate(() => document.body.innerText.slice(0, 1800));
console.log(text);
await browser.close();
