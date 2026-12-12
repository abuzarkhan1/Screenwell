import { useState, type ReactNode } from 'react'
import { Icon } from '../../app/Icon'
import { backgroundToCss } from '../../rendering/backgrounds/background-css'
import { DEVICE_REGISTRY } from '../../rendering/devices/device-registry'
import type { Project } from '../../schemas/project'
import { LAYOUT_PRESETS, type LayoutPresetId } from '../layouts/layout-presets'
import { layoutSlotsForPreview, type LayoutSlotPreview } from '../layouts/layout-scenes'
import type { LayoutSlot } from '../layouts/layout-scenes'

const PAGE_SIZE = 5
const PREVIEW_WIDTH = 168
const PREVIEW_HEIGHT = 86

interface StageRailProps {
  project: Project
  zoom: number
  tools: ReactNode
  activeLayout: LayoutPresetId | null
  canApplyLayout: boolean
  onApplyLayout: (presetId: LayoutPresetId) => void
  onOpenExport: () => void
  onOpenProjects: () => void
  onResetViewport: () => void
  onNewShot: () => void
  slides: { id: string; name: string }[]
  activeSlideId: string
  onSelectSlide: (slideId: string) => void
  onOpenZoom: () => void
  zoomMenuOpen: boolean
  baseLayoutOnly?: boolean
  /** Hidden while the mobile controls sheet is open so the sheet never doubles a control. */
  showExport?: boolean
  showTools?: boolean
}

/**
 * A layout card is a miniature of the real scene: same slots, same device silhouettes, same angle.
 * Rendering from `layoutSlotsForPreview` keeps the rail honest when a scene changes (G096).
 */
function LayoutMiniature({
  presetId,
  background,
  family,
}: {
  presetId: LayoutPresetId
  background: string
  family: LayoutSlot['family']
}) {
  const slots: LayoutSlotPreview[] = layoutSlotsForPreview(presetId, family, PREVIEW_WIDTH, PREVIEW_HEIGHT)
  return (
    <span className="rail-layout-canvas" style={{ background }} aria-hidden="true">
      {slots.map((slot, index) => {
        const device = slot.deviceId ? DEVICE_REGISTRY[slot.deviceId] : null
        const aspect = device ? device.width / device.height : 0.62
        const width = slot.width * 0.52
        const height = width / aspect
        return (
          <span
            key={`${slot.x}-${slot.y}-${index}`}
            className={`rail-layout-device${slot.style === 'outline' ? ' is-outline' : slot.style === 'dark' || slot.style === 'inset-dark' || slot.style === 'glass-dark' ? ' is-dark' : ''}${slot.filled ? '' : ' is-blank'}`}
            style={{
              left: `${(slot.x / PREVIEW_WIDTH) * 100}%`,
              top: `${(slot.y / PREVIEW_HEIGHT) * 100}%`,
              width: `${(width / PREVIEW_WIDTH) * 100}%`,
              height: `${(height / PREVIEW_HEIGHT) * 100}%`,
              transform: `translate(-50%, -50%) rotate(${slot.rotation}deg)`,
              borderRadius: device?.category === 'phone' ? '7px' : device?.category === 'watch' ? '30px' : '4px',
            }}
          >
            <i />
          </span>
        )
      })}
    </span>
  )
}

export function StageRail({
  project,
  zoom,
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
  onOpenZoom,
  zoomMenuOpen,
  baseLayoutOnly = false,
  showExport = true,
  showTools = true,
}: StageRailProps) {
  const background = backgroundToCss(project.canvas.background)
  const [page, setPage] = useState(0)
  const totalPages = Math.max(1, Math.ceil(LAYOUT_PRESETS.length / PAGE_SIZE))
  const visible = baseLayoutOnly
    ? LAYOUT_PRESETS.filter((preset) => (activeLayout ?? 'phone-center') === preset.id)
    : LAYOUT_PRESETS.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE)
  const sourceLayer = project.layers.find(
    (layer) => layer.type === 'device' || layer.type === 'image',
  )
  const family: LayoutSlot['family'] =
    sourceLayer?.type === 'device'
      ? DEVICE_REGISTRY[sourceLayer.deviceId].category
      : 'phone'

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

        <section className="rail-layouts" aria-labelledby="layouts-heading">
          <div className="rail-section-head">
            <h2 id="layouts-heading">{baseLayoutOnly ? 'Layout' : 'Layouts'}</h2>
            {!baseLayoutOnly && totalPages > 1 && (
              <div className="rail-pager" aria-label="Layout pages">
                <button
                  className="rail-pager-button"
                  type="button"
                  aria-label="Previous layouts"
                  disabled={page === 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                >
                  <Icon name="chevron" size={12} />
                </button>
                <button
                  className="rail-pager-button is-next"
                  type="button"
                  aria-label="More layouts"
                  disabled={page >= totalPages - 1}
                  onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}
                >
                  <Icon name="chevron" size={12} />
                </button>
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
                <LayoutMiniature presetId={preset.id} background={background} family={family} />
              </button>
            ))}
          </div>
        </section>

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
              {index + 1}
            </button>
          ))}
          <button className="slide-count" type="button" aria-label="New slide" onClick={onNewShot}><Icon name="plus" size={13} /></button>
        </div>
      </div>
    </aside>
  )
}
