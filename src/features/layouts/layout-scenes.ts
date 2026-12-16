import { createId, type DeviceLayer, type ImageLayer, type Layer, type Project } from '../../schemas/project'
import { DEVICE_REGISTRY } from '../../rendering/devices/device-registry'
import { LAYOUT_PRESETS, type LayoutPresetId } from './layout-presets'

/**
 * One description of a layout, shared by the scene renderer, the rail previews, the empty-canvas
 * scene picker and the apply action. A slot without a `family` keeps the source media; every
 * other slot starts blank so two-up arrangements never paint the same screenshot twice (G088).
 */
export interface LayoutSlot {
  deviceId: DeviceLayer['deviceId'] | null
  x: number
  y: number
  scale: number
  rotation: number
  style: DeviceLayer['style']
  family: 'phone' | 'tablet' | 'laptop' | 'desktop' | 'watch' | 'browser'
}

const SHADOW: DeviceLayer['shadow'] = { blur: 28, offsetX: 0, offsetY: 18, opacity: 0.18, color: '#182322' }

function scaleFor(deviceId: DeviceLayer['deviceId'], maxWidth: number, maxHeight: number, canvas = { width: 1200, height: 900 }, orientation: DeviceLayer['orientation'] = 'portrait'): number {
  const device = DEVICE_REGISTRY[deviceId]
  const width = orientation === 'landscape' ? device.height : device.width
  const height = orientation === 'landscape' ? device.width : device.height
  return Math.min((canvas.width * maxWidth) / width, (canvas.height * maxHeight) / height, 4)
}

type SlotSpec = Omit<LayoutSlot, 'scale'> & { maxWidth: number; maxHeight: number; blank?: boolean }

interface LayoutScene {
  id: LayoutPresetId
  slots: readonly SlotSpec[]
  /** Angled layouts express their angle as exportable perspective rather than layer rotation. */
  perspective?: { rotationX: number; rotationY: number; distance: number }
}

