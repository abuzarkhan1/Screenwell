import { describe, expect, it } from 'vitest'
import {
  AnimationClipSchema,
  createEmptyProject,
  ProjectSchema,
  type AnimationClip,
  type Project,
  type TextLayer,
} from '../../schemas/project'
import { projectHasMotion, sampleClipEffect, sampleProjectClips, sampleTextClipUnits } from './clip-engine'

function makeTextLayer(text = 'Launch fast\ntoday'): TextLayer {
  return {
    id: 'text-a',
    name: 'Headline',
    type: 'text',
    text,
    fontFamily: 'Inter Variable',
    fontSize: 64,
    fontWeight: 'bold',
    fontStyle: 'normal',
    lineHeight: 1.1,
    letterSpacing: 0,
    color: '#111111',
    align: 'center',
    width: 600,
    height: 180,
    visible: true,
    locked: false,
    transform: { x: 600, y: 450, scaleX: 1, scaleY: 1, rotation: 0 },
  }
}

function makeClip(overrides: Partial<AnimationClip> = {}): AnimationClip {
  return AnimationClipSchema.parse({
    id: 'clip-1',
    layerId: 'text-a',
    phase: 'enter',
    effect: 'slide-up',
    start: 0,
    duration: 2,
    speed: 1,
    response: 'smooth',
    amount: 1,
    textUnit: 'block',
    stagger: 0.4,
    mirror: false,
    linkedToEnd: false,
    ...overrides,
  })
}

function makeProjectWithClips(clips: AnimationClip[], layer = makeTextLayer()): Project {
  const base = createEmptyProject()
  return ProjectSchema.parse({
    ...base,
    layers: [layer],
    timeline: {
      version: 1,
      duration: 6,
      frameRate: 30,
      tracks: [],
      clips,
    },
  })
}

describe('clip engine', () => {
  it('scales clip window duration by clip.speed', () => {
    const project = makeProjectWithClips([makeClip({ start: 0, duration: 2, speed: 2 })])

    // Effective duration is 2 / 2 = 1.0s: settled by t=1.1s, still active at t=0.5s
    const mid = sampleProjectClips(project, 0.5).layers.get('text-a')
    const settled = sampleProjectClips(project, 1.1).layers.get('text-a')

    expect(mid?.progress).toBeCloseTo(0.5, 4)
    expect(mid?.offsetY).toBeGreaterThan(0)
    expect(settled?.opacity).toBeCloseTo(1, 4)
    expect(settled?.offsetY).toBeCloseTo(0, 4)
  })

  it('synthesizes a mirrored exit clip at timeline end when mirror is true', () => {
    const project = makeProjectWithClips([
      makeClip({ start: 0, duration: 1, speed: 1, mirror: true, effect: 'fade' }),
    ])

    const resting = sampleProjectClips(project, 3)
    const leaving = sampleProjectClips(project, 5.5)
    const exited = sampleProjectClips(project, 6)

    expect(resting.layers.get('text-a')?.opacity).toBeCloseTo(1, 4)
    expect(leaving.layers.get('text-a')?.opacity).toBeGreaterThan(0)
    expect(leaving.layers.get('text-a')?.opacity).toBeLessThan(1)
    expect(exited.hiddenLayers.has('text-a')).toBe(true)
    expect(projectHasMotion(project)).toBe(true)
  })

  it('returns null from sampleTextClipUnits for block clips and staggers word/letter/line units', () => {
    const textLayer = makeTextLayer('One two\nthree')

    const blockProject = makeProjectWithClips([makeClip({ textUnit: 'block' })], textLayer)
    expect(sampleTextClipUnits(blockProject, textLayer, 0.5)).toBeNull()

    const wordProject = makeProjectWithClips(
      [makeClip({ start: 0, duration: 2, textUnit: 'word', stagger: 0.5, effect: 'fade' })],
      textLayer,
    )
    const words = sampleTextClipUnits(wordProject, textLayer, 0.4)
    expect(words).not.toBeNull()
    const nonSpaceWords = words!.filter((unit) => !unit.isWhitespace)
    expect(nonSpaceWords.map((unit) => unit.text)).toEqual(['One', 'two', 'three'])
    // First word starts advancing before the last word starts.
    expect(nonSpaceWords[0]!.sample.opacity).toBeGreaterThan(0)
    expect(nonSpaceWords[2]!.sample.opacity).toBe(0)

    const lineProject = makeProjectWithClips(
      [makeClip({ start: 0, duration: 2, textUnit: 'line', stagger: 0.5, effect: 'fade' })],
      textLayer,
    )
    const lines = sampleTextClipUnits(lineProject, textLayer, 0.4)
    expect(lines?.map((unit) => unit.text)).toEqual(['One two', 'three'])
    expect(lines?.[0]!.sample.opacity).toBeGreaterThan(lines?.[1]!.sample.opacity ?? 1)

    const letterProject = makeProjectWithClips(
      [makeClip({ start: 0, duration: 2, textUnit: 'letter', stagger: 0.5, effect: 'fade' })],
      makeTextLayer('Hi'),
    )
    const letters = sampleTextClipUnits(letterProject, makeTextLayer('Hi'), 0.4)
    expect(letters?.map((unit) => unit.text)).toEqual(['H', 'i'])
    expect(letters?.[0]!.sample.opacity).toBeGreaterThan(letters?.[1]!.sample.opacity ?? 1)
  })

  it('supports kinetic text effects and extended frameRate/duration limits', () => {
    const typewriter = makeClip({ effect: 'typewriter' })
    expect(sampleClipEffect(typewriter, 0).opacity).toBe(0)
    expect(sampleClipEffect(typewriter, 0.2).opacity).toBe(1)

    const cascade = sampleClipEffect(makeClip({ effect: 'cascade' }), 0.5)
    expect(cascade.offsetY).toBeGreaterThan(0)
    expect(cascade.scale).toBeGreaterThan(0.9)

    const scatter = sampleClipEffect(makeClip({ effect: 'scatter' }), 0.5)
    expect(scatter.rotation).toBeGreaterThan(0)
    expect(scatter.offsetY).toBeLessThan(0)

    const reveal = sampleClipEffect(makeClip({ effect: 'reveal' }), 0.5)
    expect(reveal.blur).toBeGreaterThan(0)

    const longProject = ProjectSchema.parse({
      ...createEmptyProject(),
      layers: [makeTextLayer()],
      timeline: {
        version: 1,
        duration: 180,
        frameRate: 90,
        tracks: [],
        clips: [makeClip({ start: 0, duration: 2 })],
      },
    })
    expect(longProject.timeline?.frameRate).toBe(90)
    expect(longProject.timeline?.duration).toBe(180)
  })
})
