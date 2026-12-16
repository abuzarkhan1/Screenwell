if (!window.__screenwellExtensionCapture) {
  window.__screenwellExtensionCapture = true

  const dispatch = (dataUrl) => {
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return false
    window.postMessage(
      { source: 'screenwell-extension', type: 'screenwell-capture', dataUrl },
      window.location.origin,
    )
    return true
  }

  const flushPending = () => {
    chrome.storage.local
      .get(['pendingCapture', 'pendingOrigin'])
      .then(({ pendingCapture, pendingOrigin }) => {
        if (!pendingCapture) return
        if (pendingOrigin && pendingOrigin !== window.location.origin) return
        if (dispatch(pendingCapture)) chrome.storage.local.remove(['pendingCapture', 'pendingOrigin'])
      })
      .catch(() => undefined)
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'screenwell-capture' && dispatch(message.dataUrl)) sendResponse({ ok: true })
    else sendResponse({ ok: false })
    return true
  })

  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    if (event.data?.source === 'screenwell' && event.data?.type === 'screenwell-ready') flushPending()
  })

  setTimeout(flushPending, 800)
}
