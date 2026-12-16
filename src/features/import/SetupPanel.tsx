import { useState } from 'react'
import { Icon } from '../../app/Icon'
import { useTransientMenu } from '../../app/transient-menu'
import { DEVICE_REGISTRY } from '../../rendering/devices'
import type { DeviceCategory, DeviceId } from '../../rendering/devices'
import { mediaPreviewUrl } from './image-import'
import type { DeviceLayer, ImageFrameStyle, Layer } from '../../schemas/project'
import type { LayoutPresetId } from '../layouts/layout-presets'
import { LayoutMiniature } from '../stage/StageRail'
import { beginHistoryTransaction, commitProject, finishHistoryTransaction, updateProjectDuringTransaction } from '../../state/history-store'
import { useProjectStore } from '../../state/project-store'
import { useEditorStore } from '../../state/editor-store'

const STYLE_SWATCHES: { value: DeviceLayer['style']; imageStyle: ImageFrameStyle; label: string; className: string }[] = [
  { value: 'light', imageStyle: 'light', label: 'Default', className: 'is-light' },
  { value: 'glass-light', imageStyle: 'glass-light', label: 'Glass Light', className: 'is-glass-light' },
  { value: 'glass-dark', imageStyle: 'glass-dark', label: 'Glass Dark', className: 'is-glass-dark' },
  { value: 'liquid-glass', imageStyle: 'liquid-glass', label: 'Liquid…', className: 'is-liquid' },
  { value: 'inset-light', imageStyle: 'inset-light', label: 'Inset Light', className: 'is-inset-light' },
  { value: 'inset-dark', imageStyle: 'inset-dark', label: 'Inset Dark', className: 'is-inset-dark' },
  /* G059 — Metal is a frame material in its own right, so it no longer borrows the dark screen. */
  { value: 'metal', imageStyle: 'metal', label: 'Metal…', className: 'is-metal' },
  { value: 'bezel', imageStyle: 'bezel', label: 'Bezel', className: 'is-bezel' },
]

const OVERFLOW_STYLE_SWATCHES: { value: DeviceLayer['style']; imageStyle: ImageFrameStyle; label: string; className: string }[] = [
  { value: 'outline', imageStyle: 'outline', label: 'Outline Glass', className: 'is-glass-light' },
  { value: 'border', imageStyle: 'border', label: 'Border', className: 'is-border' },
]

function imageStyleToDeviceStyle(frameStyle?: ImageFrameStyle): DeviceLayer['style'] | null {
  if (!frameStyle || frameStyle === 'none') return null
  return STYLE_SWATCHES.find((item) => item.imageStyle === frameStyle)?.value
    ?? OVERFLOW_STYLE_SWATCHES.find((item) => item.imageStyle === frameStyle)?.value
    ?? 'light'
}

const BORDER_OPTIONS = [
  { id: 'sharp', label: 'Sharp', radius: 0 },
  { id: 'curved', label: 'Curved', radius: 20 },
  { id: 'round', label: 'Round', radius: 64 },
] as const

