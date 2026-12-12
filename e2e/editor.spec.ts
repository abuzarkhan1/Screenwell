import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'

const onePixelPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/xigAAAAASUVORK5CYII=',
  'base64',
)

test.beforeEach(async ({ page }) => {
  // The first-visit overlay is covered by its own dedicated tests; every other test starts in the editor.
  await page.addInitScript(() => window.localStorage.setItem('screenwell.intro-seen', '1'))
})

async function openEditor(page: import('@playwright/test').Page) {
  await page.goto('/')
  // The welcome card is a first-visit-only surface; this suite starts in the editor itself.
  const start = page.getByRole('button', { name: 'Start Creating' })
  if (await start.isVisible()) await start.click()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
}

async function importScreenshot(page: import('@playwright/test').Page) {
  const screenImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 390
    canvas.height = 844
    const context = canvas.getContext('2d')!
    context.fillStyle = '#f5f7fb'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#ffffff'
    context.beginPath()
    context.roundRect(18, 34, 354, 778, 28)
    context.fill()
    context.fillStyle = '#17233d'
    context.font = '600 18px system-ui'
    context.fillText('Product overview', 42, 92)
    context.fillStyle = '#75819a'
    context.font = '13px system-ui'
    context.fillText('Your workspace at a glance', 42, 118)
    context.fillStyle = '#556ee6'
    context.beginPath()
    context.roundRect(42, 148, 306, 156, 18)
    context.fill()
    context.fillStyle = '#ffffff'
    context.font = '14px system-ui'
    context.fillText('Weekly activity', 62, 180)
    context.font = '600 34px system-ui'
    context.fillText('82%', 62, 232)
    context.fillStyle = '#dbe2ff'
    for (let index = 0; index < 7; index += 1) {
      const height = 22 + ((index * 17) % 48)
      context.beginPath()
      context.roundRect(62 + index * 36, 280 - height, 18, height, 9)
      context.fill()
    }
    context.fillStyle = '#17233d'
    context.font = '600 15px system-ui'
    context.fillText('Recent projects', 42, 344)
    for (let index = 0; index < 3; index += 1) {
      const y = 366 + index * 112
      context.fillStyle = ['#e9efff', '#e6f4ef', '#fff0e5'][index]!
      context.beginPath()
      context.roundRect(42, y, 306, 88, 16)
      context.fill()
      context.fillStyle = '#17233d'
      context.font = '600 14px system-ui'
      context.fillText(['Launch page', 'Mobile app', 'Analytics'][index]!, 62, y + 32)
      context.fillStyle = '#75819a'
      context.font = '12px system-ui'
      context.fillText(['Updated just now', 'Updated yesterday', 'Updated Monday'][index]!, 62, y + 56)
    }
    return canvas.toDataURL('image/png')
  })
  const buffer = Buffer.from(screenImage.split(',')[1]!, 'base64')
  await page.locator('input[aria-label="Select a media file"]').setInputFiles({
    name: 'screen.png',
    mimeType: 'image/png',
    buffer,
  })
  await expect(page.getByRole('button', { name: /screen.*image/i })).toBeVisible()
}

function readGifGlobalPalette(bytes: Buffer): Array<[number, number, number]> {
  if (bytes.length < 13 || (bytes[10]! & 0x80) === 0) return []
  const entryCount = 2 ** ((bytes[10]! & 0x07) + 1)
  return Array.from({ length: entryCount }, (_, index) => {
    const offset = 13 + index * 3
    return [bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!] as [number, number, number]
  })
}

function readGifMetadata(bytes: Buffer): { width: number; height: number; frameCount: number; duration: number } {
  if ((bytes.toString('ascii', 0, 6) !== 'GIF89a' && bytes.toString('ascii', 0, 6) !== 'GIF87a') || bytes.length < 13) {
    throw new Error('The file is not a valid GIF stream.')
  }
  const width = bytes.readUInt16LE(6)
  const height = bytes.readUInt16LE(8)
  let offset = 13
  const globalTableFlags = bytes[10]!
  if (globalTableFlags & 0x80) offset += 3 * 2 ** ((globalTableFlags & 0x07) + 1)
  let frameCount = 0
  let duration = 0
  let frameDelay = 0

  while (offset < bytes.length) {
    const marker = bytes[offset++]!
    if (marker === 0x3b) return { width, height, frameCount, duration }
    if (marker === 0x21) {
      const label = bytes[offset++]!
      if (label === 0xf9) {
        const blockLength = bytes[offset++]!
        if (blockLength !== 4 || offset + blockLength >= bytes.length) throw new Error('The GIF graphic-control block is malformed.')
        frameDelay = (bytes[offset + 1]! | bytes[offset + 2]! << 8) / 100
        offset += blockLength + 1
      } else {
        while (offset < bytes.length) {
          const blockLength = bytes[offset++]!
          if (blockLength === 0) break
          offset += blockLength
        }
      }
      continue
    }
    if (marker !== 0x2c) throw new Error(`Unexpected GIF block marker: ${marker}`)
    frameCount += 1
    duration += frameDelay
    frameDelay = 0
    offset += 8
    const localTableFlags = bytes[offset++]!
    if (localTableFlags & 0x80) offset += 3 * 2 ** ((localTableFlags & 0x07) + 1)
    offset += 1
    while (offset < bytes.length) {
      const blockLength = bytes[offset++]!
      if (blockLength === 0) break
      offset += blockLength
    }
  }

  throw new Error('The GIF stream ended before its trailer.')
}

test('imports an image, moves it in the inspector, then undo and redo', async ({ page }) => {
  await openEditor(page)
  await expect(page.getByRole('heading', { name: 'Start with a product screen.' })).toBeVisible()
  await importScreenshot(page)
  await expect(page.getByRole('heading', { name: 'Selected layer' })).toBeVisible()

  const xPosition = page.getByTestId('position-x')
  await expect(xPosition).toHaveValue('600')
  await xPosition.fill('640')
  await xPosition.press('Enter')
  await expect(xPosition).toHaveValue('640')

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(xPosition).toHaveValue('600')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(xPosition).toHaveValue('640')
})

test('creates and edits generic device frames, applies a layout, and toggles layer visibility', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)

  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  await expect(page.getByRole('combobox', { name: 'Device orientation' })).toHaveValue('portrait')
  await page.getByRole('combobox', { name: 'Device orientation' }).selectOption('landscape')
  await page.getByRole('combobox', { name: 'Frame style' }).selectOption('outline')
  const screenZoom = page.getByRole('slider', { name: 'Screen zoom' })
  await expect(screenZoom).toBeVisible()
  await screenZoom.press('ArrowRight')
  await expect(screenZoom).toHaveValue('1.05')
  await page.getByRole('button', { name: 'Reset crop' }).click()
  await expect(screenZoom).toHaveValue('1')
  const replacePickerPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Replace screen' }).click()
  const replacePicker = await replacePickerPromise
  await replacePicker.setFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: onePixelPng })
  await expect(page.getByRole('slider', { name: 'Screen zoom' })).toHaveValue('1')
  const shadowOffset = page.getByRole('slider', { name: 'Shadow vertical offset' })
  await shadowOffset.press('ArrowRight')
  await expect(shadowOffset).toHaveValue('19')

  await page.getByRole('button', { name: /Across devices/ }).click()
  await expect(page.getByText('2 layers')).toBeVisible()
  const topDevice = page.getByRole('button', { name: /browser window.*browser/i }).first()
  await expect(topDevice).toBeVisible()
  await page.getByRole('button', { name: /Hide Generic browser window/ }).click()
  await expect(page.getByRole('button', { name: /Show Generic browser window/ })).toBeVisible()
})

