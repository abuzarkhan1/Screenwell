# Screenwell Capture (browser extension prototype)

Captures the current tab and imports it into a running local Screenwell editor. Everything stays on this machine.

## Install (Chrome or Edge, unpacked)

1. Open `chrome://extensions` and enable **Developer mode**.
2. **Load unpacked** → choose this `extension/` folder.
3. Start Screenwell (`npm run dev`, usually `http://localhost:5173/`).
4. Open the tab you want to capture, click the Screenwell Capture toolbar button, then **Capture tab**.

## How it works

- `popup.js` calls `chrome.tabs.captureVisibleTab` for the active tab (explicit user click, `activeTab` permission).
- If a Screenwell editor tab is open on the configured URL (`http://localhost:*` or `http://127.0.0.1:*`), the PNG data URL is messaged to `content.js`, which posts it to the page; `src/app/App.tsx` validates the envelope (`extension-capture.ts`) and calls the normal image import path.
- If no editor tab is open, the capture is parked in `chrome.storage.local` and the editor tab is opened; the content script delivers it once the editor posts `screenwell-ready`.

## Supported pages

- Works on ordinary `http://` and `https://` pages.
- Browsers block `captureVisibleTab` on internal and protected pages: `chrome://`, `edge://`, extension pages, the Chrome Web Store, and some password/PDF viewers. The popup shows the browser's error in that case.
- The editor URL field accepts any local host origin; an `https://` deployment also works if you add its origin to `host_permissions` and the `content_scripts` matches in `manifest.json`.

## Permissions

- `activeTab` + `tabs`: read the active tab and capture the visible area on click.
- `scripting`: inject `content.js` into an already-open editor tab.
- `storage`: remember the editor URL and hand off a pending capture.
- `host_permissions` (`localhost`, `127.0.0.1`): only local editor tabs.

No network requests are made by the extension, and no server-side URL capture exists.
