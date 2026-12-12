import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  addAudioTrack: vi.fn(),
  audioAdd: vi.fn(),
  videoAdd: vi.fn(),
}))

vi.mock('mediabunny', () => {
  class WebMOutputFormat {
    getSupportedVideoCodecs() { return ['vp8'] }
    getSupportedAudioCodecs() { return ['opus'] }
    getSupportedCodecs() { return ['vp8', 'opus'] }
  }
  class Mp4OutputFormat {
    getSupportedVideoCodecs() { return ['avc'] }
    getSupportedAudioCodecs() { return ['aac'] }
    getSupportedCodecs() { return ['avc', 'aac'] }
  }
  class Output {
    addVideoTrack = vi.fn(() => ({}))
    addAudioTrack = vi.fn((source: unknown) => {
      mocks.addAudioTrack(source)
      return {}
    })
    start = vi.fn(async () => {})
    finalize = vi.fn(async () => {})
    cancel = vi.fn(async () => {})
  }
  class CanvasSource {
    add = mocks.videoAdd
  }
  class AudioBufferSource {
    add = mocks.audioAdd
  }
  class Quality {}
  class BufferTarget {
    buffer = new ArrayBuffer(32)
  }
  return {
    WebMOutputFormat,
    Mp4OutputFormat,
    Output,
    CanvasSource,
    AudioBufferSource,
    Quality,
    BufferTarget,
    VIDEO_CODECS: ['vp8', 'vp9', 'avc'],
    getFirstEncodableVideoCodec: async () => 'vp8',
    getFirstEncodableAudioCodec: async () => 'opus',
  }
})

class FakeAudioBuffer {
  readonly numberOfChannels: number
  readonly length: number
  readonly sampleRate: number
  private readonly channels: Float32Array[]

  constructor({ length, numberOfChannels, sampleRate }: { length: number; numberOfChannels: number; sampleRate: number }) {
    this.length = length
    this.numberOfChannels = numberOfChannels
    this.sampleRate = sampleRate
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
  }

  getChannelData(channel: number): Float32Array {
    return this.channels[channel]!
  }

  copyToChannel(data: Float32Array, channel: number): void {
    this.channels[channel]!.set(data)
  }
}

const context = { fillStyle: '', fillRect: vi.fn() }

beforeEach(() => {
  vi.stubGlobal('document', {
    createElement: () => ({ width: 0, height: 0, getContext: () => context }),
  })
  vi.stubGlobal('AudioBuffer', FakeAudioBuffer)
})

async function runExport(withAudio: boolean) {
  const { exportTimelineVideo } = await import('./video-export')
  const buffer = new FakeAudioBuffer({ length: 4, numberOfChannels: 1, sampleRate: 1 })
  buffer.copyToChannel(Float32Array.from([1, 2, 3, 4]), 0)
  return exportTimelineVideo({
    width: 320,
    height: 180,
    duration: 6,
    frameRate: 30,
    format: 'webm',
    ...(withAudio
      ? { audio: { buffer: buffer as unknown as AudioBuffer, offset: 1, volume: 0.5 } }
      : {}),
    renderFrame: async () => {},
  })
}

describe('exportTimelineVideo audio', () => {
  it('adds an audio track and encodes the clip at its offset and volume', async () => {
    mocks.addAudioTrack.mockClear()
    mocks.audioAdd.mockClear()

    const result = await runExport(true)

    expect(mocks.addAudioTrack).toHaveBeenCalledTimes(1)
    expect(mocks.audioAdd).toHaveBeenCalledTimes(1)
    const encoded = mocks.audioAdd.mock.calls[0]![0] as FakeAudioBuffer
    expect(encoded.length).toBe(6)
    expect(Array.from(encoded.getChannelData(0))).toEqual([0, 0.5, 1, 1.5, 2, 0])
    expect(result.format).toBe('webm')
    expect(result.width).toBe(320)
  })

  it('adds no audio track when the project has no audio', async () => {
    mocks.addAudioTrack.mockClear()
    mocks.audioAdd.mockClear()

    await runExport(false)

    expect(mocks.addAudioTrack).not.toHaveBeenCalled()
    expect(mocks.audioAdd).not.toHaveBeenCalled()
  })
})
