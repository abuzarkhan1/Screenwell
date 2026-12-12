import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../schemas/project'
import { fitCanvasToViewport, getInitialImageTransform, updateCanvasSize, updateLayerTransform } from './geometry'

describe('scene geometry', () => {
  it('fits an imported image inside the artboard and centers it', () => {
    expect(getInitialImageTransform(1200, 675, 1600, 900)).toEqual({
      x: 600,
      y: 337.5,
      scaleX: 0.51,
      scaleY: 0.51,
      rotation: 0,
    })
  })

  it('fits a canvas into its available viewport while preserving aspect ratio', () => {
    const viewport = fitCanvasToViewport(1200, 675, 1000, 700)
    expect(viewport.scale).toBeCloseTo(0.74)
    expect(viewport.x).toBeCloseTo(56)
    expect(viewport.y).toBeCloseTo(100.25)
  })

  it('returns immutable project updates for transforms and size changes', () => {
    const project = createEmptyProject()
    const layer = {
      id: 'layer_1',
      name: 'Screenshot',
      type: 'image' as const,
      assetId: 'asset_1',
      visible: true,
      locked: false,
      transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      radius: 0,
      shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
    }
    const withLayer = { ...project, layers: [layer] }
    const moved = updateLayerTransform(withLayer, 'layer_1', { x: 640 })
    const resized = updateCanvasSize(moved, 1080, 1080)

    expect(moved.layers[0]?.transform.x).toBe(640)
    expect(withLayer.layers[0]?.transform.x).toBe(600)
    expect(resized.canvas).toEqual({ ...project.canvas, width: 1080, height: 1080 })
  })
})