test('renders glass, inset, and border frame styles and persists the selected treatment', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  const frameStyle = page.getByRole('combobox', { name: 'Frame style' })

  for (const style of ['dark', 'glass-dark', 'inset-light', 'inset-dark', 'outline', 'border']) {
    await frameStyle.selectOption(style)
    await expect(frameStyle).toHaveValue(style)
  }

  const exportFrame = async () => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export image' }).click()
    const download = await downloadPromise
    const filePath = await download.path()
    expect(filePath).not.toBeNull()
    const bytes = await readFile(filePath!)
    await page.getByRole('button', { name: 'Close export' }).click()
    return bytes
  }

  await frameStyle.selectOption('glass-light')
  const glassLightExport = await exportFrame()
  await frameStyle.selectOption('liquid-glass')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await frameStyle.scrollIntoViewIfNeeded()
  await page.screenshot({ path: 'artifacts/screenshots/14-device-frame-materials.png', fullPage: true, animations: 'disabled' })
  const liquidGlassExport = await exportFrame()
  expect(liquidGlassExport.toString('base64')).not.toBe(glassLightExport.toString('base64'))
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.locator('.layer-row').filter({ hasText: 'Generic phone' }).click()
  await expect(page.getByRole('combobox', { name: 'Frame style' })).toHaveValue('liquid-glass')
})

test('renders the expanded device catalog, exports a 3D watch, and restores the selected variant', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')

  const frame = page.getByRole('combobox', { name: 'Device frame' })
  const catalogIds = [
    'generic-phone', 'slim-phone', 'notched-phone', 'classic-phone', 'compact-phone', 'rugged-phone',
    'generic-tablet', 'thin-tablet', 'classic-tablet', 'wide-tablet',
    'generic-watch', 'rugged-watch',
    'generic-browser', 'compact-browser', 'developer-browser',
    'generic-laptop', 'thin-laptop', 'workstation-laptop',
    'generic-desktop', 'studio-display', 'classic-monitor',
  ]

  for (const deviceId of catalogIds) {
    await frame.selectOption(deviceId)
    await expect(frame).toHaveValue(deviceId)
    await expect(page.locator('.canvas-viewport canvas').first()).toBeVisible()
  }

  await frame.selectOption('generic-watch')
  await expect(frame).toHaveValue('generic-watch')
  await page.getByRole('combobox', { name: 'Device rendering' }).selectOption('3d')
  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  await expect(rendering).toHaveAttribute('data-renderer-status', 'ready')
  await page.screenshot({ path: 'artifacts/screenshots/26-expanded-device-catalog.png', fullPage: true, animations: 'disabled' })
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const outputPath = await download.path()
  expect(outputPath).not.toBeNull()
  const output = await readFile(outputPath!)
  expect(output.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(output.readUInt32BE(16)).toBe(1200)
  expect(output.readUInt32BE(20)).toBe(900)
  expect(output.byteLength).toBeGreaterThan(10_000)
  await page.getByRole('button', { name: 'Close export' }).click()

  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.locator('.layer-row').filter({ hasText: 'Smart watch' }).click()
  await expect(page.getByRole('combobox', { name: 'Device frame' })).toHaveValue('generic-watch')
  await expect(page.getByRole('combobox', { name: 'Device rendering' })).toHaveValue('3d')
})

test('3D camera controls change the rendered frame and persist through history and reload', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  await rendering.selectOption('3d')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'ready')
  const perspective = page.getByRole('slider', { name: 'Perspective' })
  const stage = page.locator('.canvas-viewport canvas').first()
  const defaultFrame = await stage.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))
  await perspective.press('End')
  await expect(perspective).toHaveValue('1.7')
  await expect.poll(() => stage.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))).not.toBe(defaultFrame)
  await page.screenshot({ path: 'artifacts/screenshots/30-3d-camera-controls.png', fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(perspective).toHaveValue('1.12')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(perspective).toHaveValue('1.7')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.locator('.layer-row').filter({ hasText: 'Generic phone' }).click()
  await expect(page.getByRole('slider', { name: 'Perspective' })).toHaveValue('1.7')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'ready')
})

test('falls back to the 2D frame and still exports when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript({
    content: `(() => {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null
        return getContext.apply(this, [type, ...args])
      }
    })()`,
  })
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  await rendering.selectOption('3d')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'unavailable')
  await expect(page.getByText('3D unavailable · showing 2D')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Tilt X' })).toBeDisabled()
  const stage = page.locator('.canvas-viewport canvas').first()
  const fallbackFrame = await stage.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))
  expect(fallbackFrame.startsWith('data:image/png;base64,')).toBe(true)
  await page.screenshot({ path: 'artifacts/screenshots/29-3d-fallback.png', fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const outputPath = await download.path()
  expect(outputPath).not.toBeNull()
  const bytes = await readFile(outputPath!)
  expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
})

test('releases the 3D renderer and falls back after a WebGL context-loss event', async ({ page }) => {
  await page.addInitScript({
    content: `(() => {
      window.__screenwellContexts = []
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        const context = getContext.apply(this, [type, ...args])
        if (context && typeof type === 'string' && type.startsWith('webgl')) window.__screenwellContexts.push(context)
        return context
      }
    })()`,
  })
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  await rendering.selectOption('3d')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'ready')
  await page.evaluate(() => {
    const contextWindow = window as unknown as { __screenwellContexts?: Array<{ canvas: HTMLCanvasElement }> }
    const contexts = contextWindow.__screenwellContexts ?? []
    const canvases = [...new Set(contexts.map((context) => context.canvas))]
    if (canvases.length === 0) throw new Error('The Three.js WebGL context was not captured.')
    const prevented = canvases.some((canvas) => {
      const lostEvent = new Event('webglcontextlost', { cancelable: true, bubbles: true })
      canvas.dispatchEvent(lostEvent)
      return lostEvent.defaultPrevented
    })
    if (!prevented) throw new Error(`The renderer did not prevent the browser default on context loss (${canvases.length} WebGL canvases).`)
  })
  await expect(rendering).toHaveAttribute('data-renderer-status', 'unavailable')
  await expect(page.getByText('3D unavailable · showing 2D')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Perspective' })).toBeDisabled()
})

test('renders tablet and desktop mockups and exports their device frames', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)

  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-tablet')
  const frame = page.getByRole('combobox', { name: 'Device frame' })
  await expect(frame).toHaveValue('generic-tablet')
  const orientation = page.getByRole('combobox', { name: 'Device orientation' })
  await expect(orientation).toHaveValue('portrait')
  await orientation.selectOption('landscape')
  await expect(orientation).toHaveValue('landscape')
  await expect(page.locator('.canvas-viewport canvas').first()).toBeVisible()

  await frame.selectOption('generic-desktop')
  await expect(frame).toHaveValue('generic-desktop')
  await expect(page.getByRole('combobox', { name: 'Device orientation' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const outputPath = await download.path()
  expect(outputPath).not.toBeNull()
  const output = await readFile(outputPath!)
  expect(output.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(output.readUInt32BE(16)).toBe(1200)
  expect(output.readUInt32BE(20)).toBe(900)
})

test('restores the project and screenshot media after a reload', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /screen.*image/i })).toBeVisible()
  await expect(page.locator('.canvas-viewport canvas').first()).toBeVisible()
})

test('edits gradient, transparent, and uploaded image backgrounds locally', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  const backgroundType = page.getByRole('combobox', { name: 'Background type' })
  await backgroundType.selectOption('solid')
  const colorHex = page.getByRole('textbox', { name: 'Background color hex' })
  await colorHex.fill('#abc')
  await colorHex.press('Enter')
  await expect(colorHex).toHaveValue('#aabbcc')

  await backgroundType.selectOption('linear')
  await expect(page.getByRole('slider', { name: 'Gradient angle' })).toBeVisible()
  await page.getByRole('slider', { name: 'Gradient angle' }).press('ArrowRight')
  await expect(page.getByRole('slider', { name: 'Gradient angle' })).toHaveValue('136')

  await backgroundType.selectOption('transparent')
  await expect(page.getByText('PNG export preserves transparency.')).toBeVisible()
  const backgroundPickerPromise = page.waitForEvent('filechooser')
  await backgroundType.selectOption('image')
  const backgroundPicker = await backgroundPickerPromise
  await backgroundPicker.setFiles({ name: 'backdrop.png', mimeType: 'image/png', buffer: onePixelPng })
  await expect(page.getByRole('button', { name: 'Replace background image' })).toBeVisible()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Replace background image' })).toBeVisible()
})

