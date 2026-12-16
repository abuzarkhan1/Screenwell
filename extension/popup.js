const DEFAULT_EDITOR = 'http://localhost:5173/'
const urlInput = document.getElementById('editor')
const captureButton = document.getElementById('capture')
const statusNode = document.getElementById('status')

async function sendCapture(dataUrl) {
  const editorUrl = urlInput.value.trim() || DEFAULT_EDITOR
  const origin = new URL(editorUrl).origin
  const tabs = await chrome.tabs.query({})
  const editorTab = tabs.find((tab) => typeof tab.url === 'string' && tab.url.startsWith(origin))
  if (editorTab?.id !== undefined) {
    try {
      await chrome.tabs.sendMessage(editorTab.id, { type: 'screenwell-capture', dataUrl })
    } catch {
      await chrome.scripting.executeScript({ target: { tabId: editorTab.id }, files: ['content.js'] })
      await chrome.tabs.sendMessage(editorTab.id, { type: 'screenwell-capture', dataUrl })
    }
    await chrome.tabs.update(editorTab.id, { active: true })
    await chrome.windows.update(editorTab.windowId, { focused: true })
    return 'Sent to Screenwell.'
  }
  await chrome.storage.local.set({ pendingCapture: dataUrl, pendingOrigin: origin })
  await chrome.tabs.create({ url: editorUrl, active: true })
  return 'Opening Screenwell with the capture.'
}

captureButton.addEventListener('click', async () => {
  captureButton.disabled = true
  statusNode.textContent = ''
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.windowId) throw new Error('No active tab.')
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' })
    await chrome.storage.local.set({ editorUrl: urlInput.value.trim() || DEFAULT_EDITOR })
    statusNode.textContent = await sendCapture(dataUrl)
  } catch (error) {
    statusNode.textContent = error instanceof Error ? error.message : 'Capture failed on this page.'
  } finally {
    captureButton.disabled = false
  }
})

void chrome.storage.local.get('editorUrl').then(({ editorUrl }) => {
  if (editorUrl) urlInput.value = editorUrl
})