export const LAYOUT_SCENES: Record<LayoutPresetId, LayoutScene> = {
  'phone-center': { id: 'phone-center', slots: [{ deviceId: 'generic-phone', family: 'phone', x: 0.5, y: 0.51, maxWidth: 0.34, maxHeight: 0.8, rotation: 0, style: 'light' }] },
  'phone-tilt': { id: 'phone-tilt', perspective: { rotationX: 6, rotationY: -22, distance: 1.6 }, slots: [{ deviceId: 'generic-phone', family: 'phone', x: 0.5, y: 0.52, maxWidth: 0.37, maxHeight: 0.82, rotation: 0, style: 'light' }] },
  'browser-window': { id: 'browser-window', slots: [{ deviceId: 'generic-browser', family: 'browser', x: 0.5, y: 0.5, maxWidth: 0.9, maxHeight: 0.79, rotation: 0, style: 'light' }] },
  'laptop-stage': { id: 'laptop-stage', slots: [{ deviceId: 'generic-laptop', family: 'laptop', x: 0.5, y: 0.54, maxWidth: 0.94, maxHeight: 0.9, rotation: 0, style: 'dark' }] },
  'phone-pair': { id: 'phone-pair', slots: [
    { deviceId: 'generic-phone', family: 'phone', x: 0.35, y: 0.53, maxWidth: 0.29, maxHeight: 0.7, rotation: -6, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.66, y: 0.47, maxWidth: 0.29, maxHeight: 0.7, rotation: 6, style: 'dark', blank: true },
  ] },
  'browser-phone': { id: 'browser-phone', slots: [
    { deviceId: 'generic-browser', family: 'browser', x: 0.46, y: 0.54, maxWidth: 0.82, maxHeight: 0.72, rotation: -1, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.77, y: 0.55, maxWidth: 0.27, maxHeight: 0.69, rotation: 5, style: 'dark', blank: true },
  ] },
  'phone-trio': { id: 'phone-trio', slots: [
    { deviceId: 'generic-phone', family: 'phone', x: 0.28, y: 0.54, maxWidth: 0.25, maxHeight: 0.62, rotation: -9, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.5, y: 0.47, maxWidth: 0.27, maxHeight: 0.68, rotation: 0, style: 'dark' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.72, y: 0.54, maxWidth: 0.25, maxHeight: 0.62, rotation: 9, style: 'outline', blank: true },
  ] },
  'browser-offset': { id: 'browser-offset', slots: [{ deviceId: 'generic-browser', family: 'browser', x: 0.53, y: 0.47, maxWidth: 0.88, maxHeight: 0.78, rotation: 2, style: 'outline' }] },
  'tablet-center': { id: 'tablet-center', slots: [{ deviceId: 'generic-tablet', family: 'tablet', x: 0.5, y: 0.5, maxWidth: 0.58, maxHeight: 0.84, rotation: 0, style: 'light' }] },
  'desktop-stage': { id: 'desktop-stage', slots: [{ deviceId: 'generic-desktop', family: 'desktop', x: 0.5, y: 0.48, maxWidth: 0.92, maxHeight: 0.94, rotation: 0, style: 'dark' }] },
  'tablet-phone': { id: 'tablet-phone', slots: [
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.46, y: 0.5, maxWidth: 0.58, maxHeight: 0.78, rotation: -3, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.8, y: 0.55, maxWidth: 0.24, maxHeight: 0.65, rotation: 5, style: 'dark', blank: true },
  ] },
  'phone-watch': { id: 'phone-watch', slots: [
    { deviceId: 'generic-phone', family: 'phone', x: 0.42, y: 0.52, maxWidth: 0.34, maxHeight: 0.8, rotation: 0, style: 'light' },
    { deviceId: 'generic-watch', family: 'watch', x: 0.7, y: 0.6, maxWidth: 0.16, maxHeight: 0.3, rotation: 0, style: 'dark', blank: true },
  ] },
  'tablet-phone-watch': { id: 'tablet-phone-watch', slots: [
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.32, y: 0.5, maxWidth: 0.42, maxHeight: 0.74, rotation: 0, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.66, y: 0.5, maxWidth: 0.22, maxHeight: 0.6, rotation: 0, style: 'dark', blank: true },
    { deviceId: 'generic-watch', family: 'watch', x: 0.84, y: 0.66, maxWidth: 0.12, maxHeight: 0.22, rotation: 0, style: 'outline', blank: true },
  ] },
  'laptop-tablet-phone': { id: 'laptop-tablet-phone', slots: [
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.4, y: 0.5, maxWidth: 0.72, maxHeight: 0.76, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.72, y: 0.54, maxWidth: 0.36, maxHeight: 0.6, rotation: 0, style: 'dark', blank: true },
    { deviceId: 'generic-phone', family: 'phone', x: 0.85, y: 0.6, maxWidth: 0.19, maxHeight: 0.52, rotation: 0, style: 'dark', blank: true },
  ] },
  'laptop-tablet': { id: 'laptop-tablet', slots: [
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.42, y: 0.5, maxWidth: 0.76, maxHeight: 0.78, rotation: 0, style: 'light' },
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.78, y: 0.56, maxWidth: 0.38, maxHeight: 0.64, rotation: 0, style: 'dark', blank: true },
  ] },
  'laptop-phone': { id: 'laptop-phone', slots: [
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.44, y: 0.52, maxWidth: 0.8, maxHeight: 0.8, rotation: 0, style: 'light' },
    { deviceId: 'generic-phone', family: 'phone', x: 0.8, y: 0.58, maxWidth: 0.23, maxHeight: 0.62, rotation: 0, style: 'dark', blank: true },
  ] },
  'desktop-laptop-tablet-phone': { id: 'desktop-laptop-tablet-phone', slots: [
    { deviceId: 'generic-desktop', family: 'desktop', x: 0.44, y: 0.46, maxWidth: 0.74, maxHeight: 0.78, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.28, y: 0.62, maxWidth: 0.48, maxHeight: 0.52, rotation: 0, style: 'light', blank: true },
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.72, y: 0.6, maxWidth: 0.28, maxHeight: 0.5, rotation: 0, style: 'dark', blank: true },
    { deviceId: 'generic-phone', family: 'phone', x: 0.86, y: 0.64, maxWidth: 0.16, maxHeight: 0.46, rotation: 0, style: 'light', blank: true },
  ] },
  'desktop-laptop-tablet': { id: 'desktop-laptop-tablet', slots: [
    { deviceId: 'generic-desktop', family: 'desktop', x: 0.48, y: 0.46, maxWidth: 0.78, maxHeight: 0.8, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.28, y: 0.62, maxWidth: 0.5, maxHeight: 0.54, rotation: 0, style: 'light', blank: true },
    { deviceId: 'generic-tablet', family: 'tablet', x: 0.78, y: 0.6, maxWidth: 0.32, maxHeight: 0.54, rotation: 0, style: 'light', blank: true },
  ] },
  'desktop-laptop': { id: 'desktop-laptop', slots: [
    { deviceId: 'generic-desktop', family: 'desktop', x: 0.44, y: 0.48, maxWidth: 0.82, maxHeight: 0.82, rotation: 0, style: 'dark' },
    { deviceId: 'generic-laptop', family: 'laptop', x: 0.74, y: 0.62, maxWidth: 0.54, maxHeight: 0.56, rotation: 0, style: 'light', blank: true },
  ] },
}