test('creates editable text and each shape kind, with style changes recorded in history', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Add text layer' }).click()
  const content = page.getByRole('textbox', { name: 'Text content' })
  await expect(content).toHaveValue('Your headline')
  await content.fill('Launch day')
  await content.press('Tab')
  await page.getByRole('combobox', { name: 'Text font family' }).selectOption('Instrument Serif')
  await expect(page.getByRole('textbox', { name: 'Text content' })).toHaveValue('Launch day')
  await expect(page.getByRole('combobox', { name: 'Text font family' })).toHaveValue('Instrument Serif')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('combobox', { name: 'Text font family' })).toHaveValue('Inter Variable')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('combobox', { name: 'Text font family' })).toHaveValue('Instrument Serif')

  const addShape = page.getByRole('combobox', { name: 'Add shape layer' })
  for (const kind of ['rect', 'ellipse', 'line', 'arrow']) {
    await addShape.selectOption(kind)
    await expect(page.getByRole('combobox', { name: 'Shape type' })).toHaveValue(kind)
  }
  await expect(page.getByText('5 layers', { exact: true })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Stroke width' })).toBeVisible()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.getByText('5 layers', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Arrow.*SHAPE.*ARROW/ }).click()
  await expect(page.getByRole('combobox', { name: 'Shape type' })).toHaveValue('arrow')
})

test('renders text and shapes into a real export', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: 'Add text layer' }).click()
  const content = page.getByRole('textbox', { name: 'Text content' })
  await content.fill('Exported text')
  await content.press('Tab')
  await page.getByRole('combobox', { name: 'Add shape layer' }).selectOption('rect')
  const fill = page.getByRole('textbox', { name: 'Shape fill hex' })
  await fill.fill('#16a37c')
  await fill.press('Enter')
  await page.getByRole('slider', { name: 'Stroke width' }).press('Home')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  const base64 = (await readFile(filePath!)).toString('base64')
  const centerPixel = await page.evaluate(async (encodedPng) => {
    const image = new Image()
    image.src = `data:image/png;base64,${encodedPng}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    return Array.from(context.getImageData(320, 180, 1, 1).data)
  }, base64)
  expect(centerPixel.slice(0, 3)).toEqual([22, 163, 124])
})

test('extracts a local palette and edits multi-stop linear and radial backgrounds', async ({ page }) => {
  await openEditor(page)
  const imageDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 1
    const context = canvas.getContext('2d')!
    context.fillStyle = '#ff0000'
    context.fillRect(0, 0, 1, 1)
    context.fillStyle = '#0000ff'
    context.fillRect(1, 0, 1, 1)
    return canvas.toDataURL('image/png')
  })
  await page.locator('input[aria-label="Select a media file"]').setInputFiles({
    name: 'palette.png',
    mimeType: 'image/png',
    buffer: Buffer.from(imageDataUrl.split(',')[1]!, 'base64'),
  })
  await expect(page.getByRole('button', { name: /palette.*image/i })).toBeVisible()
  await page.getByRole('button', { name: 'Extract palette' }).click()
  await expect(page.locator('.palette-swatch')).toHaveCount(2)
  await page.getByRole('button', { name: 'Use gradient' }).click()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('linear')
  await page.getByRole('button', { name: 'Add color stop' }).click()
  await expect(page.getByRole('slider', { name: 'Stop 3 position' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove gradient stop 2' }).click()
  await expect(page.getByRole('slider', { name: 'Stop 3 position' })).toHaveCount(0)

  await page.getByRole('combobox', { name: 'Background type' }).selectOption('radial')
  const radialRadius = page.getByRole('slider', { name: 'Gradient radius' })
  await expect(radialRadius).toHaveValue('0.8')
  await radialRadius.press('ArrowRight')
  await expect(radialRadius).toHaveValue('0.81')
  await expect(page.getByRole('slider', { name: 'Gradient center X' })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Stop 1 position' })).toBeVisible()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('radial')
  await expect(page.getByRole('slider', { name: 'Gradient radius' })).toHaveValue('0.81')
  await page.getByRole('button', { name: /Hide palette/ }).click()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const radialDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const radialDownload = await radialDownloadPromise
  const radialPath = await radialDownload.path()
  expect(radialPath).not.toBeNull()
  const radialBase64 = (await readFile(radialPath!)).toString('base64')
  const radialPixels = await page.evaluate(async (encodedPng) => {
    const image = new Image()
    image.src = `data:image/png;base64,${encodedPng}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    return {
      center: Array.from(context.getImageData(Math.floor(image.width / 2), Math.floor(image.height / 2), 1, 1).data),
      corner: Array.from(context.getImageData(8, 8, 1, 1).data),
    }
  }, radialBase64)
  expect(radialPixels.center.slice(0, 3)).not.toEqual(radialPixels.corner.slice(0, 3))
})

test('generates matching background treatments locally and applies them to the canvas', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Extract palette' }).click()
  const suggestions = page.getByRole('group', { name: 'Suggested backgrounds' })
  await expect(suggestions.getByRole('button', { name: 'Apply Aurora background' })).toBeVisible()
  await expect(suggestions.getByRole('button')).toHaveCount(4)
  await page.getByRole('button', { name: 'Apply Aurora background' }).click()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('radial')
  await expect(page.getByRole('slider', { name: 'Stop 3 position' })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/34-magic-background-suggestions.png', fullPage: true, animations: 'disabled' })

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('linear')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('radial')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('radial')
  await expect(page.getByRole('slider', { name: 'Stop 3 position' })).toBeVisible()
})

test('applies grain and vignette through preview, history, persistence, and still export', async ({ page }) => {
  await openEditor(page)
  const grain = page.getByRole('slider', { name: 'Film grain' })
  await grain.press('End')
  await expect(grain).toHaveValue('100')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(grain).toHaveValue('0')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(grain).toHaveValue('100')

  const vignette = page.getByRole('slider', { name: 'Vignette' })
  await vignette.press('End')
  await expect(vignette).toHaveValue('100')
  await page.screenshot({ path: 'artifacts/screenshots/12-grain-vignette-effects.png', fullPage: true })
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Film grain' })).toHaveValue('100')
  await expect(page.getByRole('slider', { name: 'Vignette' })).toHaveValue('100')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  const encodedPng = (await readFile(filePath!)).toString('base64')
  const pixels = await page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')!
    context.drawImage(image, 0, 0)
    const center = Array.from(context.getImageData(320, 180, 1, 1).data)
    const corner = Array.from(context.getImageData(8, 8, 1, 1).data)
    const grainArea = context.getImageData(288, 148, 64, 64).data
    let min = 255
    let max = 0
    for (let index = 0; index < grainArea.length; index += 4) {
      min = Math.min(min, grainArea[index]!)
      max = Math.max(max, grainArea[index]!)
    }
    return { center, corner, grainRange: max - min }
  }, encodedPng)
  expect(pixels.corner[0]).toBeLessThan(pixels.center[0]! - 30)
  expect(pixels.grainRange).toBeGreaterThan(2)
})

