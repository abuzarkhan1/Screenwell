import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Icon } from '../../app/Icon'
import { backgroundToCss } from '../../rendering/backgrounds/background-css'
import { DEVICE_REGISTRY } from '../../rendering/devices/device-registry'
import type { DeviceId } from '../../rendering/devices/device-registry'
import type { Layer, Project } from '../../schemas/project'
import { BACKGROUND_COLLECTIONS } from '../../rendering/backgrounds/background-collections'
import { LAYOUT_PRESETS, type LayoutPresetId } from '../layouts/layout-presets'
import { layoutSlotsForPreview, sourceFamily, type LayoutSlotPreview } from '../layouts/layout-scenes'
import type { LayoutSlot } from '../layouts/layout-scenes'

const PAGE_SIZE = 5
const PREVIEW_WIDTH = 200
const PREVIEW_HEIGHT = 150

interface StageRailProps {
  project: Project
  selectedLayer?: Layer
  zoom: number
  assetUrl?: string | null
  scenePreviewUrl?: string | null
  tools: ReactNode
  activeLayout: LayoutPresetId | null
  canApplyLayout: boolean
  onApplyLayout: (presetId: LayoutPresetId) => void
  onOpenExport: () => void
  onOpenProjects: () => void
  onResetViewport: () => void
  onNewShot: () => void
  slides: Project[]
  activeSlideId: string
  onSelectSlide: (slideId: string) => void
  activeMode?: 'slide' | 'mockup' | 'text'
  onApplyBackground?: (background: Project['canvas']['background']) => void
  onSelectLayer?: (layerId: string) => void
  pan?: { x: number; y: number }
  onPanChange?: (pan: { x: number; y: number }) => void
  onOpenZoom: () => void
  zoomMenuOpen: boolean
  baseLayoutOnly?: boolean
  /** Hidden while the mobile controls sheet is open so the sheet never doubles a control. */
  showExport?: boolean
  showTools?: boolean
}

/**
 * A layout card is a miniature of the real scene: same slots, same device silhouettes, same angle.
 * Rendering from `layoutSlotsForPreview` keeps the rail honest when a scene changes (G096, G043).
 */
export function LayoutMiniature({
  presetId,
  background,
  family,
  assetUrl,
  sourceDeviceId,
}: {
  presetId: LayoutPresetId
  background: string
  family: LayoutSlot['family']
  assetUrl?: string | null
  sourceDeviceId?: DeviceId
}) {
  const slots: LayoutSlotPreview[] = layoutSlotsForPreview(presetId, family, PREVIEW_WIDTH, PREVIEW_HEIGHT, sourceDeviceId)
  return (
    <span className="rail-layout-canvas" style={{ background }} aria-hidden="true">
      {slots.map((slot, index) => {
        const device = slot.deviceId ? DEVICE_REGISTRY[slot.deviceId] : null
        const body = device?.body
        const screen = device?.screen
        const width = slot.width
        const height = slot.height
        return (
          <span
            key={`${slot.x}-${slot.y}-${index}`}
            className={`rail-layout-device${slot.style === 'outline' ? ' is-outline' : slot.style === 'dark' || slot.style === 'inset-dark' || slot.style === 'glass-dark' ? ' is-dark' : ''}${slot.filled ? '' : ' is-blank'}${device ? ` is-${device.category}` : ''}${slot.style ? ` is-style-${slot.style}` : ''}`}
            style={{
              left: `${(slot.x / PREVIEW_WIDTH) * 100}%`,
              top: `${(slot.y / PREVIEW_HEIGHT) * 100}%`,
              width: `${(width / PREVIEW_WIDTH) * 100}%`,
              height: `${(height / PREVIEW_HEIGHT) * 100}%`,
              transform: `translate(-50%, -50%) rotate(${slot.rotation}deg)`,
            }}
          >
            {device && body && screen && (
              <>
                <span
                  className="rail-layout-body"
                  style={{
                    left: `${(body.x / device.width) * 100}%`,
                    top: `${(body.y / device.height) * 100}%`,
                    width: `${(body.width / device.width) * 100}%`,
                    height: `${(body.height / device.height) * 100}%`,
                    borderRadius: `${Math.max(1, body.radius * (width / device.width))}px`,
                  }}
                />
                <span
                  className="rail-layout-screen"
                  style={{
                    left: `${(screen.x / device.width) * 100}%`,
                    top: `${(screen.y / device.height) * 100}%`,
                    width: `${(screen.width / device.width) * 100}%`,
                    height: `${(screen.height / device.height) * 100}%`,
                    borderRadius: `${Math.max(1, screen.radius * (width / device.width))}px`,
                  }}
                >
                  {slot.filled && assetUrl ? <img src={assetUrl} alt="" /> : null}
                </span>
                {device.category === 'browser' && screen.y > 0 && (
                  <span className="rail-layout-browser-bar" style={{ height: `${(screen.y / device.height) * 100}%` }} />
                )}
                {device.category === 'laptop' && (
                  <span className="rail-layout-laptop-base" aria-hidden="true" />
                )}
                {device.category === 'desktop' && (
                  <span className="rail-layout-desktop-stand" aria-hidden="true" />
                )}
              </>
            )}
          </span>
        )
      })}
    </span>
  )
}

