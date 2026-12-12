import { describe, expect, it } from 'vitest'
import { createEmptyProject, type ImageLayer } from '../../schemas/project'
import { applyStarterTemplate, STARTER_TEMPLATES } from './starter-templates'

function imageLayer(id: string, assetId: string): ImageLayer {
  return {
    id,
    name: `Screen ${id}`,
    type: 'image',
    assetId,
    visible: true,
    locked: false,
    transform: { x: 200, y: 300, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
    radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }
}

describe('built-in starter templates', () => {
  it('provides a stable original catalog with unique ids', () => {
    expect(STARTER_TEMPLATES.length).toBeGreaterThanOrEqual(8)
    expect(new Set(STARTER_TEMPLATES.map((template) => template.id)).size).toBe(STARTER_TEMPLATES.length)
    expect(STARTER_TEMPLATES.every((template) => template.name.length > 0)).toBe(true)
  })

  it('applies the selected composition, style, background and effects as one immutable project change', () => {
    const project = createEmptyProject()
    const selected = imageLayer('screen-a', 'asset-a')
    const unrelated = imageLayer('screen-b', 'asset-b')
    project.layers = [selected, unrelated]
    project.canvas.background = { type: 'solid', color: '#f6f8f6' }

    const application = applyStarterTemplate(project, selected.id, 'soft-launch')

    expect(application).not.toBeNull()
    expect(application?.project.layers).toHaveLength(3)
    expect(application?.project.layers[0]).toMatchObject({
      type: 'device',
      deviceId: 'generic-phone',
      style: 'liquid-glass',
      screen: { assetId: 'asset-a' },
    })
    expect(application?.project.layers[1]).toMatchObject({ type: 'device', screen: { assetId: 'asset-a' } })
    expect(application?.project.layers[2]).toBe(unrelated)
    expect(application?.selectedLayerId).toBe(application?.project.layers[0]?.id)
    expect(application?.project.canvas.background).toMatchObject({ type: 'linear', angle: 138 })
    expect(application?.project.effects).toMatchObject({ vignette: 8 })
    expect(project.layers).toEqual([selected, unrelated])
    expect(project.canvas.background).toEqual({ type: 'solid', color: '#f6f8f6' })
  })

  it('remaps selected-layer animation to the first generated device', () => {
    const project = createEmptyProject()
    project.layers = [imageLayer('screen-a', 'asset-a')]
    project.timeline = {
      version: 1,
      duration: 4,
      frameRate: 30,
      tracks: [{
        id: 'track-a',
        layerId: 'screen-a',
        keyframes: [{
          id: 'keyframe-a',
          time: 0,
          transform: { x: 600, y: 340, scaleX: 1, scaleY: 1, rotation: 0 },
          opacity: 1,
          easing: 'linear',
        }],
      }],
    }

    const application = applyStarterTemplate(project, 'screen-a', 'cloudline')

    expect(application?.project.timeline?.tracks[0]?.layerId).toBe(application?.selectedLayerId)
  })

  it('rejects missing, unknown, locked, unsupported and over-capacity applications without changing the project', () => {
    const project = createEmptyProject()
    const selected = imageLayer('screen-a', 'asset-a')
    project.layers = [selected]

    expect(applyStarterTemplate(project, null, 'cloudline')).toBeNull()
    expect(applyStarterTemplate(project, selected.id, 'not-a-template')).toBeNull()
    expect(applyStarterTemplate(project, 'missing-layer', 'cloudline')).toBeNull()
    expect(applyStarterTemplate({ ...project, layers: [{ ...selected, locked: true }] }, selected.id, 'cloudline')).toBeNull()
    expect(applyStarterTemplate({ ...project, layers: Array.from({ length: 100 }, (_, index) => imageLayer(`screen-${index}`, `asset-${index}`)) }, 'screen-0', 'the-sequence')).toBeNull()
    expect(project.layers).toEqual([selected])
  })
})
