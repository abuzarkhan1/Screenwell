import { describe, expect, it } from 'vitest'
import { createEmptyProject, type ImageLayer, type Project } from '../../schemas/project'
import type { LocalMediaAsset } from '../../features/import/image-import'
import { describeBatchResult, getBatchImageSources, MAX_BATCH_ITEMS, MAX_BATCH_OUTPUT_BYTES, validateBatchCapacity } from './batch-sources'

function imageLayer(id: string, assetId: string): ImageLayer {
  return {
    id,
    name: id,
    type: 'image',
    assetId,
    visible: true,
    locked: false,
    transform: { x: 600, y: 337.5, scaleX: 1, scaleY: 1, rotation: 0 },
    radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }
}

function asset(id: string, kind: 'screenshot' | 'background' | 'video', name: string): LocalMediaAsset {
  return { id, name, kind } as LocalMediaAsset
}

describe('batch image export source selection', () => {
  it('keeps unique local screenshot layers in document order and skips other assets', () => {
    const project: Project = {
      ...createEmptyProject(),
      layers: [
        imageLayer('first-layer', 'screenshot-a'),
        imageLayer('same-screenshot-again', 'screenshot-a'),
        imageLayer('background-layer', 'background-a'),
        imageLayer('missing-asset-layer', 'missing'),
        imageLayer('second-layer', 'screenshot-b'),
      ],
    }
    const assets = {
      'screenshot-a': asset('screenshot-a', 'screenshot', 'A screen.png'),
      'background-a': asset('background-a', 'background', 'Backdrop.png'),
      'screenshot-b': asset('screenshot-b', 'screenshot', 'B screen.png'),
    }

    expect(getBatchImageSources(project, assets).map(({ id, name }) => ({ id, name }))).toEqual([
      { id: 'screenshot-a', name: 'A screen.png' },
      { id: 'screenshot-b', name: 'B screen.png' },
    ])
  })

  it('bounds batches by item count and conservative uncompressed output size', () => {
    expect(MAX_BATCH_ITEMS).toBe(50)
    expect(MAX_BATCH_OUTPUT_BYTES).toBe(256 * 1024 * 1024)
    expect(() => validateBatchCapacity(1200, 675, 2)).not.toThrow()
    expect(() => validateBatchCapacity(1200, 675, 1)).toThrow(/at least two/)
    expect(() => validateBatchCapacity(1200, 675, 51)).toThrow(/at most 50/)
    expect(() => validateBatchCapacity(4000, 4000, 5)).toThrow(/256 MB/)
    expect(() => validateBatchCapacity(1.5, 200, 2)).toThrow(/positive whole numbers/)
  })
})

describe('batch export summary', () => {
  it('reports completed images and names failed ones', () => {
    expect(describeBatchResult({ count: 2, format: 'png', failures: [] }))
      .toBe('2 PNG images downloaded as ZIP.')
    expect(describeBatchResult({ count: 1, format: 'jpeg', failures: [] }))
      .toBe('1 JPEG image downloaded as ZIP.')
    expect(describeBatchResult({
      count: 2,
      format: 'png',
      failures: [{ name: 'Broken.png', message: 'Canvas encoding failed.' }],
    })).toBe('2 PNG images downloaded as ZIP. 1 failed: Broken.png')
  })
})