export const LAYOUT_IDS = LAYOUT_PRESETS.map((preset) => preset.id)

/**
 * Which local device family a source belongs to. Used to keep a layout in the source's family
 * (G089): an angled phone layout must not turn a phone into a tablet or browser.
 */
export function sourceFamily(layer: ImageLayer | DeviceLayer): LayoutSlot['family'] {
  if (layer.type === 'image') return 'browser'
  return DEVICE_REGISTRY[layer.deviceId].category
}

export function slotsFor(presetId: LayoutPresetId, family: LayoutSlot['family'], canvas = { width: 1200, height: 900 }): LayoutSlot[] {
  const scene = LAYOUT_SCENES[presetId]
  const matching = scene.slots.map((slot, index) => {
    if (index > 0 || slot.family === family) return slot
    const replacement = FAMILY_DEVICE[family]
    return { ...slot, deviceId: replacement, family }
  })
  return matching.map((slot) => ({ ...slot, scale: slot.deviceId ? scaleFor(slot.deviceId, slot.maxWidth, slot.maxHeight, canvas) : 1 }))
}

export const FAMILY_DEVICE: Record<LayoutSlot['family'], DeviceLayer['deviceId']> = {
  phone: 'generic-phone',
  tablet: 'generic-tablet',
  laptop: 'generic-laptop',
  desktop: 'generic-desktop',
  watch: 'generic-watch',
  browser: 'generic-browser',
}

export interface LayoutSlotPreview {
  deviceId: DeviceLayer['deviceId'] | null
  x: number
  y: number
  width: number
  height: number
  scale: number
  rotation: number
  style: DeviceLayer['style']
  filled: boolean
}

/** Pixel geometry for DOM thumbnails, normalized from the same slots the scene renderer uses. */
export function layoutSlotsForPreview(presetId: LayoutPresetId, family: LayoutSlot['family'], width: number, height: number, sourceDeviceId?: DeviceLayer['deviceId']): LayoutSlotPreview[] {
  const slots = slotsFor(presetId, family, { width, height })
  if (sourceDeviceId && slots[0]?.family === family) {
    const spec = LAYOUT_SCENES[presetId].slots[0]!
    slots[0] = {
      ...slots[0],
      deviceId: sourceDeviceId,
      scale: scaleFor(sourceDeviceId, spec.maxWidth, spec.maxHeight, { width, height }),
    }
  }
  return slots.map((slot) => {
    const device = slot.deviceId ? DEVICE_REGISTRY[slot.deviceId] : null
    const spec = LAYOUT_SCENES[presetId].slots.find((item) => item.x === slot.x && item.y === slot.y)
    // Blank slots show a dimmed blank screen of the same size (G088: partner slot stays blank).
    const w = device ? device.width * slot.scale : (spec ? width * spec.maxWidth * 0.45 : width * 0.2)
    const h = device ? device.height * slot.scale : (spec ? height * spec.maxHeight : height * 0.3)
    return {
      deviceId: slot.deviceId,
      x: slot.x * width,
      y: slot.y * height,
      width: w,
      height: h,
      scale: slot.scale,
      rotation: slot.rotation,
      style: slot.style,
      filled: !spec?.blank,
    }
  })
}