test('renders portable paper and linen background textures in a target-size export', async ({ page }) => {
  await openEditor(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const texture = page.getByRole('combobox', { name: 'Canvas texture' })
  const textureIntensity = page.getByRole('slider', { name: 'Texture amount' })
  await texture.selectOption('paper')
  await textureIntensity.press('End')
  await expect(textureIntensity).toHaveValue('100')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/13-background-texture.png', fullPage: true })

  const exportTextureRange = async () => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
    await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
    await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export image' }).click()
    const download = await downloadPromise
    const filePath = await download.path()
    expect(filePath).not.toBeNull()
    const encodedPng = (await readFile(filePath!)).toString('base64')
    return page.evaluate(async (base64) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(288, 148, 64, 64).data
      let min = 255
      let max = 0
      for (let index = 0; index < pixels.length; index += 4) {
        min = Math.min(min, pixels[index]!)
        max = Math.max(max, pixels[index]!)
      }
      return max - min
    }, encodedPng)
  }

  expect(await exportTextureRange()).toBeGreaterThan(2)
  await page.getByRole('button', { name: 'Close export' }).click()
  await texture.selectOption('linen')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Canvas texture' })).toHaveValue('linen')
  await expect(page.getByRole('slider', { name: 'Texture amount' })).toHaveValue('100')
  expect(await exportTextureRange()).toBeGreaterThan(2)
})

test('rejects unsupported and corrupt images without losing the current project', async ({ page }) => {
  await openEditor(page)
  const input = page.locator('input[aria-label="Select a media file"]')
  await input.setInputFiles({ name: 'art.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
  await expect(page.getByRole('alert')).toContainText('SVG files are not supported')
  await expect(page.getByRole('heading', { name: 'Start with a product screen.' })).toBeVisible()

  await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not a png') })
  await expect(page.getByRole('alert')).toContainText('could not be decoded')
  await expect(page.getByText('0 layers', { exact: false })).toBeVisible()
})

test('applies built-in templates to a selected screen with undo, persistence and real export', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('button', { name: /Manage project:/ }).click()
  await page.getByRole('button', { name: /Templates/ }).click()
  await expect(page.getByText('Select an image or device layer to apply', { exact: true })).toBeVisible()
  const starterList = page.getByRole('list', { name: 'Built-in templates' })
  await expect(starterList.locator('[data-template="cloudline"] .starter-template-card-footer')).toBeVisible()
  await expect(starterList.getByText('Cloudline', { exact: true })).toBeVisible()
  await expect(starterList.getByRole('button', { name: 'Apply Cloudline template' })).toBeDisabled()
  await page.screenshot({ path: 'artifacts/screenshots/31-starter-template-library.png', fullPage: true, animations: 'disabled' })
  await page.getByRole('button', { name: 'Close projects' }).click()

  await importScreenshot(page)
  await page.getByRole('button', { name: /Manage project:/ }).click()
  await page.getByRole('button', { name: /Templates/ }).click()
  await expect(page.getByText('Ready for the selected screen', { exact: true })).toBeVisible()
  await expect(starterList.getByRole('button', { name: 'Apply Soft launch template' })).toBeEnabled()
  await page.screenshot({ path: 'artifacts/screenshots/32-starter-template-ready.png', fullPage: true, animations: 'disabled' })

  await starterList.getByRole('button', { name: 'Apply Soft launch template' }).click()
  await expect(page.getByRole('dialog', { name: 'Projects' })).not.toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('linear')
  const canvasLayers = page.getByRole('list', { name: 'Canvas layers' })
  await expect(canvasLayers.getByRole('listitem')).toHaveCount(2)
  await page.screenshot({ path: 'artifacts/screenshots/33-starter-template-applied.png', fullPage: true, animations: 'disabled' })
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(canvasLayers.getByRole('listitem')).toHaveCount(1)
  await expect(canvasLayers.getByRole('button', { name: /screen.*IMAGE/i })).toBeVisible()
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(canvasLayers.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('linear')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Background type' })).toHaveValue('linear')
  await expect(page.getByRole('list', { name: 'Canvas layers' }).getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  const outputPath = await download.path()
  expect(outputPath).not.toBeNull()
  const output = await readFile(outputPath!)
  expect(output.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(output.readUInt32BE(16)).toBe(1200)
  expect(output.readUInt32BE(20)).toBe(900)
  expect(output.byteLength).toBeGreaterThan(10_000)
})

test('stores reusable templates locally and creates a working project copy', async ({ page }) => {
  await page.addInitScript(() => {
    const request = indexedDB.open('screenwell-local', 1)
    request.onupgradeneeded = () => {
      const database = request.result
      database.createObjectStore('projects', { keyPath: 'id' })
      const assets = database.createObjectStore('assets', { keyPath: ['projectId', 'id'] })
      assets.createIndex('byProjectId', 'projectId', { unique: false })
    }
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('projects', 'readwrite')
      const now = new Date().toISOString()
      transaction.objectStore('projects').put({
        schemaVersion: 1,
        id: 'legacy-project-v1',
        name: 'Legacy project',
        createdAt: now,
        updatedAt: now,
        canvas: { width: 1200, height: 675, background: { type: 'solid', color: '#f6f8f6' } },
        effects: { grain: 0, vignette: 0, texture: 'none', textureIntensity: 28 },
        layers: [],
      })
      transaction.oncomplete = () => database.close()
    }
  })
  await openEditor(page)
  await expect(page.getByRole('button', { name: 'Manage project: Legacy project' })).toBeVisible()
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: /Templates/ }).click()
  await page.getByRole('textbox', { name: 'Template name' }).fill('Launch story kit')
  await page.getByRole('button', { name: 'Save template' }).click()
  await expect(page.getByRole('region', { name: 'Local templates' }).getByText('Launch story kit', { exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Search templates' }).fill('story')
  await expect(page.getByRole('button', { name: 'Use template' })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/21-template-library.png', fullPage: true })
  await page.getByRole('button', { name: 'Use template' }).click()
  await expect(page.getByRole('dialog', { name: 'Projects' })).not.toBeVisible()
  await expect(page.getByText('screen', { exact: true }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Manage project: Launch story kit' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Manage project: Launch story kit' })).toBeVisible()
  await expect(page.getByRole('button', { name: /screen.*IMAGE/i })).toBeVisible()
  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: /Templates/ }).click()
  await expect(page.getByRole('region', { name: 'Local templates' }).getByText('Launch story kit', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/22-template-reopened.png', fullPage: true })

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete template Launch story kit' }).click()
  await expect(page.getByText('No saved templates.', { exact: true })).toBeVisible()
})

test('stores and applies local brand kits with persistent logo artwork', async ({ page }) => {
  await page.addInitScript(() => {
    const request = indexedDB.open('screenwell-local', 1)
    request.onupgradeneeded = () => {
      const database = request.result
      database.createObjectStore('projects', { keyPath: 'id' })
      const assets = database.createObjectStore('assets', { keyPath: ['projectId', 'id'] })
      assets.createIndex('byProjectId', 'projectId', { unique: false })
    }
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('projects', 'readwrite')
      const now = new Date().toISOString()
      transaction.objectStore('projects').put({
        schemaVersion: 1,
        id: 'legacy-project-v1',
        name: 'Legacy project',
        createdAt: now,
        updatedAt: now,
        canvas: { width: 1200, height: 675, background: { type: 'solid', color: '#f6f8f6' } },
        effects: { grain: 0, vignette: 0, texture: 'none', textureIntensity: 28 },
        layers: [],
      })
      transaction.oncomplete = () => database.close()
    }
  })
  await openEditor(page)
  const logoDataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 64
    const context = canvas.getContext('2d')!
    context.fillStyle = '#3d70e8'
    context.beginPath()
    context.roundRect(4, 4, 56, 56, 16)
    context.fill()
    context.fillStyle = '#ffffff'
    context.font = 'bold 30px sans-serif'
    context.fillText('L', 19, 44)
    context.fillStyle = '#17252c'
    context.font = 'bold 22px sans-serif'
    context.fillText('LAUNCH', 72, 40)
    return canvas.toDataURL('image/png')
  })
  const chooserPromise = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Add logo' }).click()
  const chooser = await chooserPromise
  await chooser.setFiles({
    name: 'launch-mark.png',
    mimeType: 'image/png',
    buffer: Buffer.from(logoDataUrl.split(',')[1]!, 'base64'),
  })
  await expect(page.getByRole('button', { name: /Brand logo.*IMAGE/i })).toBeVisible()

  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.getByRole('button', { name: /Brand kits/ }).click()
  await page.getByRole('textbox', { name: 'Brand kit name' }).fill('Launch brand')
  await page.getByRole('button', { name: 'Save current style' }).click()
  const library = page.getByRole('region', { name: 'Local brand kits' })
  await expect(library.getByText('Launch brand', { exact: true })).toBeVisible()
  await expect(library.getByText(/\u00b7 Logo included/)).toBeVisible()
  await page.getByRole('textbox', { name: 'Search brand kits' }).fill('brand')
  await page.screenshot({ path: 'artifacts/screenshots/23-brand-kit-library.png', fullPage: true })

  await page.getByRole('dialog', { name: 'Brand kits' }).getByRole('button', { name: /^Projects/ }).click()
  await page.getByRole('button', { name: 'New project' }).click()
  await expect(page.getByRole('heading', { name: 'Start with a product screen.' })).toBeVisible()
  await page.getByRole('button', { name: /Manage project:/ }).click()
  await page.getByRole('button', { name: /Brand kits/ }).click()
  await page.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(page.getByRole('button', { name: /Brand logo.*IMAGE/i })).toBeVisible()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  const persistedProjects = await page.evaluate(() => new Promise<Array<{ id: string; name: string; layers: Array<{ type: string; assetId?: string }> }>>((resolve, reject) => {
    const open = indexedDB.open('screenwell-local')
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const database = open.result
      const request = database.transaction('projects', 'readonly').objectStore('projects').getAll()
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        resolve(request.result as Array<{ id: string; name: string; layers: Array<{ type: string; assetId?: string }> }>)
        database.close()
      }
    }
  }))
  const appliedProject = persistedProjects.find((savedProject) => savedProject.name === 'Untitled project')
  expect(appliedProject?.layers).toHaveLength(1)
  await page.screenshot({ path: 'artifacts/screenshots/24-brand-kit-applied.png', fullPage: true })

  await page.reload()
  await expect(page.getByRole('button', { name: /Brand logo.*IMAGE/i })).toBeVisible()
  await page.getByRole('button', { name: /Manage project:/ }).click()
  await page.getByRole('button', { name: /Brand kits/ }).click()
  await expect(page.getByRole('region', { name: 'Local brand kits' }).getByText('Launch brand', { exact: true })).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete brand kit Launch brand' }).click()
  await expect(page.getByText('No saved brand kits.', { exact: true })).toBeVisible()
})

