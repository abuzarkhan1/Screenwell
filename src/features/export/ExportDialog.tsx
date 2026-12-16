import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../app/Icon'
import { MAX_EXPORT_DIMENSION, MAX_EXPORT_PIXELS, type StaticImageFormat } from '../../rendering/export/export-utils'
import { fitGifDimensions, GIF_COLOR_COUNTS, GIF_FRAME_RATES, MAX_GIF_DIMENSION, MAX_GIF_DURATION, MAX_GIF_PIXELS, type GifColorCount, type GifFrameRate } from '../../rendering/export/gif-export'
import { getEncodableVideoCodec } from '../../rendering/export/video-export'
import { EXPORT_SIZE_PRESETS, resolutionLabel } from './export-presets'

export interface ExportRequest {
  width: number
  height: number
  format: StaticImageFormat
  quality: number
  watermark?: { text: string } | null
}

export interface ExportVideoRequest {
  width: number
  height: number
  format: 'mp4' | 'webm' | 'gif'
  gifDuration: number
  gifFrameRate: GifFrameRate
  gifColorCount: GifColorCount
}

export type ExportBatchRequest = ExportRequest

interface ExportDialogProps {
  open: boolean
  canvasWidth: number
  canvasHeight: number
  canExportVideo: boolean
  timelineDuration: number
  timelineFrameRate: 24 | 30 | 60 | 90
  canExportBatch: boolean
  busy: boolean
  error: string | null
  notice: string | null
  progress: number | null
  thumbnail?: string | null
  onClose: () => void
  onCancel: () => void
  onExport: (request: ExportRequest) => void
  onCopy: (request: ExportRequest) => void
  onExportVideo: (request: ExportVideoRequest) => void
  onExportBatch: (request: ExportBatchRequest) => void
}