/** Applies a layout as one transaction; blank partner slots remain editable but empty. */
export function applyLayoutScene(project: Project, sourceLayerId: string, presetId: LayoutPresetId): Project {
  const sourceIndex = project.layers.findIndex((layer) => layer.id === sourceLayerId)
  const source = project.layers[sourceIndex]
  if (!source || source.locked || (source.type !== 'image' && source.type !== 'device')) return project

  // Keeping a plain screenshot in screenshot family on single-slot center/angled layouts avoids
  // unexpectedly turning a screenshot into a phone or browser (G089).
  if (source.type === 'image' && (presetId === 'phone-center' || presetId === 'phone-tilt')) {
    const angled = presetId === 'phone-tilt'
    const updated: ImageLayer = {
      ...source,
      transform: {
        ...source.transform,
        x: project.canvas.width / 2,
        y: project.canvas.height / 2,
        rotation: angled ? -8 : 0,
      },
      ...(angled ? { perspective: { rotationX: 6, rotationY: -22, distance: 1.6 } } : { perspective: undefined }),
    }
    return {
      ...project,
      updatedAt: new Date().toISOString(),
      layers: project.layers.map((layer) => (layer.id === source.id ? updated : layer)),
    }
  }

  const isComboWithFixedPrimary =
    presetId === 'browser-phone' ||
    presetId === 'tablet-phone' ||
    presetId === 'phone-watch' ||
    presetId === 'tablet-phone-watch' ||
    presetId.startsWith('laptop-') ||
    presetId.startsWith('desktop-')
  const primarySpecFamily = LAYOUT_SCENES[presetId].slots[0]?.family ?? 'browser'
  const family =
    source.type === 'device' && !isComboWithFixedPrimary
      ? sourceFamily(source)
      : primarySpecFamily
  const slots = slotsFor(presetId, family, project.canvas)
  const specs = LAYOUT_SCENES[presetId].slots
  // Preserve the exact model and orientation already selected for the source device (G088).
  // Layout geometry is then recalculated against that model's real frame dimensions.
  if (source.type === 'device' && slots[0] && slots[0].family === sourceFamily(source)) {
    const primarySpec = specs[0]!
    slots[0] = {
      ...slots[0],
      deviceId: source.deviceId,
      scale: scaleFor(source.deviceId, primarySpec.maxWidth, primarySpec.maxHeight, project.canvas, source.orientation),
    }
  }
  const assetId = source.type === 'device' ? source.screen.assetId : source.assetId
  const cleanName = source.name.replace(/^[^·]+ · /, '')
  const perspective = LAYOUT_SCENES[presetId].perspective

  const replacements: Layer[] = slots.flatMap((slot, index) => {
    if (!slot.deviceId) return []
    const spec = specs[index]!
    const device = DEVICE_REGISTRY[slot.deviceId]
    const blank = Boolean(spec.blank)
    const base: Omit<DeviceLayer, 'screen'> = {
      id: index === 0 ? source.id : createId('layer'),
      name: `${device.name}${blank ? ' (empty)' : ` · ${cleanName}`}`.slice(0, 80),
      type: 'device',
      deviceId: slot.deviceId,
      orientation: index === 0 && source.type === 'device' ? source.orientation : 'portrait',
      style: slot.style,
      finish: source.type === 'device' ? source.finish : undefined,
      ...(device.category === 'watch' ? { watchBand: source.type === 'device' ? source.watchBand ?? 'sport' : 'sport' as const } : {}),
      visible: true,
      locked: false,
      transform: {
        x: project.canvas.width * slot.x,
        y: project.canvas.height * slot.y,
        scaleX: slot.scale,
        scaleY: slot.scale,
        rotation: slot.rotation,
      },
      shadow: { ...SHADOW },
      ...(perspective ? { perspective } : {}),
    }
    // A blank partner slot creates an editable secondary device without cloning the source screenshot (G085, G088).
    return [{
      ...base,
      screen: {
        assetId: blank ? '' : assetId,
        crop: !blank && source.type === 'device' ? source.screen.crop : { x: 0.5, y: 0.5, zoom: 1 },
      },
    }]
  })

  const layers = project.layers.filter((layer) => layer.id !== sourceLayerId)
  layers.splice(sourceIndex, 0, ...replacements)
  return { ...project, updatedAt: new Date().toISOString(), layers }
}
