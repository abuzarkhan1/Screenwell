import { useState } from 'react'
import { Icon } from '../../app/Icon'
import { DEVICE_REGISTRY } from '../../rendering/devices'
import type { DeviceId } from '../../rendering/devices'
import type { DeviceLayer, Layer } from '../../schemas/project'
import type { LayoutPresetId } from '../layouts/layout-presets'
import { beginHistoryTransaction, commitProject, finishHistoryTransaction, updateProjectDuringTransaction } from '../../state/history-store'
import { useProjectStore } from '../../state/project-store'
import { useEditorStore } from '../../state/editor-store'

const STYLE_SWATCHES: { value: DeviceLayer['style']; label: string; className: string }[] = [
  { value: 'light', label: 'Default', className: 'is-light' },
  { value: 'glass-light', label: 'Glass Light', className: 'is-glass-light' },
  { value: 'glass-dark', label: 'Glass Dark', className: 'is-glass-dark' },
  { value: 'liquid-glass', label: 'Liquid…', className: 'is-liquid' },
  { value: 'inset-light', label: 'Inset Light', className: 'is-inset-light' },
  { value: 'inset-dark', label: 'Inset Dark', className: 'is-inset-dark' },
  { value: 'dark', label: 'Metal…', className: 'is-metal' },
  { value: 'border', label: 'Bezel', className: 'is-bezel' },
]

const BORDER_OPTIONS = [
  { id: 'sharp', label: 'Sharp', radius: 0 },
  { id: 'curved', label: 'Curved', radius: 20 },
  { id: 'round', label: 'Round', radius: 64 },
] as const

