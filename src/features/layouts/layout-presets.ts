import { DEVICE_REGISTRY } from '../../rendering/devices/device-registry'
import { createId, type DeviceLayer, type ImageLayer, type Project } from '../../schemas/project'

export type LayoutPresetId =
  | 'phone-center'
  | 'phone-tilt'
  | 'browser-window'
  | 'laptop-stage'
  | 'phone-pair'
  | 'browser-phone'
  | 'phone-trio'
  | 'browser-offset'
  | 'tablet-center'
  | 'desktop-stage'
  | 'tablet-phone'
  | 'phone-watch'
  | 'tablet-phone-watch'
  | 'laptop-tablet-phone'
  | 'laptop-tablet'
  | 'laptop-phone'
  | 'desktop-laptop-tablet-phone'
  | 'desktop-laptop-tablet'
  | 'desktop-laptop'

export interface LayoutPreset {
  id: LayoutPresetId
  name: string
  note: string
}

export const LAYOUT_PRESETS: readonly LayoutPreset[] = [
  { id: 'phone-center', name: 'Center stage', note: 'A single screen, framed' },
  { id: 'phone-tilt', name: 'Easy angle', note: 'A little movement' },
  { id: 'browser-window', name: 'Browser view', note: 'Wide product capture' },
  { id: 'laptop-stage', name: 'Desk display', note: 'A larger canvas' },
  { id: 'phone-pair', name: 'Two-up', note: 'A paired presentation' },
  { id: 'browser-phone', name: 'Browser and phone', note: 'Browser and phone' },
  { id: 'phone-watch', name: 'Phone and watch', note: 'Phone and watch' },
  { id: 'tablet-phone-watch', name: 'Tablet, phone and watch', note: 'Three devices' },
  { id: 'laptop-tablet-phone', name: 'Laptop, tablet and phone', note: 'Three devices' },
  { id: 'laptop-tablet', name: 'Laptop and tablet', note: 'Two devices' },
  { id: 'laptop-phone', name: 'Laptop and phone', note: 'Two devices' },
  { id: 'desktop-laptop-tablet-phone', name: 'Desktop, laptop, tablet and phone', note: 'Four devices' },
  { id: 'desktop-laptop-tablet', name: 'Desktop, laptop and tablet', note: 'Three devices' },
  { id: 'desktop-laptop', name: 'Desktop and laptop', note: 'Two devices' },
  { id: 'phone-trio', name: 'Screen sequence', note: 'Three moments together' },
  { id: 'browser-offset', name: 'Window offset', note: 'A soft editorial shift' },
  { id: 'tablet-center', name: 'Tablet stage', note: 'A framed touch screen' },
  { id: 'desktop-stage', name: 'Desktop stage', note: 'A full-width display' },
  { id: 'tablet-phone', name: 'Tablet and phone', note: 'Two screen sizes' },
]

interface FramePlacement {
  deviceId: DeviceLayer['deviceId']
  x: number
  y: number
  maxWidth: number
  maxHeight: number
  rotation: number
  style: DeviceLayer['style']
}

const SHADOW: DeviceLayer['shadow'] = {
  blur: 28,
  offsetX: 0,
  offsetY: 18,
  opacity: 0.18,
  color: '#182322',
}

