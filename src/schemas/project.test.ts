import { describe, expect, it } from 'vitest'
import { createEmptyProject, DEFAULT_DEVICE_3D_SETTINGS, DEVICE_FRAME_STYLES, DEVICE_IDS, ProjectSchema } from './project'

describe('ProjectSchema', () => {
  it('accepts a new versioned project', () => {
    expect(ProjectSchema.safeParse(createEmptyProject()).success).toBe(true)
  })

  it('keeps canvas effects backward-compatible and validates their ranges', () => {
    const project = createEmptyProject()
    expect(project.effects).toEqual({ grain: 0, vignette: 0, texture: 'none', textureIntensity: 28 })

    const { effects: _effects, ...legacyProject } = project
    expect(ProjectSchema.parse(legacyProject).effects).toBeUndefined()
    expect(ProjectSchema.parse({ ...project, effects: { grain: 4, vignette: 8 } }).effects)
      .toEqual({ grain: 4, vignette: 8 })
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: 100, vignette: 0, texture: 'linen', textureIntensity: 100 } }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: -1, vignette: 0 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: 0, vignette: 101 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: 0, vignette: 0, texture: 'metal' } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: 0, vignette: 0, textureIntensity: 101 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, effects: { grain: Number.NaN, vignette: 0 } }).success).toBe(false)
  })

  it('accepts every catalog device in portable projects and rejects unknown devices', () => {
    const project = createEmptyProject()
    const layer = {
      id: 'device-1', name: 'Generic device', type: 'device' as const,
      visible: true, locked: false,
      transform: { x: 600, y: 338, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      deviceId: 'generic-phone' as const,
      orientation: 'portrait' as const, style: 'light' as const,
      screen: { assetId: 'asset-1', crop: { x: 0.5, y: 0.5, zoom: 1 } },
      shadow: { blur: 28, offsetX: 0, offsetY: 18, opacity: 0.18, color: '#182322' },
    }
    for (const deviceId of DEVICE_IDS) {
      expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, deviceId }] }).success, `${deviceId} should validate`).toBe(true)
    }
    for (const style of DEVICE_FRAME_STYLES) {
      const result = ProjectSchema.safeParse({ ...project, layers: [{ ...layer, style }] })
      expect(result.success, `Frame style "${style}" should validate`).toBe(true)
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, deviceId: 'unlisted-device' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, style: 'hologram' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, renderMode: '3d', render3d: DEFAULT_DEVICE_3D_SETTINGS }] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, renderMode: '2d' }] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, renderMode: 'vr' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, render3d: { ...DEFAULT_DEVICE_3D_SETTINGS, rotationY: 90 } }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...layer, render3d: { ...DEFAULT_DEVICE_3D_SETTINGS, lighting: Number.NaN } }] }).success).toBe(false)
  })

  it('accepts bounded local video clip layers and rejects invalid media metadata', () => {
    const project = createEmptyProject()
    const videoLayer = {
      id: 'video-1', name: 'Launch clip', type: 'video' as const, assetId: 'asset-video', visible: true, locked: false,
      transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      width: 1920, height: 1080, duration: 14.5,
      shadow: { blur: 20, offsetX: 0, offsetY: 12, opacity: 0.16, color: '#273b45' },
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [videoLayer] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...videoLayer, duration: 0 }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...videoLayer, width: 9000 }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...videoLayer, assetId: '' }] }).success).toBe(false)
  })

  it('validates versioned animation tracks while preserving legacy projects', () => {
    const project = createEmptyProject()
    const layer = {
      id: 'image-1', name: 'Screen', type: 'image' as const, assetId: 'asset-1', visible: true, locked: false,
      transform: { x: 10, y: 20, scaleX: 1, scaleY: 1, rotation: 0 }, radius: 0,
      shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
    }
    const frame = (id: string, time: number, x: number) => ({
      id, time, transform: { ...layer.transform, x }, opacity: 1, easing: 'linear' as const,
    })
    const timeline = {
      version: 1 as const,
      duration: 2,
      frameRate: 30 as const,
      tracks: [{ id: 'track-1', layerId: layer.id, keyframes: [frame('start', 0, 10), frame('end', 2, 200)] }],
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [layer], timeline }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [layer] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [layer], timeline: { ...timeline, tracks: [{ ...timeline.tracks[0]!, layerId: 'missing', keyframes: timeline.tracks[0]!.keyframes }] } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [layer], timeline: { ...timeline, duration: 1 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [layer], timeline: { ...timeline, tracks: [{ ...timeline.tracks[0]!, keyframes: [frame('late', 1, 20), frame('early', 0.5, 30)] }] } }).success).toBe(false)
  })

  it('rejects invalid dimensions and unsupported schema versions', () => {
    const project = createEmptyProject()
    expect(ProjectSchema.safeParse({ ...project, canvas: { ...project.canvas, width: 0 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, schemaVersion: 2 }).success).toBe(false)
  })

  it('rejects unsafe or malformed colors from project files', () => {
    const project = createEmptyProject()
    expect(ProjectSchema.safeParse({
      ...project,
      canvas: { ...project.canvas, background: { type: 'solid', color: 'url(https://example.com)' } },
    }).success).toBe(false)
  })

  it('accepts bounded radial gradients and requires ordered color stops', () => {
    const project = createEmptyProject()
    const background = {
      type: 'radial' as const,
      centerX: 0.4,
      centerY: 0.65,
      radius: 0.9,
      stops: [{ offset: 0, color: '#ffffff' }, { offset: 0.5, color: '#9bb5e8' }, { offset: 1, color: '#17252c' }],
    }
    expect(ProjectSchema.safeParse({ ...project, canvas: { ...project.canvas, background } }).success).toBe(true)
    expect(ProjectSchema.safeParse({
      ...project,
      canvas: { ...project.canvas, background: { ...background, stops: [background.stops[1], background.stops[0], background.stops[2]] } },
    }).success).toBe(false)
    expect(ProjectSchema.safeParse({
      ...project,
      canvas: { ...project.canvas, background: { ...background, radius: 3 } },
    }).success).toBe(false)
  })

  it('allows the exact safe area limit and rejects dimensions beyond the maximum', () => {
    const project = createEmptyProject()
    expect(ProjectSchema.safeParse({
      ...project,
      canvas: { ...project.canvas, width: 4000, height: 4000 },
    }).success).toBe(true)
    expect(ProjectSchema.safeParse({
      ...project,
      canvas: { ...project.canvas, width: 4001, height: 4000 },
    }).success).toBe(false)
  })

  it('keeps image adjustments backward-compatible and validates their ranges', () => {
    const project = createEmptyProject()
    const image = {
      id: 'image-1', name: 'Screen', type: 'image' as const, assetId: 'asset-1', visible: true, locked: false,
      transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 }, radius: 0,
      shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [image] }).success).toBe(true)
    const adjustments = { blur: 18, brightness: 0.2, contrast: 24, saturation: -0.3 }
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...image, adjustments }] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...image, adjustments: { ...adjustments, blur: 49 } }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...image, adjustments: { ...adjustments, brightness: Number.NaN } }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...image, adjustments: { ...adjustments, contrast: 101 } }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...image, adjustments: { ...adjustments, saturation: -1.1 } }] }).success).toBe(false)
  })

  it('accepts bounded text layer styles and rejects invalid fields', () => {
    const project = createEmptyProject()
    const textLayer = {
      id: 'text-1', name: 'Headline', type: 'text' as const, visible: true, locked: false,
      transform: { x: 600, y: 300, scaleX: 1, scaleY: 1, rotation: 0 },
      text: 'Launch day', width: 720, height: 120, fontFamily: 'Inter Variable' as const,
      fontSize: 84, fontWeight: 'bold' as const, lineHeight: 1.2, align: 'center' as const, color: '#17252c',
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [textLayer] }).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...textLayer, width: Number.POSITIVE_INFINITY }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...textLayer, fontFamily: 'Comic Sans' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...textLayer, color: 'url(javascript:alert(1))' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...textLayer, text: 'x'.repeat(501) }] }).success).toBe(false)
  })

  it('accepts each supported shape layer and rejects unsafe dimensions and colors', () => {
    const project = createEmptyProject()
    const shape = {
      id: 'shape-1', name: 'Rectangle', type: 'shape' as const, visible: true, locked: false,
      transform: { x: 600, y: 300, scaleX: 1, scaleY: 1, rotation: 0 },
      kind: 'rect' as const, width: 420, height: 260, fill: '#dbe8ff', stroke: '#4e74d8',
      strokeWidth: 4, opacity: 1, cornerRadius: 24,
    }
    for (const kind of ['rect', 'ellipse', 'line', 'arrow', 'callout'] as const) {
      expect(ProjectSchema.safeParse({ ...project, layers: [{ ...shape, kind }] }).success).toBe(true)
    }
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...shape, height: Number.NaN }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...shape, stroke: 'red' }] }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...project, layers: [{ ...shape, opacity: 1.1 }] }).success).toBe(false)
  })

  it('accepts an audio track and rejects an invalid volume', () => {
    const base = createEmptyProject()
    const withAudio = {
      ...base,
      audio: { assetId: 'asset_audio', name: 'Intro score', duration: 12.5, offset: 0, volume: 0.8 },
    }
    expect(ProjectSchema.safeParse(withAudio).success).toBe(true)
    expect(ProjectSchema.safeParse({ ...withAudio, audio: { ...withAudio.audio, volume: 2 } }).success).toBe(false)
    expect(ProjectSchema.safeParse({ ...withAudio, audio: { ...withAudio.audio, duration: -1 } }).success).toBe(false)
  })
})
