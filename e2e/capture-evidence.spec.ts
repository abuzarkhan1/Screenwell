import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const evidenceDirectory = join(process.cwd(), 'artifacts', 'screenshots')

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('screenwell.intro-seen', '1'))
})

async function makeInputArtwork(page: import('@playwright/test').Page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 840
    canvas.height = 560
    const context = canvas.getContext('2d')!
    const gradient = context.createLinearGradient(0, 0, 840, 560)
    gradient.addColorStop(0, '#eef3ff')
    gradient.addColorStop(1, '#dce8ff')
    context.fillStyle = gradient
    context.fillRect(0, 0, 840, 560)
    context.fillStyle = '#ffffff'
    context.beginPath()
    context.roundRect(72, 64, 696, 432, 28)
    context.fill()
    context.fillStyle = '#17233d'
    context.font = '600 30px system-ui'
    context.fillText('Product overview', 112, 126)
    context.fillStyle = '#75819a'
    context.font = '18px system-ui'
    context.fillText('A local image used to exercise the editor', 112, 164)
    context.fillStyle = '#556ee6'
    context.beginPath()
    context.roundRect(112, 210, 276, 190, 18)
    context.fill()
    context.fillStyle = '#ffffff'
    context.font = '600 20px system-ui'
    context.fillText('Weekly activity', 136, 250)
    context.fillStyle = '#dbe2ff'
    for (let index = 0; index < 6; index += 1) {
      const height = 48 + ((index * 29) % 92)
      context.beginPath()
      context.roundRect(144 + index * 34, 370 - height, 18, height, 9)
      context.fill()
    }
    context.fillStyle = '#f1f3f8'
    context.beginPath()
    context.roundRect(420, 210, 300, 84, 16)
    context.fill()
    context.beginPath()
    context.roundRect(420, 316, 300, 84, 16)
    context.fill()
    context.fillStyle = '#17233d'
    context.font = '600 18px system-ui'
    context.fillText('Active projects', 444, 246)
    context.fillText('Exports this week', 444, 352)
    context.fillStyle = '#556ee6'
    context.font = '600 28px system-ui'
    context.fillText('12', 444, 278)
    context.fillText('38', 444, 384)
    return canvas.toDataURL('image/png')
  })

  return Buffer.from(dataUrl.split(',')[1]!, 'base64')
}

async function capture(page: import('@playwright/test').Page, filename: string) {
  await page.screenshot({ path: join(evidenceDirectory, filename), fullPage: true, animations: 'disabled' })
}

test('captures genuine running-app screenshots for completed local editor workflows', async ({ page }) => {
  await mkdir(evidenceDirectory, { recursive: true })
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()
  await capture(page, '01-empty-editor.png')

  const artwork = await makeInputArtwork(page)
  await page.locator('input[aria-label="Select a media file"]').setInputFiles({
    name: 'product-overview.png',
    mimeType: 'image/png',
    buffer: artwork,
  })
  await expect(page.getByRole('button', { name: /product-overview.*image/i })).toBeVisible()
  await capture(page, '02-imported-canvas.png')

  await page.getByRole('combobox', { name: 'Create device frame' }).selectOption('generic-phone')
  await expect(page.getByRole('combobox', { name: 'Device orientation' })).toHaveValue('portrait')
  await capture(page, '03-device-mockup.png')

  const deviceFrame = page.getByRole('combobox', { name: 'Device frame' })
  await deviceFrame.selectOption('generic-tablet')
  await page.getByRole('combobox', { name: 'Device orientation' }).selectOption('landscape')
  await capture(page, '10-tablet-mockup.png')
  await deviceFrame.selectOption('generic-desktop')
  await expect(page.getByRole('combobox', { name: 'Device orientation' })).toHaveCount(0)
  await capture(page, '11-desktop-mockup.png')
  await deviceFrame.selectOption('generic-phone')
  await page.getByRole('combobox', { name: 'Device orientation' }).selectOption('portrait')

  await page.getByRole('combobox', { name: 'Background type' }).selectOption('linear')
  await expect(page.getByRole('slider', { name: 'Gradient angle' })).toBeVisible()
  await page.getByRole('button', { name: 'Extract palette' }).click()
  await expect(page.locator('.palette-swatch').first()).toBeVisible()
  await capture(page, '04-background-palette.png')

  await page.getByRole('button', { name: /Across devices/ }).click()
  await expect(page.getByText('2 layers')).toBeVisible()
  await capture(page, '05-multi-device-layout.png')

  await page.getByRole('button', { name: 'Add text layer' }).click()
  const textContent = page.getByRole('textbox', { name: 'Text content' })
  await textContent.fill('Launch with clarity')
  await textContent.press('Tab')
  await capture(page, '06-typography-layer.png')

  await page.getByRole('combobox', { name: 'Add shape layer' }).selectOption('arrow')
  await expect(page.getByRole('combobox', { name: 'Shape type' })).toHaveValue('arrow')
  await capture(page, '07-shape-layer.png')

  await page.getByRole('button', { name: 'Projects', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Projects' })).toBeVisible()
  await capture(page, '08-project-management.png')
  await page.getByRole('button', { name: 'Close projects' }).click()

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Export image' })).toBeVisible()
  await capture(page, '09-export-settings.png')
})