const SHADOW_PRESETS: { id: string; label: string; shadow: DeviceLayer['shadow'] }[] = [
  { id: 'none', label: 'None', shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' } },
  { id: 'soft', label: 'Soft', shadow: { blur: 24, offsetX: 0, offsetY: 10, opacity: 0.16, color: '#000000' } },
  { id: 'lift', label: 'Lift', shadow: { blur: 38, offsetX: 0, offsetY: 18, opacity: 0.3, color: '#22103d' } },
]

interface SetupPanelProps {
  onBrowse: () => void
  onAddLogo: () => void
  importing: boolean
  onApplyLayout: (presetId: LayoutPresetId) => void
  canApplyLayout: boolean
  onFocusInspector: () => void
  onApplyDevice: (deviceId: DeviceId) => void
}

type ComboDevice = 'browser' | 'phone' | 'tablet' | 'watch'

const COMBO_PRESETS: { id: LayoutPresetId; name: string; devices: ComboDevice[] }[] = [
  { id: 'browser-phone', name: 'Browser and phone', devices: ['browser', 'phone'] },
  { id: 'phone-watch', name: 'Phone and watch', devices: ['phone', 'watch'] },
  { id: 'tablet-phone-watch', name: 'Tablet, phone and watch', devices: ['tablet', 'phone', 'watch'] },
  { id: 'tablet-phone', name: 'Tablet and phone', devices: ['tablet', 'phone'] },
]

function ComboPreview({ devices }: { devices: ComboDevice[] }) {
  return (
    <span className={`combo-preview is-${devices.join('-')}`} aria-hidden="true">
      {devices.map((device) => (
        <span key={device} className={`combo-device is-${device}`}>
          <span />
        </span>
      ))}
    </span>
  )
}

export function SetupPanel({ onBrowse, onAddLogo, importing, onApplyLayout, canApplyLayout, onFocusInspector, onApplyDevice }: SetupPanelProps) {
  const project = useProjectStore((state) => state.project)
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId)
  const [presetsOpen, setPresetsOpen] = useState(false)
  const [deviceCatalogOpen, setDeviceCatalogOpen] = useState(false)
  const [deviceQuery, setDeviceQuery] = useState('')
  const selectedLayer = project.layers.find((layer) => layer.id === selectedLayerId)
  const deviceLayer = selectedLayer?.type === 'device' ? selectedLayer : undefined
  const imageLayer = selectedLayer?.type === 'image' ? selectedLayer : undefined
  const shadowLayer = imageLayer ?? deviceLayer
  const [pendingStyle, setPendingStyle] = useState<DeviceLayer['style']>('light')

  const activeStyle = deviceLayer?.style ?? pendingStyle
  const activeRadius = imageLayer?.radius ?? 20
  const activeBorder = activeRadius <= 2 ? 'sharp' : activeRadius >= 48 ? 'round' : 'curved'
  const activeShadow = shadowLayer
    ? (shadowLayer.shadow.opacity === 0 ? 'none' : shadowLayer.shadow.blur >= 30 ? 'lift' : 'soft')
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

  const applyStyle = (style: DeviceLayer['style']) => {
    setPendingStyle(style)
    if (deviceLayer) updateLayer((layer) => layer.type === 'device' ? { ...layer, style } : layer)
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
    updateLayer((layer) => layer.type === 'image' || layer.type === 'device'
      ? { ...layer, shadow: { ...preset.shadow } }
      : layer)
  }

  const deviceName = deviceLayer ? DEVICE_REGISTRY[deviceLayer.deviceId].name : 'Screenshot'

  return (
    <section className="setup-panel" aria-label="Shot setup">
      <button className="setup-presets" type="button" aria-expanded={presetsOpen} onClick={() => setPresetsOpen((open) => !open)}>
        <Icon name="grid" size={15} /> Presets
      </button>

      {presetsOpen && (
        <section className="combo-gallery" aria-label="All combos">
          <h2>All Combos</h2>
          {COMBO_PRESETS.map((combo) => (
            <button
              key={combo.id}
              className="combo-card"
              type="button"
              disabled={!canApplyLayout}
              onClick={() => {
                onApplyLayout(combo.id)
                setPresetsOpen(false)
              }}
            >
              <span className="combo-card-copy">
                <strong>{combo.name}</strong>
                <small>{combo.devices.length} devices</small>
              </span>
              <ComboPreview devices={combo.devices} />
            </button>
          ))}
        </section>
      )}

      <div className="setup-section">
        <h3>Device</h3>
        <button
          className={`setup-device${deviceCatalogOpen ? ' is-open' : ''}`}
          type="button"
          aria-haspopup="menu"
          aria-expanded={deviceCatalogOpen}
          aria-label={`Device: ${deviceName}`}
          onClick={() => setDeviceCatalogOpen((open) => !open)}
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
            <small>Adapts To Media</small>
          </span>
          <span className="setup-device-chevrons" aria-hidden="true"><Icon name="up" size={13} /><Icon name="down" size={13} /></span>
        </button>
        {deviceCatalogOpen && (
          <div className="device-catalog" role="menu" aria-label="Device catalog">
            <input
              className="device-catalog-search"
              aria-label="Search devices"
              type="search"
              placeholder="Search"
              value={deviceQuery}
              onChange={(event) => setDeviceQuery(event.currentTarget.value)}
            />
            {(['phone', 'tablet', 'laptop', 'desktop', 'browser', 'watch'] as const).map((category) => {
              const devices = Object.values(DEVICE_REGISTRY).filter((entry) => entry.category === category
                && entry.name.toLowerCase().includes(deviceQuery.trim().toLowerCase()))
              if (devices.length === 0) return null
              return (
                <div className="device-catalog-group" key={category}>
                  <h4>{category}</h4>
                  {devices.map((entry) => (
                    <button
                      key={entry.id}
                      className={`device-catalog-item${deviceLayer?.deviceId === entry.id ? ' is-active' : ''}`}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onApplyDevice(entry.id)
                        setDeviceCatalogOpen(false)
                      }}
                    >
                      <span className="device-catalog-name">
                        <Icon name={category === 'tablet' ? 'tablet' : category === 'laptop' ? 'laptop' : category === 'desktop' ? 'desktop' : category === 'browser' ? 'browser' : category === 'watch' ? 'watch' : 'phone'} size={14} />
                        {entry.name}
                      </span>
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div className="setup-section">
        <div className="setup-section-head">
          <h3>Media</h3>
          <button className="setup-section-icon" type="button" onClick={onAddLogo} aria-label="Add logo" disabled={importing}>
            <Icon name="image" size={15} />
          </button>
        </div>
        <button className={`setup-media${importing ? ' is-busy' : ''}`} type="button" onClick={onBrowse} aria-label="Add media" disabled={importing}>
          <span className="setup-media-plate">
            <Icon name="plus" size={22} />
          </span>
        </button>
      </div>

      <div className="setup-section setup-style">
        <h3>Style</h3>
        <div className="setup-style-grid" role="group" aria-label="Frame style">
          {STYLE_SWATCHES.map((swatch) => (
            <button
              key={swatch.value}
              className={`setup-style-swatch ${swatch.className}${activeStyle === swatch.value ? ' is-active' : ''}`}
              type="button"
              aria-label={`Frame style: ${swatch.label}`}
              aria-pressed={activeStyle === swatch.value}
              onClick={() => applyStyle(swatch.value)}
            >
              <span className="setup-style-art" aria-hidden="true"><i /></span>
              <span className="setup-style-label">{swatch.label}</span>
            </button>
          ))}
          <button className="setup-style-swatch is-more" type="button" aria-label="More frame styles" onClick={onFocusInspector}>
            <span className="setup-style-art" aria-hidden="true"><i>···</i></span>
            <span className="setup-style-label">&nbsp;</span>
          </button>
        </div>
      </div>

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
          <span className="setup-section-icon" aria-hidden="true"><Icon name="sliders" size={14} /></span>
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
      </div>
    </section>
  )
}
