import { describe, expect, it } from 'vitest'
import { createEmptyProject, ProjectSchema, type AnimationKeyframe, type Project } from '../../schemas/project'
import { quantizeTimelineTime, sampleProjectAnimation } from './keyframe-engine'

function makeAnimatedProject(easing: AnimationKeyframe['easing'] = 'linear'): Project {
  const project = createEmptyProject()
  const layer = {
    id: 'layer-a', name: 'Screen', type: 'image' as const, assetId: 'asset-a', visible: true, locked: false,
    transform: { x: 100, y: 200, scaleX: 1, scaleY: 1, rotation: 0 }, radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }
  const keyframe = (id: string, time: number, x: number, opacity: number): AnimationKeyframe => ({
    id,
    time,
    transform: { x, y: 200, scaleX: 1, scaleY: 1, rotation: 0 },
    opacity,
    easing,
  })
  return ProjectSchema.parse({
    ...project,
    layers: [layer],
    timeline: {
      version: 1,
      duration: 2,
      frameRate: 30,
      tracks: [{ id: 'track-a', layerId: 'layer-a', keyframes: [keyframe('start', 0, 100, 0), keyframe('end', 2, 300, 1)] }],
    },
  })
}

describe('keyframe engine', () => {
  it('interpolates layer transforms and opacity deterministically at arbitrary times', () => {
    const project = makeAnimatedProject()
    const forward = [0.5, 1, 1.5].map((time) => sampleProjectAnimation(project, time).get('layer-a'))
    const reverse = [1.5, 1, 0.5].map((time) => sampleProjectAnimation(project, time).get('layer-a')).reverse()

    expect(forward).toEqual(reverse)
    expect(forward[0]).toMatchObject({ transform: { x: 150 }, opacity: 0.25 })
    expect(forward[1]).toMatchObject({ transform: { x: 200 }, opacity: 0.5 })
    expect(forward[2]).toMatchObject({ transform: { x: 250 }, opacity: 0.75 })
  })

  it('applies easing and clamps times to the project duration', () => {
    const project = makeAnimatedProject('ease-in')
    expect(sampleProjectAnimation(project, 1).get('layer-a')?.transform.x).toBe(125)
    expect(sampleProjectAnimation(project, -1).get('layer-a')?.transform.x).toBe(100)
    expect(sampleProjectAnimation(project, 8).get('layer-a')?.transform.x).toBe(300)
  })

  it('interpolates partial 3D camera keyframes against the device defaults', () => {
    const project = createEmptyProject()
    const device = {
      id: 'device-a', name: 'Phone', type: 'device' as const, visible: true, locked: false,
      transform: { x: 600, y: 338, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      deviceId: 'generic-phone' as const, orientation: 'portrait' as const, style: 'light' as const, renderMode: '3d' as const,
      screen: { assetId: 'asset-a', crop: { x: 0.5, y: 0.5, zoom: 1 } },
      shadow: { blur: 28, offsetX: 0, offsetY: 18, opacity: 0.18, color: '#182322' },
    }
    const keyframe = (id: string, time: number, rotationY: number): AnimationKeyframe => ({
      id,
      time,
      transform: device.transform,
      opacity: 1,
      camera: { rotationY },
      easing: 'linear',
    })
    const animated = ProjectSchema.parse({
      ...project,
      layers: [device],
      timeline: { version: 1, duration: 2, frameRate: 30, tracks: [{ id: 'track-a', layerId: device.id, keyframes: [keyframe('a', 0, -30), keyframe('b', 2, 30)] }] },
    })

    expect(sampleProjectAnimation(animated, 1).get(device.id)?.camera).toMatchObject({ rotationX: 8, rotationY: 0, perspective: 1.12, lighting: 1 })
  })

  it('quantizes seeks to frame boundaries and returns no poses for legacy projects', () => {
    expect(quantizeTimelineTime(0.101, 30)).toBeCloseTo(0.1)
    expect(quantizeTimelineTime(Number.NaN, 30)).toBe(0)
    expect(sampleProjectAnimation(createEmptyProject(), 1).size).toBe(0)
  })
})
