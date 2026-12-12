import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto('https://shots.so/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
await page.screenshot({ path: 'artifacts/reference/shots-so/00-home.png' });
const info = await page.evaluate(() => ({
  title: document.title,
  url: location.href,
  text: document.body.innerText.slice(0, 4000),
  links: Array.from(document.querySelectorAll('a')).map(a => ({ href: a.href, text: a.innerText.trim().slice(0, 80) })).slice(0, 80),
  buttons: Array.from(document.querySelectorAll('button')).map(b => b.innerText.trim().slice(0, 80)).slice(0, 80),
}));
console.log(JSON.stringify(info, null, 2));
await browser.close();
