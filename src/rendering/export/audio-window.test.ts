import { describe, expect, it } from 'vitest'
import { mixAudioWindow } from './video-export'

describe('mixAudioWindow', () => {
  it('places a clip at its offset and applies volume', () => {
    const source = Float32Array.from([1, 2, 3, 4])
    const [mixed] = mixAudioWindow([source], 1, 6, 1, 0.5)
    expect(Array.from(mixed!)).toEqual([0, 0.5, 1, 1.5, 2, 0])
  })

  it('pads with silence when the clip is shorter than the timeline', () => {
    const [mixed] = mixAudioWindow([Float32Array.from([1, 1])], 1, 4, 0, 1)
    expect(mixed!.length).toBe(4)
    expect(Array.from(mixed!)).toEqual([1, 1, 0, 0])
  })

  it('truncates the clip at the timeline end and keeps channels separate', () => {
    const left = Float32Array.from([1, 1, 1, 1])
    const right = Float32Array.from([2, 2, 2, 2])
    const [mixedLeft, mixedRight] = mixAudioWindow([left, right], 1, 3, 0, 1)
    expect(Array.from(mixedLeft!)).toEqual([1, 1, 1])
    expect(Array.from(mixedRight!)).toEqual([2, 2, 2])
  })
})