export function ExportDialog({
  open,
  canvasWidth,
  canvasHeight,
  canExportVideo,
  timelineDuration,
  timelineFrameRate,
  canExportBatch,
  busy,
  error,
  notice,
  progress,
  thumbnail = null,
  onClose,
  onCancel,
  onExport,
  onCopy,
  onExportVideo,
  onExportBatch,
}: ExportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [size, setSize] = useState('canvas')
  const [exportKind, setExportKind] = useState<'image' | 'video' | 'batch'>('image')
  const [videoFormat, setVideoFormat] = useState<'mp4' | 'webm' | 'gif'>('webm')
  const [videoCodecAvailability, setVideoCodecAvailability] = useState<{ mp4: 'checking' | 'available' | 'unsupported'; webm: 'checking' | 'available' | 'unsupported' }>({ mp4: 'checking', webm: 'checking' })
  const [gifDuration, setGifDuration] = useState(Math.min(timelineDuration, MAX_GIF_DURATION))
  const [gifFrameRate, setGifFrameRate] = useState<GifFrameRate>(15)
  const [gifColorCount, setGifColorCount] = useState<GifColorCount>(256)
  const [width, setWidth] = useState(String(canvasWidth))
  const [height, setHeight] = useState(String(canvasHeight))
  const [format, setFormat] = useState<StaticImageFormat>('png')
  const [quality, setQuality] = useState(0.92)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [watermarkText, setWatermarkText] = useState('')
  const [webpSupported, setWebpSupported] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.show()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!busy && target instanceof Node && !dialogRef.current?.contains(target)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (busy) onCancel()
      else onClose()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, busy, onClose, onCancel])

  useEffect(() => {
    if (typeof document === 'undefined') return
    try {
      setWebpSupported(document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp'))
    } catch {
      setWebpSupported(false)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setSize(!canExportVideo && canvasWidth === 1200 && canvasHeight === 900 ? 'ratio-4-3' : 'canvas')
    setExportKind(canExportVideo ? 'video' : 'image')
    setVideoFormat('webm')
    setVideoCodecAvailability({ mp4: 'checking', webm: 'checking' })
    setGifDuration(Math.min(timelineDuration, MAX_GIF_DURATION))
    setGifFrameRate(15)
    setGifColorCount(256)
    setWidth(String(canvasWidth))
    setHeight(String(canvasHeight))
    setFormat('png')
    setQuality(0.92)
    setValidationError(null)
  }, [canvasHeight, canvasWidth, canExportVideo, open, timelineDuration])

  useEffect(() => {
    if (!open || !canExportVideo) return
    let cancelled = false
    const preset = EXPORT_SIZE_PRESETS.find((item) => item.id === size)
    const target = size === 'custom'
      ? { width: Number(width), height: Number(height) }
      : size === 'gif-optimized'
        ? fitGifDimensions(canvasWidth, canvasHeight)
        : size === 'canvas'
          ? { width: canvasWidth, height: canvasHeight }
          : preset ? { width: preset.width, height: preset.height } : { width: canvasWidth, height: canvasHeight }
    setVideoCodecAvailability({ mp4: 'checking', webm: 'checking' })
    void Promise.all([
      getEncodableVideoCodec('mp4', target.width, target.height, timelineFrameRate),
      getEncodableVideoCodec('webm', target.width, target.height, timelineFrameRate),
    ]).then(([mp4Codec, webmCodec]) => {
      if (cancelled) return
      const availability = { mp4: mp4Codec ? 'available' as const : 'unsupported' as const, webm: webmCodec ? 'available' as const : 'unsupported' as const }
      setVideoCodecAvailability(availability)
      setVideoFormat((current) => current === 'gif' || availability[current] === 'available'
        ? current
        : availability.webm === 'available' ? 'webm' : availability.mp4 === 'available' ? 'mp4' : 'gif')
    }).catch(() => {
      if (cancelled) return
      setVideoCodecAvailability({ mp4: 'unsupported', webm: 'unsupported' })
    })
    return () => { cancelled = true }
  }, [canvasHeight, canvasWidth, canExportVideo, height, open, size, timelineFrameRate, width])

  useEffect(() => {
    if (!open || exportKind !== 'video') return
    if (videoFormat === 'gif') {
      if (size !== 'custom') {
        const selected = size === 'canvas'
          ? { width: canvasWidth, height: canvasHeight }
          : size === 'gif-optimized'
            ? fitGifDimensions(canvasWidth, canvasHeight)
            : EXPORT_SIZE_PRESETS.find((preset) => preset.id === size) ?? { width: canvasWidth, height: canvasHeight }
        if (selected.width > MAX_GIF_DIMENSION || selected.height > MAX_GIF_DIMENSION || selected.width * selected.height > MAX_GIF_PIXELS) {
          setSize('gif-optimized')
        }
      }
    } else if (size === 'gif-optimized') {
      setSize('canvas')
    }
  }, [canvasHeight, canvasWidth, exportKind, open, size, videoFormat])

  const dimensions = size === 'canvas'
    ? { width: canvasWidth, height: canvasHeight }
    : size === 'gif-optimized'
      ? fitGifDimensions(canvasWidth, canvasHeight)
      : EXPORT_SIZE_PRESETS.find((preset) => preset.id === size)

  const getResolvedDimensions = () => {
    const resolvedWidth = size === 'custom' ? Number(width) : dimensions?.width
    const resolvedHeight = size === 'custom' ? Number(height) : dimensions?.height
    if (!Number.isInteger(resolvedWidth) || !Number.isInteger(resolvedHeight) || !resolvedWidth || !resolvedHeight) {
      setValidationError('Enter whole-number dimensions greater than zero.')
      return null
    }
    const maxDimension = exportKind === 'video' ? videoFormat === 'gif' ? MAX_GIF_DIMENSION : 4000 : MAX_EXPORT_DIMENSION
    const maxPixels = exportKind === 'video' ? videoFormat === 'gif' ? MAX_GIF_PIXELS : 16_000_000 : MAX_EXPORT_PIXELS
    if (resolvedWidth > maxDimension || resolvedHeight > maxDimension
      || resolvedWidth * resolvedHeight > maxPixels) {
      setValidationError(`Use up to ${maxDimension}px per side and ${maxPixels.toLocaleString()} pixels total.`)
      return null
    }
    setValidationError(null)
    return { width: resolvedWidth, height: resolvedHeight }
  }

  const resolution = size === 'canvas'
    ? { width: canvasWidth, height: canvasHeight }
    : size === 'custom'
      ? { width: Number(width), height: Number(height) }
      : size === 'gif-optimized'
        ? fitGifDimensions(canvasWidth, canvasHeight)
        : EXPORT_SIZE_PRESETS.find((preset) => preset.id === size) ?? { width: canvasWidth, height: canvasHeight }

  const applyScale = (next: 1 | 2 | 3) => {
    setSize('custom')
    const maxDimension = exportKind === 'video' ? videoFormat === 'gif' ? MAX_GIF_DIMENSION : 4000 : MAX_EXPORT_DIMENSION
    setWidth(String(Math.min(maxDimension, Math.round(canvasWidth * next))))
    setHeight(String(Math.min(maxDimension, Math.round(canvasHeight * next))))
  }

  const exportImage = () => {
    const resolvedDimensions = getResolvedDimensions()
    if (!resolvedDimensions) return
    onExport({ ...resolvedDimensions, format, quality, watermark: watermarkText.trim() ? { text: watermarkText.trim() } : null })
  }

  const copyImage = () => {
    const resolvedDimensions = getResolvedDimensions()
    if (!resolvedDimensions) return
    onCopy({ ...resolvedDimensions, format: 'png', quality: 1 })
  }

  const exportVideo = () => {
    if (!canExportVideo) return
    if (videoFormat !== 'gif' && videoCodecAvailability[videoFormat] !== 'available') {
      setValidationError(`This browser cannot encode ${videoFormat.toUpperCase()} video. Use GIF, or a browser with WebCodecs.`)
      return
    }
    if (videoFormat === 'gif' && (!Number.isFinite(gifDuration) || gifDuration < 0.25 || gifDuration > Math.min(timelineDuration, MAX_GIF_DURATION))) {
      setValidationError(`Choose a GIF duration between 0.25 and ${Math.min(timelineDuration, MAX_GIF_DURATION)} seconds.`)
      return
    }
    const resolvedDimensions = getResolvedDimensions()
    if (!resolvedDimensions) return
    setValidationError(null)
    onExportVideo({ ...resolvedDimensions, format: videoFormat, gifDuration, gifFrameRate, gifColorCount })
  }

  const exportBatch = () => {
    if (!canExportBatch) return
    const resolvedDimensions = getResolvedDimensions()
    if (!resolvedDimensions) return
    onExportBatch({ ...resolvedDimensions, format, quality, watermark: watermarkText.trim() ? { text: watermarkText.trim() } : null })
  }


  const customWidth = size === 'custom' ? Number(width) : null
  const customHeight = size === 'custom' ? Number(height) : null
  const activeScale = ([1, 2, 3] as const).find((candidate) => size === 'custom'
    && customWidth === Math.min(MAX_EXPORT_DIMENSION, Math.round(canvasWidth * candidate))
    && customHeight === Math.min(MAX_EXPORT_DIMENSION, Math.round(canvasHeight * candidate))) ?? null
  const primaryLabel = exportKind === 'video' ? 'Export video' : exportKind === 'batch' ? 'Export batch' : 'Export image'
  const primaryDisabled = busy
    || (exportKind === 'video' && (!canExportVideo || (videoFormat !== 'gif' && videoCodecAvailability[videoFormat] !== 'available')))
    || (exportKind === 'batch' && !canExportBatch)

  return (
    <dialog
      ref={dialogRef}
      className="studio-dialog export-dialog"
      aria-labelledby="export-dialog-title"
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault()
        if (busy) onCancel()
        else onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          if (busy) onCancel()
          else onClose()
        }
      }}
    >
      <div className="export-drawer-head">
        <h2 id="export-dialog-title" className="export-drawer-title">{primaryLabel.replace('Export ', 'Export ')}</h2>
        <button className="icon-button dialog-close" type="button" aria-label={busy ? 'Cancel export' : 'Close export'} onClick={busy ? onCancel : onClose}>
          <Icon name="close" size={15} />
        </button>
      </div>

      <div className="export-drawer-body">
        {exportKind !== 'video' && (
          <div className="export-group">
            <span className="export-label">Format</span>
            <div className="export-segmented" role="group" aria-label="File format">
              {(['png', 'jpeg', 'webp'] as const).map((option) => (
                <button
                  key={option}
                  className={`export-segment${format === option ? ' is-active' : ''}`}
                  type="button"
                  aria-label={`Export format ${option === 'jpeg' ? 'JPEG' : option.toUpperCase()}`}
                  aria-pressed={format === option}
                  disabled={busy || (option === 'webp' && !webpSupported)}
                  onClick={() => setFormat(option)}
                >
                  {option === 'jpeg' ? 'JPEG' : option.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="export-resolution">
          <span>Output Resolution</span>
          <b>{Number.isFinite(resolution.width) && Number.isFinite(resolution.height) ? `${resolution.width} × ${resolution.height}` : '—'}</b>
        </div>

        <label className="export-field">
          <span className="export-label">Size</span>
          <select aria-label="Export dimensions" value={size} onChange={(event) => setSize(event.currentTarget.value)} disabled={busy}>
            <option value="canvas" disabled={exportKind === 'video' && videoFormat === 'gif' && (canvasWidth > MAX_GIF_DIMENSION || canvasHeight > MAX_GIF_DIMENSION || canvasWidth * canvasHeight > MAX_GIF_PIXELS)}>Artboard · {canvasWidth} × {canvasHeight}</option>
            {videoFormat === 'gif' && exportKind === 'video' && <option value="gif-optimized">GIF optimized · {fitGifDimensions(canvasWidth, canvasHeight).width} × {fitGifDimensions(canvasWidth, canvasHeight).height}</option>}
            {EXPORT_SIZE_PRESETS.filter((preset) => {
              if (exportKind !== 'video') return preset.width <= MAX_EXPORT_DIMENSION && preset.height <= MAX_EXPORT_DIMENSION && preset.width * preset.height <= MAX_EXPORT_PIXELS
              if (videoFormat === 'gif') return preset.width <= MAX_GIF_DIMENSION && preset.height <= MAX_GIF_DIMENSION && preset.width * preset.height <= MAX_GIF_PIXELS
              return preset.width <= 4000 && preset.height <= 4000 && preset.width * preset.height <= 16_000_000
            }).map((preset) => (
              <option key={preset.id} value={preset.id}>{preset.label} · {preset.width} × {preset.height}</option>
            ))}
            <option value="custom">Custom size</option>
          </select>
        </label>

        {size === 'custom' && (
          <div className="export-dimensions-row">
            <label className="export-field">
              <span className="export-label">Width</span>
              <input aria-label="Export width" type="number" min="1" max={exportKind === 'video' ? videoFormat === 'gif' ? MAX_GIF_DIMENSION : 4000 : MAX_EXPORT_DIMENSION} value={width} onChange={(event) => setWidth(event.currentTarget.value)} disabled={busy} />
            </label>
            <span className="dimension-times" aria-hidden="true">×</span>
            <label className="export-field">
              <span className="export-label">Height</span>
              <input aria-label="Export height" type="number" min="1" max={exportKind === 'video' ? videoFormat === 'gif' ? MAX_GIF_DIMENSION : 4000 : MAX_EXPORT_DIMENSION} value={height} onChange={(event) => setHeight(event.currentTarget.value)} disabled={busy} />
            </label>
          </div>
        )}

        {exportKind === 'video' && (
          <label className="export-field">
            <span className="export-label">Animation</span>
            <select aria-label="Video format" value={videoFormat} onChange={(event) => setVideoFormat(event.currentTarget.value as 'mp4' | 'webm' | 'gif')} disabled={busy}>
              <option value="webm" disabled={videoCodecAvailability.webm !== 'available'}>WebM{videoCodecAvailability.webm === 'unsupported' ? ' · unavailable here' : ''}</option>
              <option value="mp4" disabled={videoCodecAvailability.mp4 !== 'available'}>MP4{videoCodecAvailability.mp4 === 'unsupported' ? ' · unavailable here' : ''}</option>
              <option value="gif">GIF · max {MAX_GIF_DIMENSION}px, {MAX_GIF_DURATION}s</option>
            </select>
          </label>
        )}

        {(canExportVideo || canExportBatch) && (
          <label className="export-field">
            <span className="export-label">Output</span>
            <select aria-label="Export kind" value={exportKind} onChange={(event) => {
              const nextKind = event.currentTarget.value as 'image' | 'video' | 'batch'
              setExportKind(nextKind)
              if (nextKind !== 'video' && size === 'gif-optimized') setSize('canvas')
              if (nextKind === 'video' && size !== 'canvas' && size !== 'custom' && size !== 'gif-optimized') {
                const preset = EXPORT_SIZE_PRESETS.find((item) => item.id === size)
                if (preset && (preset.width > 4000 || preset.height > 4000 || preset.width * preset.height > 16_000_000)) setSize('canvas')
              }
              setValidationError(null)
            }} disabled={busy}>
              <option value="image">Still image</option>
              {canExportBatch && <option value="batch">Batch images · ZIP</option>}
              {canExportVideo && <option value="video">Animated video</option>}
            </select>
          </label>
        )}

        {exportKind === 'video' && videoFormat === 'gif' && (
          /* G160 — the effective GIF bounds are visible before a size is chosen. */
          <div className="export-resolution export-gif-bounds">
            <span>GIF bounds</span>
            <b>
              {fitGifDimensions(canvasWidth, canvasHeight).width} × {fitGifDimensions(canvasWidth, canvasHeight).height} ·{' '}
              {Math.min(timelineDuration, MAX_GIF_DURATION)}s
            </b>
          </div>
        )}
        <details className="export-advanced">
          <summary>More options</summary>
          <div className="export-advanced-body">
            {exportKind !== 'video' && (
              <div className="export-group">
                <span className="export-label">Quality</span>
                <div className="export-quality-grid" role="group" aria-label="Export quality">
                  {([1, 2, 3] as const).map((candidate) => (
                    <button
                      key={candidate}
                      className={`export-quality${activeScale === candidate ? ' is-active' : ''}`}
                      type="button"
                      aria-label={`Quality ${candidate}x`}
                      aria-pressed={activeScale === candidate}
                      disabled={busy}
                      onClick={() => applyScale(candidate)}
                    >
                      <strong>{candidate}x</strong>
                      <small>{resolutionLabel(Math.round(canvasWidth * candidate))}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {exportKind !== 'video' && (
              <label className="export-field">
                <span className="export-label">Watermark</span>
                <input aria-label="Watermark text" type="text" maxLength={80} placeholder="Your name" value={watermarkText} onChange={(event) => setWatermarkText(event.currentTarget.value)} disabled={busy} />
              </label>
            )}
            {exportKind === 'video' && videoFormat === 'gif' && (
              <>
                <label className="export-field">
                  <span className="export-label">GIF duration</span>
                  <input aria-label="GIF duration" type="number" min="0.25" max={Math.min(timelineDuration, MAX_GIF_DURATION)} step="0.25" value={gifDuration} onChange={(event) => setGifDuration(Number(event.currentTarget.value))} disabled={busy} />
                </label>
                <label className="export-field">
                  <span className="export-label">GIF frame rate</span>
                  <select aria-label="GIF frame rate" value={gifFrameRate} onChange={(event) => setGifFrameRate(Number(event.currentTarget.value) as GifFrameRate)} disabled={busy}>
                    {GIF_FRAME_RATES.map((frameRate) => <option key={frameRate} value={frameRate}>{frameRate} fps</option>)}
                  </select>
                </label>
                <label className="export-field">
                  <span className="export-label">GIF palette</span>
                  <select aria-label="GIF palette colors" value={gifColorCount} onChange={(event) => setGifColorCount(Number(event.currentTarget.value) as GifColorCount)} disabled={busy}>
                    {GIF_COLOR_COUNTS.map((colorCount) => <option key={colorCount} value={colorCount}>{colorCount} colors</option>)}
                  </select>
                </label>
              </>
            )}
            {exportKind !== 'video' && format !== 'png' && (
              <label className="export-field">
                <span className="export-label">Image quality <b>{Math.round(quality * 100)}%</b></span>
                <input aria-label="Image quality" type="range" min="0.5" max="1" step="0.01" value={quality} onChange={(event) => setQuality(Number(event.currentTarget.value))} disabled={busy} />
              </label>
            )}
          </div>
        </details>

        {exportKind === 'video' && videoFormat !== 'gif' && videoCodecAvailability[videoFormat] === 'checking' && (
          <p className="export-note" role="status">Checking browser encoder support…</p>
        )}
        {exportKind === 'video' && videoCodecAvailability.mp4 === 'unsupported' && videoCodecAvailability.webm === 'unsupported' && (
          <p className="export-note" role="status">
            This browser cannot encode WebM or MP4. GIF is selected.
          </p>
        )}

        {(validationError || error) && <p className="export-note is-error" role="alert">{validationError || error}</p>}
        {busy && (
          <div className="export-busy" role="status">
            <span>{progress === null ? 'Rendering image…' : `${exportKind === 'video' ? 'Rendering video' : 'Generating batch'} · ${Math.round(progress * 100)}%`}</span>
            {progress !== null && <progress className="export-progress" aria-label={exportKind === 'video' ? 'Video export progress' : 'Batch export progress'} value={progress} max={1} />}
          </div>
        )}
        {notice && <p className="export-note is-success" role="status">{notice}</p>}
      </div>

      {thumbnail && (
        <div className="export-thumbnail" aria-hidden="true">
          <img src={thumbnail} alt="" />
        </div>
      )}

      <div className="export-drawer-actions">
        {exportKind !== 'video' && (
          <button className="export-copy" type="button" aria-label="Copy to clipboard" onClick={copyImage} disabled={busy}>
            <Icon name="copy" size={15} /> Copy to clipboard
          </button>
        )}
        <button className="export-download" type="button" aria-label={busy ? 'Cancel render' : primaryLabel} onClick={busy ? onCancel : exportKind === 'video' ? exportVideo : exportKind === 'batch' ? exportBatch : exportImage} disabled={primaryDisabled}>
          <Icon name="download" size={15} /> {busy ? 'Cancel render' : 'Download'}
        </button>
      </div>
    </dialog>
  )
}