test('applies non-destructive image blur and color adjustments to preview and export', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)

  const exportPng = async () => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
    await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
    await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export image' }).click()
    const download = await downloadPromise
    const path = await download.path()
    expect(path).not.toBeNull()
    const bytes = await readFile(path!)
    await page.getByRole('button', { name: 'Close export' }).click()
    return bytes
  }

  const baseline = await exportPng()
  const baselineBase64 = baseline.toString('base64')
  const blur = page.getByRole('slider', { name: 'Image blur' })
  const brightness = page.getByRole('slider', { name: 'Brightness' })
  const contrast = page.getByRole('slider', { name: 'Contrast' })
  const saturation = page.getByRole('slider', { name: 'Saturation' })
  for (let step = 0; step < 10; step += 1) await blur.press('ArrowRight')
  for (let step = 0; step < 20; step += 1) await brightness.press('ArrowRight')
  for (let step = 0; step < 25; step += 1) await contrast.press('ArrowRight')
  for (let step = 0; step < 30; step += 1) await saturation.press('ArrowLeft')
  await expect(blur).toHaveValue('10')
  await expect(brightness).toHaveValue('0.2')
  await expect(contrast).toHaveValue('25')
  await expect(saturation).toHaveValue('-0.3')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/25-image-adjustments.png', fullPage: true })

  const adjusted = await exportPng()
  const meanPixelDelta = await page.evaluate(async ([before, after]) => {
    const readPixels = async (base64: string) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      return context.getImageData(0, 0, image.width, image.height).data
    }
    const [left, right] = await Promise.all([readPixels(before), readPixels(after)])
    let total = 0
    let samples = 0
    for (let y = 48; y < 312; y += 1) {
      for (let x = 245; x < 395; x += 1) {
        const index = (y * 640 + x) * 4
        total += Math.abs(left[index]! - right[index]!)
        total += Math.abs(left[index + 1]! - right[index + 1]!)
        total += Math.abs(left[index + 2]! - right[index + 2]!)
        samples += 3
      }
    }
    return total / samples
  }, [baselineBase64, adjusted.toString('base64')])
  expect(meanPixelDelta).toBeGreaterThan(2)

  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /screen.*IMAGE/i }).click()
  await expect(page.getByRole('slider', { name: 'Image blur' })).toHaveValue('10')
  await expect(page.getByRole('slider', { name: 'Brightness' })).toHaveValue('0.2')
  await expect(page.getByRole('slider', { name: 'Contrast' })).toHaveValue('25')
  await expect(page.getByRole('slider', { name: 'Saturation' })).toHaveValue('-0.3')
  await page.getByRole('button', { name: 'Reset adjustments' }).click()
  await expect(page.getByRole('slider', { name: 'Image blur' })).toHaveValue('0')
  await expect(page.getByRole('slider', { name: 'Brightness' })).toHaveValue('0')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('slider', { name: 'Image blur' })).toHaveValue('10')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(page.getByRole('slider', { name: 'Image blur' })).toHaveValue('0')
})

test('renders a target-size PNG from the artboard renderer', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Export image' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/640x360\.png$/)
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  const png = await readFile(filePath!)
  expect(png.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(png.readUInt32BE(16)).toBe(640)
  expect(png.readUInt32BE(20)).toBe(360)

  const webpButton = page.getByRole('button', { name: 'Export format WebP' })
  await expect(webpButton).toBeEnabled()
  await webpButton.click()
  const webpDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export image' }).click()
  const webpDownload = await webpDownloadPromise
  expect(webpDownload.suggestedFilename()).toMatch(/640x360\.webp$/)
  const webpPath = await webpDownload.path()
  expect(webpPath).not.toBeNull()
  const webp = await readFile(webpPath!)
  expect(webp.toString('ascii', 0, 4)).toBe('RIFF')
  expect(webp.toString('ascii', 8, 12)).toBe('WEBP')
})