const PLACEMENTS: Record<LayoutPresetId, readonly FramePlacement[]> = {
  'phone-center': [{ deviceId: 'generic-phone', x: 0.5, y: 0.51, maxWidth: 0.34, maxHeight: 0.8, rotation: 0, style: 'light' }],
  'phone-tilt': [{ deviceId: 'generic-phone', x: 0.5, y: 0.52, maxWidth: 0.37, maxHeight: 0.82, rotation: -7, style: 'dark' }],
  'browser-window': [{ deviceId: 'generic-browser', x: 0.5, y: 0.5, maxWidth: 0.9, maxHeight: 0.79, rotation: 0, style: 'light' }],
  'laptop-stage': [{ deviceId: 'generic-laptop', x: 0.5, y: 0.54, maxWidth: 0.94, maxHeight: 0.9, rotation: 0, style: 'dark' }],
  'phone-pair': [
    { deviceId: 'generic-phone', x: 0.35, y: 0.53, maxWidth: 0.29, maxHeight: 0.7, rotation: -6, style: 'light' },
    { deviceId: 'generic-phone', x: 0.66, y: 0.47, maxWidth: 0.29, maxHeight: 0.7, rotation: 6, style: 'dark' },
  ],
  'browser-phone': [
    { deviceId: 'generic-browser', x: 0.46, y: 0.54, maxWidth: 0.82, maxHeight: 0.72, rotation: -1, style: 'light' },
    { deviceId: 'generic-phone', x: 0.77, y: 0.55, maxWidth: 0.27, maxHeight: 0.69, rotation: 5, style: 'dark' },
  ],
  'phone-trio': [
    { deviceId: 'generic-phone', x: 0.28, y: 0.54, maxWidth: 0.25, maxHeight: 0.62, rotation: -9, style: 'light' },
    { deviceId: 'generic-phone', x: 0.5, y: 0.47, maxWidth: 0.27, maxHeight: 0.68, rotation: 0, style: 'dark' },
    { deviceId: 'generic-phone', x: 0.72, y: 0.54, maxWidth: 0.25, maxHeight: 0.62, rotation: 9, style: 'outline' },
  ],
  'browser-offset': [{ deviceId: 'generic-browser', x: 0.53, y: 0.47, maxWidth: 0.88, maxHeight: 0.78, rotation: 2, style: 'outline' }],
  'tablet-center': [{ deviceId: 'generic-tablet', x: 0.5, y: 0.5, maxWidth: 0.58, maxHeight: 0.84, rotation: 0, style: 'light' }],
  'desktop-stage': [{ deviceId: 'generic-desktop', x: 0.5, y: 0.48, maxWidth: 0.92, maxHeight: 0.94, rotation: 0, style: 'dark' }],
  'tablet-phone': [
    { deviceId: 'generic-tablet', x: 0.46, y: 0.5, maxWidth: 0.58, maxHeight: 0.78, rotation: -3, style: 'light' },
    { deviceId: 'generic-phone', x: 0.8, y: 0.55, maxWidth: 0.24, maxHeight: 0.65, rotation: 5, style: 'dark' },
  ],
  'phone-watch': [
    { deviceId: 'generic-phone', x: 0.42, y: 0.52, maxWidth: 0.34, maxHeight: 0.8, rotation: 0, style: 'light' },
    { deviceId: 'generic-watch', x: 0.7, y: 0.6, maxWidth: 0.16, maxHeight: 0.3, rotation: 0, style: 'dark' },
  ],
  'tablet-phone-watch': [
    { deviceId: 'generic-tablet', x: 0.32, y: 0.5, maxWidth: 0.42, maxHeight: 0.74, rotation: 0, style: 'light' },
    { deviceId: 'generic-phone', x: 0.66, y: 0.5, maxWidth: 0.22, maxHeight: 0.6, rotation: 0, style: 'dark' },
    { deviceId: 'generic-watch', x: 0.84, y: 0.66, maxWidth: 0.12, maxHeight: 0.22, rotation: 0, style: 'outline' },
  ],
  'laptop-tablet-phone': [
    { deviceId: 'generic-laptop', x: 0.4, y: 0.5, maxWidth: 0.72, maxHeight: 0.76, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', x: 0.72, y: 0.54, maxWidth: 0.36, maxHeight: 0.6, rotation: 0, style: 'dark' },
    { deviceId: 'generic-phone', x: 0.85, y: 0.6, maxWidth: 0.19, maxHeight: 0.52, rotation: 0, style: 'dark' },
  ],
  'laptop-tablet': [
    { deviceId: 'generic-laptop', x: 0.42, y: 0.5, maxWidth: 0.76, maxHeight: 0.78, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', x: 0.78, y: 0.56, maxWidth: 0.38, maxHeight: 0.64, rotation: 0, style: 'dark' },
  ],
  'laptop-phone': [
    { deviceId: 'generic-laptop', x: 0.44, y: 0.52, maxWidth: 0.8, maxHeight: 0.8, rotation: 0, style: 'light' },
    { deviceId: 'generic-phone', x: 0.8, y: 0.58, maxWidth: 0.23, maxHeight: 0.62, rotation: 0, style: 'dark' },
  ],
  'desktop-laptop-tablet-phone': [
    { deviceId: 'generic-desktop', x: 0.44, y: 0.46, maxWidth: 0.74, maxHeight: 0.78, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', x: 0.28, y: 0.62, maxWidth: 0.48, maxHeight: 0.52, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', x: 0.72, y: 0.6, maxWidth: 0.28, maxHeight: 0.5, rotation: 0, style: 'dark' },
    { deviceId: 'generic-phone', x: 0.86, y: 0.64, maxWidth: 0.16, maxHeight: 0.46, rotation: 0, style: 'light' },
  ],
  'desktop-laptop-tablet': [
    { deviceId: 'generic-desktop', x: 0.48, y: 0.46, maxWidth: 0.78, maxHeight: 0.8, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', x: 0.28, y: 0.62, maxWidth: 0.5, maxHeight: 0.54, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', x: 0.78, y: 0.6, maxWidth: 0.32, maxHeight: 0.54, rotation: 0, style: 'light' },
  ],
  'desktop-laptop': [
    { deviceId: 'generic-desktop', x: 0.44, y: 0.48, maxWidth: 0.82, maxHeight: 0.82, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', x: 0.74, y: 0.62, maxWidth: 0.54, maxHeight: 0.56, rotation: 0, style: 'light' },
  ],
}

function getScreenAssetId(layer: ImageLayer | DeviceLayer): string {
  return layer.type === 'device' ? layer.screen.assetId : layer.assetId
}

function getPlacementScale(
  placement: FramePlacement,
  canvas: Project['canvas'],
): number {
  const device = DEVICE_REGISTRY[placement.deviceId]
  return Math.min(
    (canvas.width * placement.maxWidth) / device.width,
    (canvas.height * placement.maxHeight) / device.height,
    4,
  )
}

function makeDeviceLayer(
  assetId: string,
  sourceName: string,
  placement: FramePlacement,
  project: Project,
): DeviceLayer {
  const device = DEVICE_REGISTRY[placement.deviceId]
  const scale = getPlacementScale(placement, project.canvas)

  return {
    id: createId('layer'),
    name: `${device.name} · ${sourceName}`.slice(0, 80),
    type: 'device',
    deviceId: placement.deviceId,
    orientation: 'portrait',
    style: placement.style,
    screen: { assetId, crop: { x: 0.5, y: 0.5, zoom: 1 } },
    visible: true,
    locked: false,
    transform: {
      x: project.canvas.width * placement.x,
      y: project.canvas.height * placement.y,
      scaleX: scale,
      scaleY: scale,
      rotation: placement.rotation,
    },
    shadow: { ...SHADOW },
  }
}

export function makeEmptyDeviceLayer(deviceId: DeviceLayer['deviceId'], project: Project): DeviceLayer {
  const device = DEVICE_REGISTRY[deviceId]
  const scale = Math.min(
    (project.canvas.width * 0.38) / device.width,
    (project.canvas.height * 0.8) / device.height,
    1.5,
  )
  return {
    id: createId('layer'),
    name: device.name,
    type: 'device',
    deviceId,
    orientation: 'portrait',
    style: 'light',
    screen: { assetId: '', crop: { x: 0.5, y: 0.5, zoom: 1 } },
    visible: true,
    locked: false,
    transform: { x: project.canvas.width / 2, y: project.canvas.height / 2, scaleX: scale, scaleY: scale, rotation: 0 },
    shadow: { ...SHADOW },
  }
}

export function applyLayoutPreset(
  project: Project,
  sourceLayerId: string,
  presetId: LayoutPresetId,
): Project {
  const sourceIndex = project.layers.findIndex((layer) => layer.id === sourceLayerId)
  if (sourceIndex < 0) return project
  const source = project.layers[sourceIndex]
  if (!source || source.locked || (source.type !== 'image' && source.type !== 'device')) return project

  const sourceAssetId = getScreenAssetId(source)
  const name = source.name.replace(/^[^·]+ · /, '')
  const replacements = PLACEMENTS[presetId].map((placement) =>
    makeDeviceLayer(sourceAssetId, name, placement, project),
  )
  const layers = project.layers.filter((layer) => layer.id !== sourceLayerId)
  layers.splice(sourceIndex, 0, ...replacements)

  return {
    ...project,
    updatedAt: new Date().toISOString(),
    layers,
  }
}

export function makeDeviceLayerFromImage(
  source: ImageLayer | DeviceLayer,
  deviceId: DeviceLayer['deviceId'],
  project: Project,
): DeviceLayer {
  const device = DEVICE_REGISTRY[deviceId]
  const assetId = getScreenAssetId(source)
  const scale = Math.min(
    (project.canvas.width * 0.38) / device.width,
    (project.canvas.height * 0.8) / device.height,
    1.5,
  )

  return {
    id: source.id,
    name: `${device.name} · ${source.name.replace(/^[^·]+ · /, '')}`.slice(0, 80),
    type: 'device',
    deviceId,
    orientation: source.type === 'device' && (device.category === 'phone' || device.category === 'tablet') ? source.orientation : 'portrait',
    style: source.type === 'device' ? source.style : 'light',
    ...(source.type === 'device' && source.finish ? { finish: source.finish } : {}),
    ...(device.category === 'watch' ? { watchBand: source.type === 'device' ? source.watchBand ?? 'sport' : 'sport' as const } : {}),
    ...(source.type === 'device' && device.category === 'browser' && source.chrome ? { chrome: source.chrome } : {}),
    screen: {
      assetId,
      crop: source.type === 'device' ? source.screen.crop : { x: 0.5, y: 0.5, zoom: 1 },
    },
    visible: source.visible,
    locked: source.locked,
    transform: {
      ...source.transform,
      scaleX: scale,
      scaleY: scale,
    },
    shadow: source.type === 'device' ? { ...source.shadow } : { ...SHADOW },
  }
}
