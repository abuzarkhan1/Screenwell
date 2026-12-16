import { expect, test } from '@playwright/test'

/**
 * G133 / G138 — playback clock and playhead alignment.
 *
 * The original defect: the transport toggled `timelinePlaying` but no mounted component ran
 * a frame loop, so pressing Play left the timecode frozen. The playhead line also trailed the
 * ruler by ~114px because the overlay used a bare flex gutter instead of the lane grid.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('screenwell.intro-seen', '1'))
})

async function openEditorWithMotion(page: import('@playwright/test').Page) {
  await page.goto('/')
  const start = page.getByRole('button', { name: 'Start Creating' })
  if (await start.isVisible()) await start.click()
  await expect(page.getByText('SAVED ON THIS DEVICE', { exact: true })).toBeVisible()

  const screenImage = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 390
    canvas.height = 844
    const context = canvas.getContext('2d')!
    context.fillStyle = '#f5f7fb'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#556ee6'
    context.beginPath()
    context.roundRect(42, 148, 306, 156, 18)
    context.fill()
    return canvas.toDataURL('image/png')
  })
  const buffer = Buffer.from(screenImage.split(',')[1]!, 'base64')
  await page.locator('input[aria-label="Select a media file"]').setInputFiles({
    name: 'screen.png',
    mimeType: 'image/png',
    buffer,
  })
  await expect(page.getByRole('button', { name: /screen.*image/i })).toBeVisible()

  await page.getByRole('button', { name: 'Animate' }).click()
  const timeline = page.getByTestId('animation-timeline')
  await expect(timeline).toBeVisible()
  const duration = timeline.getByRole('spinbutton', { name: 'Timeline duration in seconds' })
  await duration.fill('4')
  await duration.press('Enter')
  await timeline.getByRole('combobox', { name: 'Motion preset' }).selectOption('rise')
  return timeline
}

test('Play advances the clock and Pause holds the position', async ({ page }) => {
  const timeline = await openEditorWithMotion(page)
  const timecode = page.locator('.timeline-timecode')
  const play = page.getByRole('button', { name: 'Play animation' })

  await expect(timecode).toContainText('0.00')
  await play.click()

  // The clock must move on its own within a couple of frames.
  await expect(timecode).not.toContainText('0.00', { timeout: 3000 })
  const duringPlay = Number((await timecode.textContent())?.match(/[\d.]+/)?.[0] ?? '0')
  expect(duringPlay).toBeGreaterThan(0)

  await page.waitForTimeout(400)
  const later = Number((await timecode.textContent())?.match(/[\d.]+/)?.[0] ?? '0')
  expect(later).toBeGreaterThan(duringPlay)

  await page.getByRole('button', { name: 'Pause animation' }).click()
  const paused = Number((await timecode.textContent())?.match(/[\d.]+/)?.[0] ?? '0')
  await page.waitForTimeout(400)
  const stillPaused = Number((await timecode.textContent())?.match(/[\d.]+/)?.[0] ?? '0')
  expect(stillPaused).toBeCloseTo(paused, 1)

  await page.screenshot({ path: 'artifacts/screenshots/impl-partials/playback-running.png' })
  void timeline
})

test('the lane playhead aligns with the ruler playhead', async ({ page }) => {
  const timeline = await openEditorWithMotion(page)
  const ruler = timeline.getByRole('slider', { name: 'Timeline playhead' })

  // Seek to a known fraction of the duration, then compare both playhead x positions.
  const box = await ruler.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height / 2)

  const rulerHead = await timeline.locator('.motion-playhead').first().boundingBox()
  const laneHead = await timeline.locator('.motion-playhead-line').first().boundingBox()
  expect(rulerHead).not.toBeNull()
  expect(laneHead).not.toBeNull()

  // Before the fix this gap was ~114px. Allow a couple of pixels for the 1.5px line width.
  expect(Math.abs(rulerHead!.x - laneHead!.x)).toBeLessThan(4)
})
