import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../schemas/project'
import { applyLayoutPreset, makeDeviceLayerFromImage } from './layout-presets'

function imageLayer(id: string, assetId: string, x: number): {
  id: string
  name: string
  type: 'image'
  assetId: string
  visible: boolean
  locked: boolean
  transform: { x: number; y: number; scaleX: number; scaleY: number; rotation: number }
  radius: number
  shadow: { blur: number; offsetX: number; offsetY: number; opacity: number; color: string }
} {
  return {
    id,
    name: 'Product screen',
    type: 'image',
    assetId,
    visible: true,
    locked: false,
    transform: { x, y: 300, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
    radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }
}

describe('layout presets', () => {
  it('converts a selected screenshot into a single editable device layer', () => {
    const project = createEmptyProject()
    project.layers = [imageLayer('screen-a', 'asset-a', 200)]
    const next = applyLayoutPreset(project, 'screen-a', 'phone-center')

    expect(next.layers).toHaveLength(1)
    expect(next.layers[0]).toMatchObject({ type: 'device', deviceId: 'generic-phone', screen: { assetId: 'asset-a' } })
    expect(next.layers[0]?.transform).toMatchObject({ x: 600, y: 459, rotation: 0 })
    expect(project.layers[0]?.type).toBe('image')
  })

  it('creates multiple independent frames with a shared local screen asset', () => {
    const project = createEmptyProject()
    project.layers = [imageLayer('screen-a', 'asset-a', 200), imageLayer('screen-b', 'asset-b', 900)]
    const next = applyLayoutPreset(project, 'screen-a', 'phone-pair')

    expect(next.layers).toHaveLength(3)
    expect(next.layers.filter((layer) => layer.type === 'device')).toHaveLength(2)
    expect(next.layers.slice(0, 2).map((layer) => layer.type === 'device' ? layer.screen.assetId : '')).toEqual(['asset-a', 'asset-a'])
    expect(next.layers[2]?.id).toBe('screen-b')
  })

  it('creates tablet, desktop and mixed-size layouts from one local screen asset', () => {
    const project = createEmptyProject()
    project.layers = [imageLayer('screen-a', 'asset-a', 600)]

    const tablet = applyLayoutPreset(project, 'screen-a', 'tablet-center')
    expect(tablet.layers).toHaveLength(1)
    expect(tablet.layers[0]).toMatchObject({ type: 'device', deviceId: 'generic-tablet', screen: { assetId: 'asset-a' } })

    const desktop = applyLayoutPreset(project, 'screen-a', 'desktop-stage')
    expect(desktop.layers[0]).toMatchObject({ type: 'device', deviceId: 'generic-desktop', screen: { assetId: 'asset-a' } })

    const mixed = applyLayoutPreset(project, 'screen-a', 'tablet-phone')
    expect(mixed.layers).toHaveLength(2)
    expect(mixed.layers.map((layer) => layer.type === 'device' ? layer.deviceId : null)).toEqual(['generic-tablet', 'generic-phone'])
  })

  it('preserves media and keeps device names and orientation valid while switching variants', () => {
    const project = createEmptyProject()
    const source = imageLayer('screen-a', 'asset-a', 600)
    const phone = makeDeviceLayerFromImage(source, 'notched-phone', project)
    const watch = makeDeviceLayerFromImage({ ...phone, name: 'Notched phone · Product screen', orientation: 'landscape' }, 'generic-watch', project)
    const tablet = makeDeviceLayerFromImage(watch, 'classic-tablet', project)

    expect(phone).toMatchObject({ id: 'screen-a', type: 'device', deviceId: 'notched-phone', screen: { assetId: 'asset-a' } })
    expect(watch).toMatchObject({ deviceId: 'generic-watch', name: 'Apple Watch Ultra · Product screen', orientation: 'portrait', screen: { assetId: 'asset-a' } })
    expect(tablet).toMatchObject({ deviceId: 'classic-tablet', name: 'iPad Pro 13 (M5) · Product screen', orientation: 'portrait' })
    expect(tablet.transform.scaleX).toBeGreaterThan(0)
  })

  it('builds the phone-and-watch and tablet-phone-watch combos from one screen', () => {
    const project = createEmptyProject()
    project.layers = [imageLayer('screen-a', 'asset-a', 600)]

    const pair = applyLayoutPreset(project, 'screen-a', 'phone-watch')
    expect(pair.layers.map((layer) => layer.type === 'device' ? layer.deviceId : null)).toEqual(['generic-phone', 'generic-watch'])

    const trio = applyLayoutPreset(project, 'screen-a', 'tablet-phone-watch')
    expect(trio.layers.map((layer) => layer.type === 'device' ? layer.deviceId : null)).toEqual(['generic-tablet', 'generic-phone', 'generic-watch'])
    expect(trio.layers.every((layer) => layer.type !== 'device' || layer.screen.assetId === 'asset-a')).toBe(true)
  })
})