export function StageRail({
  project,
  selectedLayer,
  zoom,
  assetUrl = null,
  scenePreviewUrl = null,
  tools,
  activeLayout,
  canApplyLayout,
  onApplyLayout,
  onOpenExport,
  onOpenProjects,
  onResetViewport,
  onNewShot,
  slides,
  activeSlideId,
  onSelectSlide,
  activeMode = 'mockup',
  onApplyBackground,
  onSelectLayer,
  pan = { x: 0, y: 0 },
  onPanChange,
  onOpenZoom,
  zoomMenuOpen,
  baseLayoutOnly = false,
  showExport = true,
  showTools = true,
}: StageRailProps) {
  const background = backgroundToCss(project.canvas.background)
  const [page, setPage] = useState(0)
  const [slotFilter, setSlotFilter] = useState<'all' | '1' | '2+'>('all')
  const [surfaceSize, setSurfaceSize] = useState({ width: 1, height: 1 })
  const dragRef = useRef<{ pointerId: number; x: number; y: number; panX: number; panY: number } | null>(null)
  useEffect(() => {
    const measure = () => {
      const surface = document.querySelector<HTMLElement>('.stage-surface')
      if (surface) setSurfaceSize({ width: surface.clientWidth, height: surface.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    const surface = document.querySelector<HTMLElement>('.stage-surface')
    if (surface) observer?.observe(surface)
    return () => { window.removeEventListener('resize', measure); observer?.disconnect() }
  }, [])
  const filtered = baseLayoutOnly
    ? LAYOUT_PRESETS.filter((preset) => (activeLayout ?? 'phone-center') === preset.id)
    : LAYOUT_PRESETS.filter((preset) => {
        if (slotFilter === 'all') return true
        const count = layoutSlotsForPreview(preset.id, 'phone', PREVIEW_WIDTH, PREVIEW_HEIGHT).length
        return slotFilter === '1' ? count === 1 : count > 1
      })
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages - 1)
  const visible = baseLayoutOnly
    ? filtered
    : filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE)
  const sourceLayer = selectedLayer?.type === 'device' || selectedLayer?.type === 'image'
    ? selectedLayer
    : project.layers.find((layer) => layer.type === 'device' || layer.type === 'image')
  const family: LayoutSlot['family'] = sourceLayer ? sourceFamily(sourceLayer) : 'phone'
  const viewportScale = Math.min(Math.max(1, surfaceSize.width - 112) / project.canvas.width, Math.max(1, surfaceSize.height - 112) / project.canvas.height) * zoom
  const boardLeft = (surfaceSize.width - project.canvas.width * viewportScale) / 2 + pan.x
  const boardTop = (surfaceSize.height - project.canvas.height * viewportScale) / 2 + pan.y
  const navigatorScale = Math.min(176 / project.canvas.width, 120 / project.canvas.height)
  const viewX = Math.max(0, Math.min(1, -boardLeft / Math.max(1, project.canvas.width * viewportScale)))
  const viewY = Math.max(0, Math.min(1, -boardTop / Math.max(1, project.canvas.height * viewportScale)))
  const viewWidth = Math.min(1 - viewX, surfaceSize.width / Math.max(1, project.canvas.width * viewportScale))
  const viewHeight = Math.min(1 - viewY, surfaceSize.height / Math.max(1, project.canvas.height * viewportScale))
  const moveNavigator = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId || !onPanChange) return
    const rect = event.currentTarget.parentElement?.getBoundingClientRect()
    if (!rect) return
    onPanChange({
      x: drag.panX - ((event.clientX - drag.x) / rect.width) * project.canvas.width * viewportScale,
      y: drag.panY - ((event.clientY - drag.y) / rect.height) * project.canvas.height * viewportScale,
    })
  }

  return (
    <aside className="stage-rail" aria-label="Stage tools">
      <div className="rail-header">
        <button className="rail-header-button" type="button" aria-label="Project settings" title="Project settings" onClick={onOpenProjects}>
          <Icon name="edit" size={17} />
        </button>
        <button className="rail-header-button" type="button" aria-label="Fit canvas to view" title="Fit canvas to view" onClick={onResetViewport}>
          <Icon name="expand" size={18} />
        </button>
        <button className="rail-export-button" type="button" onClick={onOpenExport} hidden={!showExport}>
          <Icon name="upload" size={17} /> Export
        </button>
      </div>

      <div className="rail-body">
        {!baseLayoutOnly && showTools && <div className="rail-tools">{tools}</div>}

        {!baseLayoutOnly && activeMode === 'slide' ? (
          <section className="rail-backgrounds" aria-labelledby="rail-backgrounds-heading">
            <div className="rail-section-head"><h2 id="rail-backgrounds-heading">Backgrounds</h2></div>
            <div className="rail-background-list">
              {BACKGROUND_COLLECTIONS.slice(0, 8).map((item) => (
                <button key={item.id} type="button" className="rail-background-card" onClick={() => onApplyBackground?.(item.background)} aria-label={`Apply ${item.name}`}>
                  <span style={{ background: backgroundToCss(item.background) }} />
                  <b>{item.name}</b>
                </button>
              ))}
            </div>
          </section>
        ) : !baseLayoutOnly && activeMode === 'text' ? (
          <section className="rail-layouts" aria-labelledby="layouts-heading">
            <div className="rail-section-head"><h2 id="layouts-heading">Text</h2></div>
            <div className="rail-text-list">
              {project.layers.filter((layer) => layer.type === 'text').map((layer) => (
                <button key={layer.id} type="button" className={selectedLayer?.id === layer.id ? 'is-active' : ''} onClick={() => onSelectLayer?.(layer.id)}>
                  <span style={{ color: layer.color, fontFamily: layer.fontFamily, fontWeight: layer.fontWeight }}>Aa</span><b>{layer.name}</b>
                </button>
              ))}
              {project.layers.every((layer) => layer.type !== 'text') && <p className="rail-empty-state">No text</p>}
            </div>
          </section>
        ) : (
        <>
        {!baseLayoutOnly && (
          <section className="rail-navigator" aria-label="Canvas navigator">
            <div className="rail-navigator-canvas" style={{ width: `${project.canvas.width * navigatorScale}px`, height: `${project.canvas.height * navigatorScale}px`, background }}>
              {(scenePreviewUrl || assetUrl) && <img src={scenePreviewUrl || assetUrl || undefined} alt="" />}
              <button
                type="button"
                className="rail-navigator-window"
                aria-label="Move canvas view"
                style={{ left: `${viewX * 100}%`, top: `${viewY * 100}%`, width: `${viewWidth * 100}%`, height: `${viewHeight * 100}%` }}
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId)
                  dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y }
                }}
                onPointerMove={moveNavigator}
                onPointerUp={() => { dragRef.current = null }}
                onPointerCancel={() => { dragRef.current = null }}
                onKeyDown={(event) => {
                  const step = event.shiftKey ? 48 : 12
                  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
                  event.preventDefault()
                  onPanChange?.({ x: pan.x + (event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0), y: pan.y + (event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0) })
                }}
              />
            </div>
          </section>
        )}
        <section className="rail-layouts" aria-labelledby="layouts-heading">
          <div className="rail-section-head">
            <h2 id="layouts-heading">{baseLayoutOnly ? 'Layout' : 'Layouts'}</h2>
            {!baseLayoutOnly && (
              <div className="rail-section-controls">
                <div className="rail-count-filter" role="group" aria-label="Device count">
                  {(['all', '1', '2+'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={`rail-count-button${slotFilter === option ? ' is-active' : ''}`}
                      aria-pressed={slotFilter === option}
                      onClick={() => {
                        setSlotFilter(option)
                        setPage(0)
                      }}
                    >
                      {option === 'all' ? 'All' : option}
                    </button>
                  ))}
                </div>
                {totalPages > 1 && (
                  <div className="rail-pager" aria-label="Layout pages">
                    <button
                      className="rail-pager-button"
                      type="button"
                      aria-label="Previous layouts"
                      disabled={safePage === 0}
                      onClick={() => setPage((current) => Math.max(0, current - 1))}
                    >
                      <Icon name="chevron" size={12} />
                    </button>
                    <button
                      className="rail-pager-button is-next"
                      type="button"
                      aria-label="More layouts"
                      disabled={safePage >= totalPages - 1}
                      onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                    >
                      <Icon name="chevron" size={12} />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="rail-layout-list" role="group" aria-label="Layouts">
            {visible.map((preset) => (
              <button
                key={preset.id}
                className={`rail-layout-card${activeLayout === preset.id ? ' is-active' : ''}`}
                type="button"
                aria-label={preset.name}
                aria-pressed={activeLayout === preset.id}
                disabled={!canApplyLayout && !baseLayoutOnly}
                onClick={() => onApplyLayout(preset.id)}
              >
                <LayoutMiniature presetId={preset.id} background={background} family={family} assetUrl={assetUrl} sourceDeviceId={sourceLayer?.type === 'device' ? sourceLayer.deviceId : undefined} />
              </button>
            ))}
          </div>
        </section>
        </>
        )}

        {!baseLayoutOnly && (
          <button
            className={`rail-zoom-row${zoomMenuOpen ? ' is-open' : ''}`}
            type="button"
            aria-haspopup="menu"
            aria-expanded={zoomMenuOpen}
            aria-label={`Zoom, ${Math.round(zoom * 100)} percent`}
            onClick={onOpenZoom}
          >
            <span>Zoom</span>
            <b>{Math.round(zoom * 100)}%</b>
          </button>
        )}

        <div className="rail-pager rail-slides" aria-label="Slides">
          {slides.map((slide, index) => (
            <button
              key={slide.id}
              className={`slide-count${slide.id === activeSlideId ? ' is-active' : ''}`}
              type="button"
              aria-label={`Slide ${index + 1}`}
              aria-current={slide.id === activeSlideId}
              title={slide.name}
              onClick={() => onSelectSlide(slide.id)}
            >
              <span className="slide-thumb" style={{ background: backgroundToCss(slide.canvas.background) }} aria-hidden="true">
                <i className={`slide-thumb-mark${slide.layers.some((layer) => layer.type === 'text') ? ' is-text' : ''}`} />
              </span>
              <span className="visually-hidden">{index + 1}</span>
            </button>
          ))}
          <button className="slide-count" type="button" aria-label="New slide" onClick={onNewShot}><Icon name="plus" size={13} /></button>
        </div>
      </div>
    </aside>
  )
}