const SHADOW_PRESETS: { id: 'none' | 'spread' | 'hug' | 'adaptive'; label: string; shadow: DeviceLayer['shadow'] }[] = [
  { id: 'none', label: 'None', shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' } },
  { id: 'spread', label: 'Spread', shadow: { blur: 34, offsetX: 0, offsetY: 16, opacity: 0.24, color: '#0f172a' } },
  { id: 'hug', label: 'Hug', shadow: { blur: 16, offsetX: 0, offsetY: 8, opacity: 0.28, color: '#000000' } },
  { id: 'adaptive', label: 'Adaptive', shadow: { blur: 40, offsetX: 0, offsetY: 20, opacity: 0.34, color: '#22103d' } },
]

interface SetupPanelProps {
  onBrowse: () => void
  onBrowseAssets: () => void
  onAddLogo: () => void
  importing: boolean
  onApplyLayout: (presetId: LayoutPresetId) => void
  canApplyLayout: boolean
  onFocusInspector: () => void
  onApplyDevice: (deviceId: DeviceId) => void
}

type ComboDevice = 'browser' | 'phone' | 'tablet' | 'watch' | 'laptop' | 'desktop'

const COMBO_PRESETS: { id: LayoutPresetId; name: string; devices: ComboDevice[] }[] = [
  { id: 'browser-phone', name: 'Browser and phone', devices: ['browser', 'phone'] },
  { id: 'phone-watch', name: 'Phone and watch', devices: ['phone', 'watch'] },
  { id: 'tablet-phone-watch', name: 'Tablet, phone and watch', devices: ['tablet', 'phone', 'watch'] },
  { id: 'tablet-phone', name: 'Tablet and phone', devices: ['tablet', 'phone'] },
  { id: 'laptop-tablet-phone', name: 'Laptop, tablet and phone', devices: ['laptop', 'tablet', 'phone'] },
  { id: 'laptop-tablet', name: 'Laptop and tablet', devices: ['laptop', 'tablet'] },
  { id: 'laptop-phone', name: 'Laptop and phone', devices: ['laptop', 'phone'] },
  { id: 'desktop-laptop-tablet-phone', name: 'Desktop, laptop, tablet and phone', devices: ['desktop', 'laptop', 'tablet', 'phone'] },
  { id: 'desktop-laptop-tablet', name: 'Desktop, laptop and tablet', devices: ['desktop', 'laptop', 'tablet'] },
  { id: 'desktop-laptop', name: 'Desktop and laptop', devices: ['desktop', 'laptop'] },
]

function ComboPreview({ presetId, family }: { presetId: LayoutPresetId; family: ComboDevice }) {
  return <LayoutMiniature presetId={presetId} background="#e9e9e9" family={family} />
}

export function SetupPanel({ onBrowse, onBrowseAssets, onAddLogo, importing, onApplyLayout, canApplyLayout, onFocusInspector, onApplyDevice }: SetupPanelProps) {
  const project = useProjectStore((state) => state.project)
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const assets = useEditorStore((state) => state.assets)
  const presetsMenu = useTransientMenu('presets')
  const deviceMenu = useTransientMenu('device-catalog')
  const [deviceQuery, setDeviceQuery] = useState('')
  const [deviceCategory, setDeviceCategory] = useState<DeviceCategory>('phone')
  const selectedLayer = project.layers.find((layer) => layer.id === selectedLayerId)
  const deviceLayer = selectedLayer?.type === 'device' ? selectedLayer : undefined
  const deviceLayers = project.layers.filter((layer): layer is DeviceLayer => layer.type === 'device')
  const imageLayer = selectedLayer?.type === 'image' ? selectedLayer : undefined
  const activeAssetId = deviceLayer?.screen.assetId ?? imageLayer?.assetId ?? (selectedLayer?.type === 'video' ? selectedLayer.assetId : '')
  const activeMediaAsset = activeAssetId ? assets[activeAssetId] : undefined
  const shadowLayer = imageLayer ?? deviceLayer
  const [pendingStyle, setPendingStyle] = useState<DeviceLayer['style']>('light')
  const [showMoreStyles, setShowMoreStyles] = useState(false)

  const activeStyle = deviceLayer?.style ?? imageStyleToDeviceStyle(imageLayer?.frameStyle) ?? pendingStyle
  const activeRadius = imageLayer?.radius ?? 20
  const activeBorder = activeRadius <= 2 ? 'sharp' : activeRadius >= 48 ? 'round' : 'curved'
  const activeShadow = shadowLayer
    ? (shadowLayer.shadow.opacity === 0
      ? 'none'
      : shadowLayer.shadow.blur <= 20
        ? 'hug'
        : shadowLayer.shadow.color !== '#000000' && shadowLayer.shadow.color !== '#0f172a'
          ? 'adaptive'
          : 'spread')
    : null

  const updateLayer = (mutate: (layer: Layer) => Layer) => {
    const current = useProjectStore.getState().project
    const id = useEditorStore.getState().selectedLayerId
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) => layer.id === id ? mutate(layer) : layer),
    })
  }

  const applyStyle = (swatch: { value: DeviceLayer['style']; imageStyle: ImageFrameStyle }) => {
    setPendingStyle(swatch.value)
    if (deviceLayer) {
      updateLayer((layer) => layer.type === 'device'
        ? {
            ...layer,
            style: swatch.value,
          }
        : layer)
    } else if (imageLayer) {
      updateLayer((layer) => layer.type === 'image' ? { ...layer, frameStyle: swatch.imageStyle } : layer)
    }
  }

  const applyRadius = (radius: number, during = false) => {
    const current = useProjectStore.getState().project
    const id = useEditorStore.getState().selectedLayerId
    const target = current.layers.find((layer) => layer.id === id)
    if (target?.type !== 'image') return
    const next = {
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) => layer.id === id && layer.type === 'image' ? { ...layer, radius } : layer),
    }
    if (during) updateProjectDuringTransaction(next)
    else commitProject(next)
  }

  const applyShadow = (preset: typeof SHADOW_PRESETS[number]) => {
    if (!shadowLayer) return
    let nextShadow = { ...preset.shadow }
    if (preset.id === 'adaptive') {
      const bg = project.canvas.background
      const sampleColor = bg.type === 'solid'
        ? bg.color
        : (bg.type === 'linear' || bg.type === 'radial')
          ? bg.stops[0]?.color ?? '#22103d'
          : '#22103d'
      nextShadow = { ...nextShadow, color: sampleColor }
    }
    updateLayer((layer) => layer.type === 'image' || layer.type === 'device'
      ? { ...layer, shadow: nextShadow }
      : layer)
  }

  const applyShadowOpacity = (opacity: number, during = false) => {
    const current = useProjectStore.getState().project
    const id = useEditorStore.getState().selectedLayerId
    const target = current.layers.find((layer) => layer.id === id)
    if (!target || (target.type !== 'image' && target.type !== 'device')) return
    const next = {
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) =>
        layer.id === id && (layer.type === 'image' || layer.type === 'device')
          ? { ...layer, shadow: { ...layer.shadow, opacity } }
          : layer,
      ),
    }
    if (during) updateProjectDuringTransaction(next)
    else commitProject(next)
  }

  const deviceName = deviceLayer ? DEVICE_REGISTRY[deviceLayer.deviceId].name : 'Screenshot'

  return (
    <section className="setup-panel" aria-label="Shot setup">
      <button
        ref={(node) => { presetsMenu.triggerRef.current = node }}
        className="setup-presets"
        type="button"
        aria-haspopup="true"
        aria-expanded={presetsMenu.open}
        onClick={presetsMenu.toggle}
      >
        <Icon name="grid" size={18} strokeWidth={0} /> Presets
      </button>

      {presetsMenu.open && (
        <section
          ref={(node) => { presetsMenu.surfaceRef.current = node }}
          className="combo-gallery"
          aria-label="All combos"
        >
          <h2>All Combos</h2>
          {COMBO_PRESETS.map((combo) => (
            <button
              key={combo.id}
              className="combo-card"
              type="button"
              disabled={!canApplyLayout}
              onClick={() => {
                onApplyLayout(combo.id)
                presetsMenu.close()
              }}
            >
              <span className="combo-card-copy">
                <strong>{combo.name}</strong>
                <small>{combo.devices.length} devices</small>
              </span>
              <ComboPreview presetId={combo.id} family={combo.devices[0] ?? 'phone'} />
            </button>
          ))}
        </section>
      )}

      <div className="setup-section setup-device-section">
        {deviceLayers.length > 1 && (
          <div className="setup-device-slots" role="group" aria-label="Select device slot">
            {deviceLayers.map((layer, index) => (
              <button key={layer.id} type="button" aria-label={`Select device ${index + 1}: ${DEVICE_REGISTRY[layer.deviceId].name}`} aria-pressed={selectedLayerId === layer.id} onClick={() => selectLayer(layer.id)}>
                {index + 1}
              </button>
            ))}
          </div>
        )}
        <h3>Device</h3>
        <button
          ref={(node) => { deviceMenu.triggerRef.current = node }}
          className={`setup-device${deviceMenu.open ? ' is-open' : ''}`}
          type="button"
          aria-haspopup="menu"
          aria-expanded={deviceMenu.open}
          aria-label={`Device: ${deviceName}`}
          onClick={deviceMenu.toggle}
        >
          <span className="setup-device-thumb" aria-hidden="true">
            <svg viewBox="0 0 42 29" preserveAspectRatio="none">
              <defs>
                <linearGradient id="device-thumb-sky" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#e3ecec" />
                  <stop offset="1" stopColor="#b9c7ca" />
                </linearGradient>
              </defs>
              <rect width="42" height="29" fill="url(#device-thumb-sky)" />
              <path d="M0 15.6h42v3.4H0z" fill="#788385" />
              <path d="M0 19h42v10H0z" fill="#303536" />
              <path d="M0 25.2h42" stroke="#798081" strokeWidth="1" strokeDasharray="3 4" />
              <path d="M12.7 18.3h16.6l2.8 3.2H9.7z" fill="#a31d1a" />
              <path d="M15.9 15.9h10c.9 0 1.6.4 2 1.1l.9 1.5H13l.8-1.6c.4-.7 1-1 2.1-1Z" fill="#c92a24" />
              <path d="M17.2 16.8h7.6l.5 1.2h-8.5z" fill="#adc1c4" />
              <circle cx="16.3" cy="21.1" r="1.4" fill="#141414" />
              <circle cx="28" cy="21.1" r="1.4" fill="#141414" />
              <path d="M0 0h42L27 9.5H15z" fill="#fff" opacity=".13" />
            </svg>
          </span>
          <span className="setup-device-copy">
            <strong>{deviceName}</strong>
            <small>{deviceLayer?.screen.assetId ? 'Screen slot' : 'Empty slot'}</small>
          </span>
          <span className="setup-device-chevrons" aria-hidden="true"><Icon name="up" size={13} /><Icon name="down" size={13} /></span>
        </button>
        {deviceMenu.open && (
          <div
            ref={(node) => { deviceMenu.surfaceRef.current = node }}
            className="device-catalog"
            role="dialog"
            aria-label="Device catalog"
          >
            <input
              className="device-catalog-search"
              aria-label="Search devices"
              type="search"
              placeholder="Search"
              value={deviceQuery}
              onChange={(event) => setDeviceQuery(event.currentTarget.value)}
            />
            <div className="device-category-tabs" role="tablist" aria-label="Device category">
              {(['phone', 'tablet', 'laptop', 'desktop', 'browser', 'watch'] as const).map((category) => (
                <button key={category} type="button" role="tab" aria-selected={deviceCategory === category} onClick={() => setDeviceCategory(category)}>
                  {category === 'desktop' ? 'Monitor' : category[0]!.toUpperCase() + category.slice(1)}
                </button>
              ))}
            </div>
            <div className="device-catalog-results">
              {Object.values(DEVICE_REGISTRY).filter((entry) => (entry.catalogVisible !== false || entry.id === deviceLayer?.deviceId) && entry.category === deviceCategory
                && entry.name.toLowerCase().includes(deviceQuery.trim().toLowerCase())).map((entry) => (
                    <button
                      key={entry.id}
                      className={`device-catalog-item${deviceLayer?.deviceId === entry.id ? ' is-active' : ''}`}
                      type="button"
                      onClick={() => {
                        onApplyDevice(entry.id)
                        deviceMenu.close()
                      }}
                    >
                      <span className={`device-catalog-preview is-${entry.category} is-${entry.design}`} aria-hidden="true"><span /></span>
                      <span className="device-catalog-name">
                        <Icon name={entry.category === 'tablet' ? 'tablet' : entry.category === 'laptop' ? 'laptop' : entry.category === 'desktop' ? 'desktop' : entry.category === 'browser' ? 'browser' : entry.category === 'watch' ? 'watch' : 'phone'} size={14} />
                        {entry.name}
                      </span>
                      {entry.screenResolution && (
                        <small>{entry.screenResolution.width} × {entry.screenResolution.height}</small>
                      )}
                    </button>
                  ))}
            </div>
          </div>
        )}
      </div>

      <div className="setup-section">
        <h3>Media</h3>
        <button className={`setup-media${importing ? ' is-busy' : ''}`} type="button" onClick={onBrowse} aria-label={importing ? 'Decoding media' : 'Add media'} disabled={importing} aria-busy={importing}>
          <span
            className="setup-media-plate"
            /* G053 — the empty insert takes the source ratio once a shot exists, instead of a fixed 100x80. */
            style={
              activeMediaAsset
                ? { aspectRatio: `${activeMediaAsset.width} / ${activeMediaAsset.height}`, height: 'auto', maxHeight: 80 }
                : { aspectRatio: '4 / 3', height: 'auto' }
            }
          >
            {importing ? (
              /* G031 — decoding is local work, so the label says so instead of implying an upload. */
              <span className="setup-media-decoding" role="status">
                <span className="setup-media-spinner" aria-hidden="true" />
                <span>Decoding</span>
              </span>
            ) : activeMediaAsset ? (
              <img
                className="setup-media-thumb"
                src={mediaPreviewUrl(activeMediaAsset)}
                alt=""
                style={{ aspectRatio: `${activeMediaAsset.width} / ${activeMediaAsset.height}` }}
              />
            ) : (
              <Icon name="plus" size={22} />
            )}
          </span>
        </button>
        <button className="setup-browse-assets" type="button" onClick={onBrowseAssets}>Browse assets</button>
      </div>

      <div className="setup-section setup-brand-section">
        <h3>Brand</h3>
        <button className="setup-brand-add" type="button" onClick={onAddLogo} aria-label="Add logo" disabled={importing}>
          <Icon name="image" size={15} /> Add logo
        </button>
      </div>

      <div className="setup-section setup-style">
        <h3>Style</h3>
        <div className="setup-style-grid" role="group" aria-label="Frame style">
          {STYLE_SWATCHES.map((swatch) => (
            <button
              key={swatch.label}
              className={`setup-style-swatch ${swatch.className}${activeStyle === swatch.value && (!imageLayer || imageLayer.frameStyle === swatch.imageStyle) ? ' is-active' : ''}`}
              type="button"
              aria-label={`Frame style: ${swatch.label}`}
              aria-pressed={activeStyle === swatch.value && (!imageLayer || imageLayer.frameStyle === swatch.imageStyle)}
              onClick={() => applyStyle(swatch)}
            >
              <span className="setup-style-art" aria-hidden="true"><i /></span>
              <span className="setup-style-label">{swatch.label}</span>
            </button>
          ))}
          <button
            className="setup-style-swatch is-more"
            type="button"
            aria-label="More frame styles"
            aria-expanded={showMoreStyles}
            onClick={() => setShowMoreStyles((open) => !open)}
          >
            <span className="setup-style-art" aria-hidden="true"><i>···</i></span>
            <span className="setup-style-label">&nbsp;</span>
          </button>
          {showMoreStyles && OVERFLOW_STYLE_SWATCHES.map((swatch) => (
            <button
              key={`extra-${swatch.label}`}
              className={`setup-style-swatch ${swatch.className}${activeStyle === swatch.value && (!imageLayer || imageLayer.frameStyle === swatch.imageStyle) ? ' is-active' : ''}`}
              type="button"
              aria-label={`Frame style: ${swatch.label}`}
              aria-pressed={activeStyle === swatch.value && (!imageLayer || imageLayer.frameStyle === swatch.imageStyle)}
              onClick={() => applyStyle(swatch)}
            >
              <span className="setup-style-art" aria-hidden="true"><i /></span>
              <span className="setup-style-label">{swatch.label}</span>
            </button>
          ))}
        </div>
      </div>

      {deviceLayer && DEVICE_REGISTRY[deviceLayer.deviceId].category === 'watch' && (
        <div className="setup-section watch-band-section">
          <h3>Band</h3>
          <div className="watch-band-grid" role="group" aria-label="Watch band">
            {([
              ['sport', 'Sport'],
              ['woven', 'Woven'],
              ['steel', 'Steel'],
              ['leather', 'Leather'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`watch-band-option is-${value}${(deviceLayer.watchBand ?? 'sport') === value ? ' is-active' : ''}`}
                aria-pressed={(deviceLayer.watchBand ?? 'sport') === value}
                onClick={() => updateLayer((layer) => layer.type === 'device' ? { ...layer, watchBand: value } : layer)}
              >
                <span aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {deviceLayer && (
        <div className="setup-section setup-camera-distance">
          <h3>Perspective</h3>
          <label className="setup-radius">
            <span>Camera</span>
            <input type="range" aria-label="Camera distance" min="0.6" max="3" step="0.05" value={deviceLayer.cameraDistance ?? 1.6} onChange={(event) => updateLayer((layer) => layer.type === 'device' ? { ...layer, cameraDistance: Number(event.currentTarget.value) } : layer)} />
            <b>{(deviceLayer.cameraDistance ?? 1.6).toFixed(2)}×</b>
          </label>
        </div>
      )}

      <div className="setup-section setup-border-section">
        <h3>Border</h3>
        <div className="setup-border-grid" role="group" aria-label="Border corners">
          {BORDER_OPTIONS.map((option) => (
            <button
              key={option.id}
              className={`setup-border-option${activeBorder === option.id ? ' is-active' : ''}`}
              type="button"
              aria-label={`Border: ${option.label}`}
              aria-pressed={activeBorder === option.id}
              onClick={() => {
                if (imageLayer) {
                  beginHistoryTransaction()
                  applyRadius(option.radius, true)
                  finishHistoryTransaction()
                }
              }}
            >
              <span className={`setup-border-art is-${option.id}`} aria-hidden="true" />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
        <div className="setup-radius">
          <span>Radius</span>
          <input
            aria-label="Frame radius"
            type="range"
            min="0"
            max="90"
            step="1"
            value={activeRadius}
            disabled={!imageLayer}
            onPointerDown={beginHistoryTransaction}
            onPointerUp={finishHistoryTransaction}
            onBlur={finishHistoryTransaction}
            onChange={(event) => applyRadius(Number(event.currentTarget.value), true)}
          />
          <b>{Math.round(activeRadius)}</b>
        </div>
      </div>

      <div className="setup-section setup-shadow">
        <div className="setup-section-head">
          <h3>Shadow</h3>
          <button
            className="setup-section-icon-button"
            type="button"
            aria-label="More shadow settings"
            onClick={onFocusInspector}
          >
            <Icon name="sliders" size={14} />
          </button>
        </div>
        <div className="setup-shadow-grid" role="group" aria-label="Shadow">
          {SHADOW_PRESETS.map((preset) => (
            <button
              key={preset.id}
              className={`setup-shadow-option is-${preset.id}${activeShadow === preset.id ? ' is-active' : ''}`}
              type="button"
              aria-label={`Shadow: ${preset.label}`}
              aria-pressed={activeShadow === preset.id}
              disabled={!shadowLayer}
              onClick={() => applyShadow(preset)}
            >
              <span className="setup-shadow-art" aria-hidden="true"><i /></span>
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
        <label className="setup-shadow-opacity">
          <span>Opacity</span>
          <input
            aria-label="Shadow opacity"
            type="range"
            min="0"
            max="1"
            step="0.02"
            value={shadowLayer?.shadow.opacity ?? 0}
            disabled={!shadowLayer}
            onPointerDown={beginHistoryTransaction}
            onPointerUp={finishHistoryTransaction}
            onBlur={finishHistoryTransaction}
            onChange={(event) => applyShadowOpacity(Number(event.currentTarget.value), true)}
          />
          <b>{Math.round((shadowLayer?.shadow.opacity ?? 0) * 100)}%</b>
        </label>
      </div>
    </section>
  )
}