test('imports multiple screenshots and exports a real ZIP of composed PNGs', async ({ page }) => {
  await page.addInitScript(() => {
    const nativeToBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      const canvas = this
      window.setTimeout(() => nativeToBlob.call(canvas, callback, type, quality), 80)
    }
  })
  await openEditor(page)
  const screenshots = await page.evaluate(() => {
    const createScreen = (background: string, title: string) => {
      const canvas = document.createElement('canvas')
      canvas.width = 390
      canvas.height = 844
      const context = canvas.getContext('2d')!
      context.fillStyle = background
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.fillStyle = '#ffffff'
      context.font = 'bold 28px sans-serif'
      context.fillText(title, 32, 72)
      context.fillStyle = '#ffffff'
      context.fillRect(32, 112, 326, 180)
      return canvas.toDataURL('image/png').split(',')[1]!
    }
    return {
      first: createScreen('#6b4de6', 'FIRST SCREEN'),
      second: createScreen('#0f9475', 'SECOND SCREEN'),
    }
  })
  await page.locator('input[aria-label="Select a media file"]').setInputFiles([
    { name: 'screen-one.png', mimeType: 'image/png', buffer: Buffer.from(screenshots.first, 'base64') },
    { name: 'screen-two.png', mimeType: 'image/png', buffer: Buffer.from(screenshots.second, 'base64') },
  ])
  await expect(page.getByText('2 layers', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /screen-one.*IMAGE/i }).click()
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('batch')
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('640')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('360')
  await expect(page.getByRole('button', { name: 'Export batch' })).toBeEnabled()
  await page.screenshot({ path: 'artifacts/screenshots/19-batch-export-settings.png', fullPage: true })

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export batch' }).click()
  await expect(page.getByText('Generating batch · 50%', { exact: true })).toBeVisible()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/2-images\.zip$/)
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  const archive = await readFile(filePath!)
  const entries: Array<{ name: string; bytes: Buffer }> = []
  let offset = 0
  while (archive.readUInt32LE(offset) === 0x04034b50) {
    expect(archive.readUInt16LE(offset + 6)).toBe(0x0800)
    expect(archive.readUInt16LE(offset + 8)).toBe(0)
    const compressedSize = archive.readUInt32LE(offset + 18)
    const filenameLength = archive.readUInt16LE(offset + 26)
    const extraLength = archive.readUInt16LE(offset + 28)
    const nameStart = offset + 30
    const dataStart = nameStart + filenameLength + extraLength
    const name = archive.toString('utf8', nameStart, nameStart + filenameLength)
    entries.push({ name, bytes: archive.subarray(dataStart, dataStart + compressedSize) })
    offset = dataStart + compressedSize
  }
  expect(archive.readUInt32LE(archive.length - 22)).toBe(0x06054b50)
  expect(entries.map(({ name }) => name)).toEqual(['01-screen-one.png', '02-screen-two.png'])
  for (const entry of entries) {
    expect(entry.bytes.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
    expect(entry.bytes.readUInt32BE(16)).toBe(640)
    expect(entry.bytes.readUInt32BE(20)).toBe(360)
  }
  expect(Buffer.compare(entries[0]!.bytes, entries[1]!.bytes)).not.toBe(0)
  await page.screenshot({ path: 'artifacts/screenshots/20-batch-export-complete.png', fullPage: true })

  await page.evaluate(() => {
    const nativeToBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      const canvas = this
      window.setTimeout(() => nativeToBlob.call(canvas, callback, type, quality), 900)
    }
  })
  const noCancelledDownload = page.waitForEvent('download', { timeout: 1400 })
    .then(() => false)
    .catch(() => true)
  await page.getByRole('button', { name: 'Export batch' }).click()
  await expect(page.getByText('Generating batch · 0%', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel render' }).click()
  await expect(page.getByText('Export cancelled. No file was saved.', { exact: true })).toBeVisible()
  expect(await noCancelledDownload).toBe(true)
})

test('cancels a pending local export without downloading a file', async ({ page }) => {
  await page.addInitScript(() => {
    const nativeToBlob = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
      const canvas = this
      window.setTimeout(() => nativeToBlob.call(canvas, callback, type, quality), 800)
    }
  })
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Export', exact: true }).click()

  const noDownload = page.waitForEvent('download', { timeout: 1200 })
    .then(() => false)
    .catch(() => true)
  await page.getByRole('button', { name: 'Export image' }).click()
  await expect(page.getByText('Rendering image…', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel render' }).click()
  await expect(page.getByText('Export cancelled. No file was saved.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export image' })).toBeEnabled()
  expect(await noDownload).toBe(true)
})

test('keeps the editor usable at desktop and mobile viewport widths', async ({ page }) => {
  await openEditor(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/studio-desktop.png', fullPage: true })
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toHaveCount(1)

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Export', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  await page.screenshot({ path: 'test-results/studio-mobile.png', fullPage: true })
})

test('manages local projects and validates portable project imports', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Projects' })).toBeVisible()
  await page.getByRole('button', { name: 'Rename Untitled project' }).click()
  await page.getByRole('textbox', { name: 'Rename Untitled project' }).fill('Launch draft')
  await page.getByRole('button', { name: 'Save name' }).click()
  await expect(page.getByRole('button', { name: 'Manage project: Launch draft' })).toBeVisible()
  await page.getByRole('button', { name: 'Duplicate Launch draft' }).click()
  await expect(page.getByRole('button', { name: 'Manage project: Launch draft copy' })).toBeVisible()

  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  const bundleDownloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save a copy' }).click()
  const bundleDownload = await bundleDownloadPromise
  expect(bundleDownload.suggestedFilename()).toMatch(/\.screenwell$/)
  const bundlePath = await bundleDownload.path()
  expect(bundlePath).not.toBeNull()

  await page.locator('input[aria-label="Import a Screenwell project file"]').setInputFiles(bundlePath!)
  await expect(page.getByRole('button', { name: /screen.*image/i })).toBeVisible()
  await page.getByRole('button', { name: 'Manage project: Launch draft copy' }).waitFor()

  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await page.locator('input[aria-label="Import a Screenwell project file"]').setInputFiles({
    name: 'broken.screenwell',
    mimeType: 'application/vnd.screenwell.project+json',
    buffer: Buffer.from('{"format":"not-a-screenwell-project"}'),
  })
  await expect(page.getByRole('dialog', { name: 'Projects' }).getByRole('alert')).toContainText(/invalid|bundle/i)

  await page.getByRole('button', { name: 'New project' }).click()
  await expect(page.getByRole('button', { name: 'Manage project: Untitled project' })).toBeVisible()
  await expect(page.getByRole('button', { name: /screen.*image/i })).toHaveCount(0)

  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  page.once('dialog', (dialog) => void dialog.accept())
  await page.getByRole('button', { name: 'Delete Untitled project' }).click()
  await expect(page.getByRole('button', { name: 'Manage project: Launch draft copy' })).toBeVisible()
})

test('renders and exports a real 3D device with persistent camera controls', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')

  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  const exportPng = async () => {
    await page.getByRole('button', { name: 'Export', exact: true }).click()
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export image' }).click()
    const download = await downloadPromise
    const path = await download.path()
    expect(path).not.toBeNull()
    const bytes = await readFile(path!)
    await page.getByRole('button', { name: 'Close export' }).click()
    return bytes
  }

  const flatFrame = await exportPng()
  await rendering.selectOption('3d')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'ready', { timeout: 30_000 })
  const tiltY = page.getByRole('slider', { name: 'Tilt Y' })
  await expect(tiltY).toHaveValue('-14')
  await tiltY.press('ArrowRight')
  await expect(tiltY).toHaveValue('-13')
  await page.waitForTimeout(150)
  await page.screenshot({ path: 'artifacts/screenshots/15-three-dimensional-device.png', fullPage: true, animations: 'disabled' })

  const threeDFrame = await exportPng()
  expect(threeDFrame.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
  expect(threeDFrame.equals(flatFrame)).toBe(false)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(tiltY).toHaveValue('-14')
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(tiltY).toHaveValue('-13')
  await expect(page.getByText('UNSAVED CHANGES', { exact: true })).toBeVisible()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.locator('.layer-row').filter({ hasText: 'Generic phone' }).click()
  await expect(page.getByRole('combobox', { name: 'Device rendering' })).toHaveValue('3d')
  await expect(page.getByRole('slider', { name: 'Tilt Y' })).toHaveValue('-13')
  await expect(page.getByRole('combobox', { name: 'Device rendering' })).toHaveAttribute('data-renderer-status', 'ready', { timeout: 30_000 })
})

