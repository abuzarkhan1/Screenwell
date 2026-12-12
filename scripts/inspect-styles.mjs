import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:4173', { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1800);

const info = await page.evaluate(() => {
  const pick = (sel, props) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const out = { rect: [r.x, r.y, r.width, r.height].map((v) => +v.toFixed(2)) };
    for (const p of props) out[p] = cs.getPropertyValue(p);
    return out;
  };
  return {
    empty: pick('.empty-artwork', ['background-color', 'border-radius', 'box-shadow', 'padding', 'gap']),
    mark: pick('.empty-artwork-mark', ['width', 'height', 'margin-bottom']),
    title: pick('.empty-artwork-title', ['font-size', 'font-weight', 'line-height', 'color', 'letter-spacing']),
    copy: pick('.empty-artwork-copy', ['font-size', 'font-weight', 'line-height', 'color', 'margin-top']),
    previewBtn: pick('.stage-preview-button', ['background-color', 'color', 'border-radius', 'width', 'height', 'backdrop-filter']),
    rail: pick('.stage-rail', ['width', 'right', 'background-color', 'padding']),
    railBody: pick('.rail-body', ['padding', 'font-size']),
    zoomRow: pick('.rail-zoom-row', ['height', 'font-size', 'background-color', 'border']),
    layoutsHeading: pick('.rail-layouts h2', ['font-size', 'font-weight', 'margin', 'line-height']),
    layoutCard: pick('.rail-layout-card', ['width', 'border', 'border-radius', 'padding', 'gap']),
    layoutCanvas: pick('.rail-layout-canvas', ['height', 'width', 'border-radius']),
    layoutScreen: pick('.rail-layout-screen', ['width', 'height']),
    previewCanvas: pick('.rail-preview-canvas', ['height', 'width', 'border-radius']),
    previewScreen: pick('.rail-preview-screen', ['width', 'height', 'background-color']),
    toolPill: pick('.rail-tool-pill', ['height', 'font-size', 'background-color']),
    toolMore: pick('.rail-tool-more', ['width', 'height', 'border']),
    railMark: pick('.rail-mark', ['width', 'height']),
    railHeadGroup: pick('.rail-head-group', ['height', 'border', 'padding']),
    exportBtn: pick('.rail-export-button', ['height', 'font-size', 'border']),
    save: pick('.app-menu-button', ['color', 'font-size', 'border', 'background-color']),
    saveLabel: pick('.save-pill-label', ['color', 'font-size']),
    tabActive: pick('.widget-tab.is-active', ['color', 'font-size', 'font-weight']),
    toolbar: pick('.canvas-toolbar', ['background-color', 'box-shadow', 'height', 'padding']),
    frameInner: pick('.toolbar-frame-inner', ['box-shadow', 'width', 'height', 'border-radius']),
    toolbarAdd: pick('.toolbar-add', ['background-color', 'width', 'height', 'border-radius']),
    animate: pick('.canvas-toolbar .animate-button', ['height', 'background-color', 'font-size']),
    presetRow: pick('.setup-presets', ['height', 'background-color', 'font-size']),
    deviceThumb: pick('.setup-device-thumb', ['width', 'height']),
    styleLabel: pick('.setup-style-label', ['font-size']),
    radius: pick('.setup-radius', ['background-color', 'height']),
    rootFont: getComputedStyle(document.body).fontFamily,
    radiusValue: document.querySelector('.setup-radius b')?.textContent,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
