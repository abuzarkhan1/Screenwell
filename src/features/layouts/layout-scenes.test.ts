import { describe, expect, it } from 'vitest'
import { createEmptyProject, ProjectSchema, type DeviceLayer, type ImageLayer } from '../../schemas/project'
import { makeDeviceLayerFromImage } from './layout-presets'
import { applyLayoutScene } from './layout-scenes'
import { CANVAS_SIZE_PRESETS } from './canvas-sizes'
import { EXPORT_SIZE_PRESETS } from '../export/export-presets'
import { BACKGROUND_COLLECTION_CATEGORIES, BACKGROUND_COLLECTIONS } from '../../rendering/backgrounds/background-collections'
import { planarTiltTransform, videoSeekTime } from '../../rendering/scene/geometry'
import { FONT_LIBRARY, resolveWeight, supportedWeights } from '../../rendering/fonts/font-library'

function makeImageLayer(): ImageLayer {
  return {
    id: 'img-1',
    name: 'Hero screenshot',
    type: 'image',
    assetId: 'asset-1',
    frameStyle: 'none',
    visible: true,
    locked: false,
    transform: { x: 200, y: 180, scaleX: 1, scaleY: 1, rotation: 12 },
    radius: 16,
    shadow: { blur: 20, offsetX: 0, offsetY: 10, opacity: 0.2, color: '#000000' },
  }
}

describe('layout scenes and device metadata preservation', () => {
  it('keeps plain ImageLayer as screenshot on phone-center and phone-tilt layouts', () => {
    const project = ProjectSchema.parse({
      ...createEmptyProject(),
      layers: [makeImageLayer()],
    })

    const tilted = applyLayoutScene(project, 'img-1', 'phone-tilt')
    expect(tilted.layers).toHaveLength(1)
    expect(tilted.layers[0]?.type).toBe('image')
    expect(tilted.layers[0]?.transform.rotation).toBe(-8)
    expect(tilted.layers[0]?.transform.x).toBe(project.canvas.width / 2)
    expect((tilted.layers[0] as ImageLayer).perspective).toEqual({ rotationX: 6, rotationY: -22, distance: 1.6 })

    const centered = applyLayoutScene(tilted, 'img-1', 'phone-center')
    expect(centered.layers[0]?.type).toBe('image')
    expect(centered.layers[0]?.transform.rotation).toBe(0)
    expect((centered.layers[0] as ImageLayer).perspective).toBeUndefined()
  })

  it('preserves finish and browser chrome when switching devices', () => {
    const project = createEmptyProject()
    const sourceBrowser: DeviceLayer = {
      id: 'dev-1',
      name: 'Browser · Landing',
      type: 'device',
      deviceId: 'generic-browser',
      orientation: 'portrait',
      style: 'dark',
      finish: 'burgundy',
      chrome: {
        variant: 'safari',
        theme: 'dark',
        address: 'app.shots.so',
        uiScale: 1.15,
      },
      screen: { assetId: 'asset-1', crop: { x: 0.5, y: 0.5, zoom: 1 } },
      visible: true,
      locked: false,
      transform: { x: 600, y: 450, scaleX: 1, scaleY: 1, rotation: 0 },
      shadow: { blur: 24, offsetX: 0, offsetY: 14, opacity: 0.2, color: '#000000' },
    }

    const swappedBrowser = makeDeviceLayerFromImage(sourceBrowser, 'compact-browser', project)
    expect(swappedBrowser.finish).toBe('burgundy')
    expect(swappedBrowser.chrome).toEqual(sourceBrowser.chrome)

    const swappedPhone = makeDeviceLayerFromImage(sourceBrowser, 'generic-phone', project)
    expect(swappedPhone.finish).toBe('burgundy')
    expect(swappedPhone.chrome).toBeUndefined()
  })

  it('provides all 10 font families with valid weight support and snapping', () => {
    expect(FONT_LIBRARY).toHaveLength(10)
    expect(supportedWeights('Anton')).toEqual([400])
    expect(supportedWeights('Instrument Serif')).toEqual([400])
    expect(resolveWeight('Anton', 700)).toBe(400)
    expect(resolveWeight('Inter Variable', 'bold')).toBe(700)
  })

  it('creates editable blank partner devices on multi-device combo and pair layouts', () => {
    const project = ProjectSchema.parse({
      ...createEmptyProject(),
      layers: [makeImageLayer()],
    })

    const browserPhone = applyLayoutScene(project, 'img-1', 'browser-phone')
    expect(browserPhone.layers).toHaveLength(2)
    expect(browserPhone.layers[0]).toMatchObject({ type: 'device', deviceId: 'generic-browser', screen: { assetId: 'asset-1' } })
    expect(browserPhone.layers[1]).toMatchObject({ type: 'device', deviceId: 'generic-phone', screen: { assetId: '' } })

    const laptopTrio = applyLayoutScene(project, 'img-1', 'laptop-tablet-phone')
    expect(laptopTrio.layers).toHaveLength(3)
    expect(laptopTrio.layers[0]).toMatchObject({ type: 'device', deviceId: 'generic-laptop', screen: { assetId: 'asset-1' } })
    expect(laptopTrio.layers[1]).toMatchObject({ type: 'device', deviceId: 'generic-tablet', screen: { assetId: '' } })
    expect(laptopTrio.layers[2]).toMatchObject({ type: 'device', deviceId: 'generic-phone', screen: { assetId: '' } })
  })

  it('computes planar tilt foreshortening and covers collections and platform size targets', () => {
    expect(planarTiltTransform(null)).toEqual({ scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 })
    const tilted = planarTiltTransform({ rotationX: 12, rotationY: -22, distance: 1.4 })
    expect(tilted.scaleX).toBeLessThan(1)
    expect(tilted.scaleY).toBeLessThan(1)
    expect(tilted.skewY).toBeGreaterThan(0)

    expect(new Set(BACKGROUND_COLLECTIONS.map((item) => item.category))).toEqual(
      new Set(BACKGROUND_COLLECTION_CATEGORIES),
    )
    expect(CANVAS_SIZE_PRESETS.some((item) => item.width === 1500 && item.height === 500)).toBe(true)
    expect(CANVAS_SIZE_PRESETS.some((item) => item.width === 1000 && item.height === 2100)).toBe(true)
    expect(EXPORT_SIZE_PRESETS.some((item) => item.width === 1920 && item.height === 1440)).toBe(true)

    expect(videoSeekTime(1.5, 4, 2)).toBe(3)
    expect(videoSeekTime(3, 4, 2)).toBe(4)
    expect(videoSeekTime(-1, 4, 0.5)).toBe(0)
  })
})