test('falls back to the 2D device frame when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, contextId: string, ...args: unknown[]) {
      if (contextId.startsWith('webgl')) return null
      return Reflect.apply(originalGetContext, this, [contextId, ...args]) as RenderingContext | null
    } as typeof HTMLCanvasElement.prototype.getContext
  })
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  const rendering = page.getByRole('combobox', { name: 'Device rendering' })
  await rendering.selectOption('3d')
  await expect(rendering).toHaveAttribute('data-renderer-status', 'unavailable')
  await expect(page.getByRole('status')).toContainText('3D unavailable · showing 2D')
  await expect(page.getByRole('slider', { name: 'Tilt X' })).toBeDisabled()
  await expect(page.getByRole('slider', { name: 'Screen zoom' })).toBeEnabled()
})

test('animates project layers with editable keyframes, deterministic seeks, playback, and reload', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await expect(timeline).toBeVisible()
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeDisabled()

  const duration = timeline.getByRole('spinbutton', { name: 'Timeline duration' })
  await duration.fill('0.5')
  await duration.press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')
  const keyframes = timeline.getByRole('button', { name: /Keyframe at/ })
  await expect(keyframes).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(keyframes).toHaveCount(0)
  await page.getByRole('button', { name: 'Redo' }).click()
  await expect(keyframes).toHaveCount(2)
  const keyframeY = timeline.locator('.timeline-keyframe-inspector').getByRole('spinbutton', { name: 'Y', exact: true })
  const startY = Number(await keyframeY.inputValue())
  const stageCanvas = page.locator('.canvas-viewport canvas').first()
  const startFrame = await stageCanvas.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))

  const playhead = timeline.getByRole('slider', { name: 'Timeline playhead' })
  await playhead.press('End')
  const endY = Number(await keyframeY.inputValue())
  const endFrame = await stageCanvas.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))
  expect(startY).toBeGreaterThan(endY)
  expect(startFrame).not.toBe(endFrame)
  await timeline.getByRole('button', { name: 'Remove keyframe' }).click()
  await expect(keyframes).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(keyframes).toHaveCount(2)
  await playhead.press('End')
  await page.screenshot({ path: 'artifacts/screenshots/16-animation-timeline.png', fullPage: true, animations: 'disabled' })

  await playhead.press('Home')
  await page.getByRole('button', { name: 'Play animation' }).click()
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible({ timeout: 3000 })
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Animate' }).click()
  const restoredTimeline = page.getByTestId('animation-timeline')
  await expect(restoredTimeline.getByRole('button', { name: /Keyframe at/ })).toHaveCount(2)
  await page.locator('.layer-row').filter({ hasText: 'screen' }).click()
  await page.getByRole('button', { name: 'Remove layer' }).click()
  await expect(restoredTimeline.getByRole('button', { name: /Keyframe at/ })).toHaveCount(0)
})

test('exports a timeline as a decodable WebM and restores the editor playhead', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).fill('0.25')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('video')
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('320')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('180')
  await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()
  await page.screenshot({ path: 'artifacts/screenshots/17-video-export-settings.png', fullPage: true, animations: 'disabled' })

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export video' }).click()
  await expect(page.getByRole('progressbar', { name: 'Video export progress' })).toBeVisible()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/320x180\.webm$/)
  const path = await download.path()
  expect(path).toBeTruthy()
  const videoBytes = await readFile(path!)
  const decoded = await page.evaluate(async (bytes) => {
    const blob = new Blob([Uint8Array.from(bytes)], { type: 'video/webm' })
    const url = URL.createObjectURL(blob)
    const video = document.createElement('video')
    video.muted = true
    video.preload = 'auto'
    video.src = url
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve()
        video.onerror = () => reject(new Error('The browser could not decode the exported WebM.'))
      })
      const metadata = { width: video.videoWidth, height: video.videoHeight, duration: video.duration }
      video.currentTime = Math.min(0.1, video.duration / 2)
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve()
        video.onerror = () => reject(new Error('The exported WebM could not seek to a frame.'))
      })
      return { ...metadata, readyState: video.readyState }
    } finally {
      URL.revokeObjectURL(url)
    }
  }, Array.from(videoBytes))

  expect(decoded.width).toBe(320)
  expect(decoded.height).toBe(180)
  expect(decoded.duration).toBeGreaterThan(0.2)
  expect(decoded.readyState).toBeGreaterThanOrEqual(2)
  await expect(page.locator('.timeline-timecode')).toContainText('0.00')
  await expect(page.getByRole('status')).toContainText('video downloaded')
  await page.getByRole('button', { name: 'Close export' }).click()

  await page.locator('input[aria-label="Select a media file"]').setInputFiles({
    name: 'source.webm',
    mimeType: 'video/webm',
    buffer: videoBytes,
  })
  const videoLayer = page.locator('.layer-row').filter({ hasText: 'source' })
  await expect(videoLayer).toBeVisible()
  await expect(videoLayer).toContainText('VIDEO')
  await expect(page.getByRole('heading', { name: 'Selected layer' })).toBeVisible()
  await expect(page.locator('.inspector-panel')).toContainText('Clip duration')
  await expect(page.getByRole('button', { name: 'Play animation' })).toBeEnabled()

  const imageLayer = page.locator('.layer-row').filter({ hasText: 'screen' })
  await imageLayer.click()
  await page.getByRole('button', { name: 'Remove layer' }).click()
  await expect(page.locator('.layer-row')).toHaveCount(1)
  const playhead = timeline.getByRole('slider', { name: 'Timeline playhead' })
  await playhead.press('Home')
  const videoOnlyStage = page.locator('.canvas-viewport canvas').first()
  const firstVideoFrame = await videoOnlyStage.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))
  await playhead.press('End')
  await expect.poll(() => videoOnlyStage.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL('image/png'))).not.toBe(firstVideoFrame)

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('video')
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('320')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('180')
  await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()
  const videoLayerExportPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export video' }).click()
  const videoLayerExport = await videoLayerExportPromise
  expect(videoLayerExport.suggestedFilename()).toMatch(/320x180\.webm$/)
  const videoLayerOutputPath = await videoLayerExport.path()
  const videoLayerOutputBytes = await readFile(videoLayerOutputPath!)
  const videoLayerOutput = await page.evaluate(async (bytes) => {
    const blob = new Blob([Uint8Array.from(bytes)], { type: 'video/webm' })
    const url = URL.createObjectURL(blob)
    const video = document.createElement('video')
    video.preload = 'auto'
    video.muted = true
    video.src = url
    try {
      await new Promise<void>((resolve, reject) => {
        video.onloadeddata = () => resolve()
        video.onerror = () => reject(new Error('The imported source video could not be rendered to WebM.'))
      })
      return { width: video.videoWidth, height: video.videoHeight, duration: video.duration, readyState: video.readyState }
    } finally {
      URL.revokeObjectURL(url)
    }
  }, Array.from(videoLayerOutputBytes))
  expect(videoLayerOutput).toMatchObject({ width: 320, height: 180 })
  expect(videoLayerOutput.duration).toBeGreaterThan(0.2)
  expect(videoLayerOutput.readyState).toBeGreaterThanOrEqual(2)
  await page.getByRole('button', { name: 'Close export' }).click()

  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'artifacts/screenshots/18-video-import.png', fullPage: true, animations: 'disabled' })
  await page.reload()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await expect(page.locator('.layer-row').filter({ hasText: 'source' })).toBeVisible()
  await expect(page.locator('.layer-row').filter({ hasText: 'source' })).toContainText('VIDEO')
})

