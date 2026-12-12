import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);

const geometry = await page.evaluate(() => {
  const rect = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)];
  };
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  return {
    presets: rect(q('.setup-presets')),
    headings: qa('.setup-section h3').map((el) => [el.textContent, ...rect(el)]),
    device: rect(q('.setup-device')),
    media: rect(q('.setup-media')),
    styleArts: qa('.setup-style-art').map(rect),
    styleGrid: rect(q('.setup-style-grid')),
    borderCards: qa('.setup-border-option').map(rect),
    radius: rect(q('.setup-radius')),
    shadowCards: qa('.setup-shadow-option').map(rect),
    shadowTitle: rect(q('.setup-section-head')),
    toolbar: rect(q('.canvas-toolbar')),
    toolbarChildren: qa('.canvas-toolbar > *').map((el) => [el.className || el.tagName, ...rect(el)]),
    rail: rect(q('.stage-rail')),
    railHeader: rect(q('.rail-header')),
    railGroup: rect(q('.rail-head-group')),
    railMark: rect(q('.rail-mark')),
    railExport: rect(q('.rail-export-button')),
    railTools: rect(q('.rail-tools')),
    preview: rect(q('.rail-preview-canvas')),
    previewScreen: rect(q('.rail-preview-screen')),
    zoomRow: rect(q('.rail-zoom-row')),
    layoutsHeading: rect(q('.rail-layouts h2')),
    layoutCards: qa('.rail-layout-card').slice(0, 4).map(rect),
    layoutScreens: qa('.rail-layout-screen').slice(0, 4).map(rect),
    topbar: rect(q('.topbar')),
    tools: rect(q('.topbar-tools')),
    cluster: rect(q('.tool-cluster')),
    projects: rect(q('.projects-button')),
    save: rect(q('.app-menu-button')),
    newShot: rect(q('.navbar-new-shot-button')),
    tabs: rect(q('.widget-tabs')),
    tabChildren: qa('.widget-tab').map(rect),
    empty: rect(q('.empty-artwork')),
    emptyTitle: rect(q('.empty-artwork-title')),
    emptyCopy: rect(q('.empty-artwork-copy')),
    emptyMark: rect(q('.empty-artwork-mark')),
    emptyPlus: rect(q('.empty-mark-plus')),
    previewButton: rect(q('.stage-preview-button')),
  };
});
console.log(JSON.stringify(geometry, null, 1));
await browser.close();
