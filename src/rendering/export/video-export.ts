import type { VideoCodec } from 'mediabunny'
import { exportTimelineGif, type GifColorCount, type GifFrameRate, type TimelineGifExportOptions } from './gif-export'

export type TimelineVideoFormat = 'mp4' | 'webm' | 'gif'
export type ContainerVideoFormat = Exclude<TimelineVideoFormat, 'gif'>

export interface TimelineAudioTrack {
  buffer: AudioBuffer
  offset: number
  volume: number
}

export interface TimelineVideoExportOptions {
  width: number
  height: number
  duration: number
  frameRate: number
  format: TimelineVideoFormat
  gifFrameRate?: GifFrameRate
  gifColorCount?: GifColorCount
  signal?: AbortSignal
  audio?: TimelineAudioTrack
  renderFrame: (time: number, canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) => Promise<void>
  onProgress?: (progress: number) => void
}

export interface TimelineVideoExportResult {
  blob: Blob
  width: number
  height: number
  duration: number
  frameRate: number
  format: TimelineVideoFormat
  codec: string
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) return
  const error = new Error('Video export was cancelled.')
  error.name = 'AbortError'
  throw error
}

export async function getEncodableVideoCodec(
  formatName: ContainerVideoFormat,
  width: number,
  height: number,
  frameRate: number,
): Promise<VideoCodec | null> {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1
    || width > 4000 || height > 4000 || width * height > 16_000_000
    || (frameRate !== 24 && frameRate !== 30 && frameRate !== 60 && frameRate !== 90)) return null

  try {
    const { Mp4OutputFormat, Quality, WebMOutputFormat, VIDEO_CODECS, getFirstEncodableVideoCodec } = await import('mediabunny')
    const format = formatName === 'webm' ? new WebMOutputFormat() : new Mp4OutputFormat()
    const supportedVideoCodecs = format.getSupportedCodecs().filter(
      (candidate): candidate is VideoCodec => (VIDEO_CODECS as readonly string[]).includes(candidate),
    )
    return await getFirstEncodableVideoCodec(supportedVideoCodecs, {
      width,
      height,
      frameRate,
      quality: new Quality('high'),
    })
  } catch {
    return null
  }
}

function validateOptions(options: Pick<TimelineVideoExportOptions, 'width' | 'height' | 'duration' | 'frameRate'>): void {
  if (!Number.isInteger(options.width) || !Number.isInteger(options.height)
    || options.width < 1 || options.height < 1 || options.width > 4000 || options.height > 4000
    || options.width * options.height > 16_000_000) {
    throw new RangeError('Video dimensions must be no more than 4,000 pixels per side and 16 megapixels total.')
  }
  if (!Number.isFinite(options.duration) || options.duration < 0.25 || options.duration > 600) {
    throw new RangeError('Video duration must be between 0.25 and 600 seconds.')
  }
  if (options.frameRate !== 24 && options.frameRate !== 30 && options.frameRate !== 60 && options.frameRate !== 90) {
    throw new RangeError('Video frame rate must be 24, 30, 60, or 90 fps.')
  }
}

export function mixAudioWindow(
  channels: Float32Array[],
  sampleRate: number,
  duration: number,
  offset: number,
  volume: number,
): Float32Array[] {
  const totalSamples = Math.max(1, Math.round(duration * sampleRate))
  const startSample = Math.round(Math.max(0, offset) * sampleRate)
  return channels.map((source) => {
    const target = new Float32Array(totalSamples)
    const available = Math.max(0, Math.min(source.length, totalSamples - startSample))
    for (let index = 0; index < available; index += 1) {
      target[startSample + index] = source[index]! * volume
    }
    return target
  })
}

function placeAudio(track: TimelineAudioTrack, duration: number): AudioBuffer | null {
  const { buffer, offset, volume } = track
  if (!(duration > 0) || buffer.length === 0) return null
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index))
  const mixed = mixAudioWindow(channels, buffer.sampleRate, duration, offset, volume)
  const output = new AudioBuffer({
    length: mixed[0]?.length ?? 1,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  })
  mixed.forEach((data, index) => output.copyToChannel(data, index))
  return output
}

export async function exportTimelineVideo(options: TimelineVideoExportOptions): Promise<TimelineVideoExportResult> {
  if (options.format === 'gif') {
    const gifOptions: TimelineGifExportOptions = {
      width: options.width,
      height: options.height,
      duration: options.duration,
      frameRate: options.gifFrameRate ?? 15,
      colorCount: options.gifColorCount ?? 256,
      renderFrame: options.renderFrame,
      ...(options.signal ? { signal: options.signal } : {}),
      ...(options.onProgress ? { onProgress: options.onProgress } : {}),
    }
    return exportTimelineGif(gifOptions)
  }

  validateOptions(options)
  throwIfAborted(options.signal)
  if (typeof document === 'undefined') throw new Error('Video export requires a browser document.')

  const codec = await getEncodableVideoCodec(options.format, options.width, options.height, options.frameRate)
  if (!codec) throw new Error(`This browser cannot encode ${options.format.toUpperCase()} at the selected dimensions and frame rate.`)
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality, WebMOutputFormat } = await import('mediabunny')
  throwIfAborted(options.signal)

  const format = options.format === 'webm' ? new WebMOutputFormat() : new Mp4OutputFormat()
  const quality = new Quality('high')

  const canvas = document.createElement('canvas')
  canvas.width = options.width
  canvas.height = options.height
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('The browser could not create a video rendering canvas.')

  const target = new BufferTarget()
  const output = new Output({ format, target })
  const source = new CanvasSource(canvas, { codec, quality, alpha: 'discard' })
  output.addVideoTrack(source, { frameRate: options.frameRate })

  let audioSource: { add: (buffer: AudioBuffer) => Promise<void> } | null = null
  if (options.audio) {
    const { AudioBufferSource, getFirstEncodableAudioCodec } = await import('mediabunny')
    const audioCodec = await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), {
      numberOfChannels: options.audio.buffer.numberOfChannels,
      sampleRate: options.audio.buffer.sampleRate,
      quality,
    })
    if (audioCodec) {
      audioSource = new AudioBufferSource({ codec: audioCodec, quality })
      output.addAudioTrack(audioSource as never)
    }
  }

  try {
    await output.start()
    if (audioSource && options.audio) {
      const placed = placeAudio(options.audio, options.duration)
      if (placed) await audioSource.add(placed)
    }
    const frameDuration = 1 / options.frameRate
    const frameCount = Math.ceil(options.duration * options.frameRate)
    for (let frame = 0; frame < frameCount; frame += 1) {
      throwIfAborted(options.signal)
      const time = frame * frameDuration
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      await options.renderFrame(time, canvas, context)
      throwIfAborted(options.signal)
      await source.add(time, Math.min(frameDuration, options.duration - time))
      options.onProgress?.((frame + 1) / frameCount)
    }
    await output.finalize()
  } catch (error) {
    await output.cancel().catch(() => undefined)
    throw error
  }

  throwIfAborted(options.signal)
  const buffer = target.buffer
  if (!buffer || buffer.byteLength === 0) throw new Error('The video encoder produced an empty file.')
  return {
    blob: new Blob([buffer], { type: format.mimeType }),
    width: options.width,
    height: options.height,
    duration: options.duration,
    frameRate: options.frameRate,
    format: options.format,
    codec,
  }
}