test('exports a bounded animated GIF and browser decodes the output', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).fill('0.5')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('video')
  await page.getByRole('combobox', { name: 'Video format' }).selectOption('gif')
  const dimensions = page.getByRole('combobox', { name: 'Export dimensions' })
  await dimensions.selectOption('gif-optimized')
  await expect(dimensions).toHaveValue('gif-optimized')
  await page.getByRole('spinbutton', { name: 'GIF duration' }).fill('0.5')
  await page.getByRole('combobox', { name: 'GIF frame rate' }).selectOption('10')
  await page.getByRole('combobox', { name: 'GIF palette colors' }).selectOption('64')

  const selectedSize = await dimensions.locator('option:checked').textContent()
  const size = selectedSize?.match(/(\d+) × (\d+)/)
  expect(size).toBeTruthy()
  const expectedWidth = Number(size![1])
  const expectedHeight = Number(size![2])
  expect(expectedWidth).toBeLessThanOrEqual(800)
  expect(expectedHeight).toBeLessThanOrEqual(800)
  expect(expectedWidth * expectedHeight).toBeLessThanOrEqual(480_000)
  await page.screenshot({ path: 'artifacts/screenshots/27-gif-export-settings.png', fullPage: true, animations: 'disabled' })

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export video' }).click()
  await expect(page.getByRole('progressbar', { name: 'Video export progress' })).toBeVisible()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.gif$/i)
  const outputPath = await download.path()
  expect(outputPath).toBeTruthy()
  const bytes = await readFile(outputPath!)
  const metadata = readGifMetadata(bytes)
  expect(metadata).toMatchObject({ width: expectedWidth, height: expectedHeight, frameCount: 5, duration: 0.5 })

  const decoded = await page.evaluate(async (array) => {
    const blob = new Blob([Uint8Array.from(array)], { type: 'image/gif' })
    const url = URL.createObjectURL(blob)
    const image = new Image()
    image.src = url
    try {
      await image.decode()
      return { width: image.naturalWidth, height: image.naturalHeight, complete: image.complete }
    } finally {
      URL.revokeObjectURL(url)
    }
  }, Array.from(bytes))
  expect(decoded).toEqual({ width: expectedWidth, height: expectedHeight, complete: true })
  await expect(page.locator('.timeline-timecode')).toContainText('0.00')
  await expect(page.getByRole('status')).toContainText('GIF animation downloaded')
})

test('builds the GIF palette from representative frames across the animation', async ({ page }) => {
  await openEditor(page)
  const outputBytes = await page.evaluate(async () => {
    const modulePath = '/src/rendering/export/gif-export.ts'
    const { exportTimelineGif } = await import(/* @vite-ignore */ modulePath) as {
      exportTimelineGif: (options: {
        width: number
        height: number
        duration: number
        frameRate: 10
        colorCount: 64
        renderFrame: (time: number, canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) => Promise<void>
      }) => Promise<{ blob: Blob }>
    }
    const result = await exportTimelineGif({
      width: 64,
      height: 64,
      duration: 1,
      frameRate: 10,
      colorCount: 64,
      renderFrame: async (time, canvas, context) => {
        context.fillStyle = time < 0.4 ? '#ff0000' : '#00ff00'
        context.fillRect(0, 0, canvas.width, canvas.height)
      },
    })
    return Array.from(new Uint8Array(await result.blob.arrayBuffer()))
  })
  const palette = readGifGlobalPalette(Buffer.from(outputBytes))
  expect(palette.some(([red, green, blue]) => red > 220 && green < 40 && blue < 40)).toBe(true)
  expect(palette.some(([red, green, blue]) => red < 40 && green > 220 && blue < 40)).toBe(true)
})

test('reports MP4 encoder capability accurately', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).fill('0.25')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('video')
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('160')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('90')
  const formats = page.getByRole('combobox', { name: 'Video format' })
  await expect.poll(async () => formats.locator('option[value="webm"]').isEnabled()).toBe(true)
  const mp4Option = formats.locator('option[value="mp4"]')
  if (await mp4Option.isEnabled()) {
    await formats.selectOption('mp4')
    await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export video' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(/160x90\.mp4$/)
    const outputPath = await download.path()
    const bytes = await readFile(outputPath!)
    const decoded = await page.evaluate(async (array) => {
      const blob = new Blob([Uint8Array.from(array)], { type: 'video/mp4' })
      const url = URL.createObjectURL(blob)
      const video = document.createElement('video')
      video.muted = true
      video.preload = 'auto'
      video.src = url
      try {
        await new Promise<void>((resolve, reject) => {
          video.onloadeddata = () => resolve()
          video.onerror = () => reject(new Error('The browser could not decode its exported MP4.'))
        })
        return { width: video.videoWidth, height: video.videoHeight, duration: video.duration, readyState: video.readyState }
      } finally {
        URL.revokeObjectURL(url)
      }
    }, Array.from(bytes))
    expect(decoded.width).toBe(160)
    expect(decoded.height).toBe(90)
    expect(decoded.duration).toBeGreaterThan(0.2)
    expect(decoded.readyState).toBeGreaterThanOrEqual(2)
  } else {
    await expect(mp4Option).toContainText('unavailable here')
    await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()
    await page.screenshot({ path: 'artifacts/screenshots/28-mp4-unavailable.png', fullPage: true, animations: 'disabled' })
  }
})

test('cancels a timeline video export without producing a file', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).fill('5')
  await timeline.getByRole('spinbutton', { name: 'Timeline duration' }).press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')
  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await page.getByRole('combobox', { name: 'Export kind' }).selectOption('video')
  await page.getByRole('combobox', { name: 'Export dimensions' }).selectOption('custom')
  await page.getByRole('spinbutton', { name: 'Export width' }).fill('320')
  await page.getByRole('spinbutton', { name: 'Export height' }).fill('180')
  await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()

  const noDownload = page.waitForEvent('download', { timeout: 1500 }).then(() => false).catch(() => true)
  await page.getByRole('button', { name: 'Export video' }).click()
  await expect(page.getByRole('progressbar', { name: 'Video export progress' })).toBeVisible()
  await page.getByRole('button', { name: 'Cancel render' }).click()
  await expect(page.getByText('Export cancelled. No file was saved.', { exact: true })).toBeVisible()
  expect(await noDownload).toBe(true)
  await expect(page.locator('.timeline-timecode')).toContainText('0.00')
  await expect(page.getByRole('button', { name: 'Export video' })).toBeEnabled()
})

test.describe('first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('shows the welcome overlay on a first visit and stays dismissed after Start Creating', async ({ page, context }) => {
    await page.addInitScript(() => window.localStorage.removeItem('screenwell.intro-seen'))
    await page.goto('/')
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Create Amazing Mockups' })).toBeVisible()
    await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeHidden()

    await page.getByRole('button', { name: 'Start Creating' }).click()
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toBeHidden()
    await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

    await page.reload()
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toBeHidden()
    await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
    expect(await context.pages().length).toBe(1)
  })
})

test('opens the device catalog from the Device row and applies a device', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: /^Device:/ }).click()
  const catalog = page.getByRole('menu', { name: 'Device catalog' })
  await expect(catalog).toBeVisible()
  await expect(catalog.getByRole('menuitem', { name: /Generic phone/ })).toBeVisible()
  await catalog.getByRole('menuitem', { name: /Classic tablet/ }).click()
  await expect(catalog).toBeHidden()
  await expect(page.getByRole('combobox', { name: 'Device frame' })).toHaveValue('classic-tablet')
})

test('shows the text panel with a working Add action', async ({ page }) => {
  await openEditor(page)
  await page.getByRole('tab', { name: 'Text', exact: false }).click()
  await expect(page.getByRole('heading', { name: 'Text', exact: true })).toBeVisible()
  await expect(page.getByText('Type and style words', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Add text layer' }).click()
  await expect(page.getByRole('textbox', { name: 'Text content' })).toHaveValue('Your text')
})

test('applies a combo preset from the All Combos gallery', async ({ page }) => {
  await openEditor(page)
  await importScreenshot(page)
  await page.getByRole('button', { name: 'Presets' }).click()
  const gallery = page.getByRole('region', { name: 'All combos' })
  await expect(gallery).toBeVisible()
  const card = gallery.getByRole('button', { name: /Browser and phone/ })
  await expect(card).toBeEnabled()
  await card.click()
  await expect(gallery).toBeHidden()
  await expect(page.getByText('2 layers')).toBeVisible()
})
