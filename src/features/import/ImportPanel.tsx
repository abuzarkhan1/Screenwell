import { Icon } from '../../app/Icon'
import type { Layer, ShapeLayer } from '../../schemas/project'
import { DEVICE_REGISTRY } from '../../rendering/devices'

interface ImportPanelProps {
  layers: Layer[]
  selectedLayerId: string | null
  onSelect: (layerId: string) => void
  onToggleVisibility: (layerId: string) => void
  onMoveLayer: (layerId: string, direction: -1 | 1) => void
  onAddText: () => void
  onAddShape: (kind: ShapeLayer['kind']) => void
}

function layerIcon(layer: Layer) {
  if (layer.type === 'image') return 'image' as const
  if (layer.type === 'video') return 'video' as const
  if (layer.type === 'text') return 'type' as const
  if (layer.type === 'shape') return 'shape' as const
  const category = DEVICE_REGISTRY[layer.deviceId].category
  return ({ phone: 'phone', tablet: 'tablet', watch: 'watch', browser: 'browser', laptop: 'laptop', desktop: 'desktop' } as const)[category]
}

function layerKind(layer: Layer): string {
  if (layer.type === 'image') return 'IMAGE'
  if (layer.type === 'video') return 'VIDEO'
  if (layer.type === 'text') return 'TEXT'
  if (layer.type === 'shape') return `SHAPE · ${layer.kind.toUpperCase()}`
  return DEVICE_REGISTRY[layer.deviceId].name.toUpperCase()
}

export function ImportPanel({
  layers,
  selectedLayerId,
  onSelect,
  onToggleVisibility,
  onMoveLayer,
  onAddText,
  onAddShape,
}: ImportPanelProps) {
  return (
    <section className="import-panel" aria-label="Media and layers">
      <section className="layers-section" aria-labelledby="layers-heading">
        <div className="section-heading">
          <div className="section-heading-label">
            <Icon name="layers" size={16} />
            <h3 id="layers-heading">Layers</h3>
          </div>
          <span className="layer-count">{String(layers.length).padStart(2, '0')}</span>
        </div>
        <div className="layer-create-actions">
          <button className="layer-create-button" type="button" onClick={onAddText} aria-label="Add text layer"><Icon name="type" size={14} /> Text</button>
          <label className="layer-shape-select">
            <span className="visually-hidden">Add shape layer</span>
            <select aria-label="Add shape layer" value="" onChange={(event) => {
              if (event.currentTarget.value) onAddShape(event.currentTarget.value as ShapeLayer['kind'])
            }}>
              <option value="" disabled>Shape</option>
              <option value="rect">Rectangle</option>
              <option value="ellipse">Ellipse</option>
              <option value="line">Line</option>
              <option value="arrow">Arrow</option>
              <option value="callout">Callout</option>
            </select>
          </label>
        </div>

        {layers.length === 0 ? (
          <p className="empty-layers">Screens and frames you add will show up here.</p>
        ) : (
          <div className="layer-list" role="list" aria-label="Canvas layers">
            {[...layers].reverse().map((layer, reverseIndex) => {
              const index = layers.length - reverseIndex - 1
              return (
                <div className="layer-item" role="listitem" key={layer.id}>
                  <button
                    className={`layer-row${selectedLayerId === layer.id ? ' is-selected' : ''}${!layer.visible ? ' is-hidden' : ''}`}
                    type="button"
                    aria-pressed={selectedLayerId === layer.id}
                    onClick={() => onSelect(layer.id)}
                  >
                    <span className="layer-thumb"><Icon name={layerIcon(layer)} size={16} /></span>
                    <span className="layer-name-wrap">
                      <span className="layer-name">{layer.name}</span>
                      <span className="layer-kind">{layerKind(layer)} · {String(index + 1).padStart(2, '0')}</span>
                    </span>
                  </button>
                  <div className="layer-actions">
                    <button className="icon-button small-action" type="button" aria-label={`Move ${layer.name} up`} title="Move up" disabled={index >= layers.length - 1} onClick={() => onMoveLayer(layer.id, 1)}><Icon name="up" size={14} /></button>
                    <button className="icon-button small-action" type="button" aria-label={`Move ${layer.name} down`} title="Move down" disabled={index <= 0} onClick={() => onMoveLayer(layer.id, -1)}><Icon name="down" size={14} /></button>
                    <button className="icon-button small-action" type="button" aria-label={`${layer.visible ? 'Hide' : 'Show'} ${layer.name}`} title={layer.visible ? 'Hide layer' : 'Show layer'} aria-pressed={!layer.visible} onClick={() => onToggleVisibility(layer.id)}><Icon name={layer.visible ? 'eye' : 'eyeOff'} size={14} /></button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </section>
  )
}
