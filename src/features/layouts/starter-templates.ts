import {
  DEFAULT_CANVAS_EFFECTS,
  type CanvasBackground,
  type CanvasEffects,
  type DeviceLayer,
  type Project,
} from '../../schemas/project'
import { applyLayoutPreset, type LayoutPresetId } from './layout-presets'

export type StarterTemplatePreview =
  | 'phone'
  | 'phone-pair'
  | 'browser'
  | 'browser-phone'
  | 'phone-trio'
  | 'tablet'
  | 'laptop'
  | 'browser-offset'

export interface StarterTemplate {
  id: string
  name: string
  layoutId: LayoutPresetId
  preview: StarterTemplatePreview
  background: CanvasBackground
  frameStyle: DeviceLayer['style']
  shadow: DeviceLayer['shadow']
  effects: CanvasEffects
}

const softShadow: DeviceLayer['shadow'] = {
  blur: 34,
  offsetX: 0,
  offsetY: 20,
  opacity: 0.2,
  color: '#142437',
}

const deepShadow: DeviceLayer['shadow'] = {
  blur: 38,
  offsetX: 0,
  offsetY: 24,
  opacity: 0.38,
  color: '#030711',
}

export const STARTER_TEMPLATES: readonly StarterTemplate[] = [
  {
    id: 'cloudline',
    name: 'Cloudline',
    layoutId: 'phone-center',
    preview: 'phone',
    background: {
      type: 'radial',
      centerX: 0.5,
      centerY: 0.42,
      radius: 0.92,
      stops: [
        { offset: 0, color: '#fbfdff' },
        { offset: 0.62, color: '#e2ecff' },
        { offset: 1, color: '#cedcff' },
      ],
    },
    frameStyle: 'glass-light',
    shadow: softShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, vignette: 12 },
  },
  {
    id: 'after-hours',
    name: 'After hours',
    layoutId: 'phone-tilt',
    preview: 'phone',
    background: {
      type: 'radial',
      centerX: 0.5,
      centerY: 0.44,
      radius: 1.22,
      stops: [
        { offset: 0, color: '#263957' },
        { offset: 0.68, color: '#142237' },
        { offset: 1, color: '#09111f' },
      ],
    },
    frameStyle: 'glass-dark',
    shadow: deepShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, grain: 8, vignette: 24 },
  },
  {
    id: 'product-window',
    name: 'Product window',
    layoutId: 'browser-window',
    preview: 'browser',
    background: { type: 'solid', color: '#edf2f3' },
    frameStyle: 'light',
    shadow: softShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, texture: 'paper', textureIntensity: 19 },
  },
  {
    id: 'soft-launch',
    name: 'Soft launch',
    layoutId: 'phone-pair',
    preview: 'phone-pair',
    background: {
      type: 'linear',
      angle: 138,
      stops: [
        { offset: 0, color: '#d5e2ff' },
        { offset: 0.52, color: '#e5dfff' },
        { offset: 1, color: '#f5e3eb' },
      ],
    },
    frameStyle: 'liquid-glass',
    shadow: softShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, vignette: 8 },
  },
  {
    id: 'across-screens',
    name: 'Across screens',
    layoutId: 'browser-phone',
    preview: 'browser-phone',
    background: {
      type: 'linear',
      angle: 152,
      stops: [
        { offset: 0, color: '#e7f3ef' },
        { offset: 0.55, color: '#dce9ec' },
        { offset: 1, color: '#cad8e7' },
      ],
    },
    frameStyle: 'inset-light',
    shadow: softShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, texture: 'linen', textureIntensity: 15 },
  },
  {
    id: 'the-sequence',
    name: 'The sequence',
    layoutId: 'phone-trio',
    preview: 'phone-trio',
    background: {
      type: 'linear',
      angle: 112,
      stops: [
        { offset: 0, color: '#f8eee6' },
        { offset: 0.54, color: '#efe0d7' },
        { offset: 1, color: '#e1d5d0' },
      ],
    },
    frameStyle: 'dark',
    shadow: { ...softShadow, blur: 28, offsetY: 16, opacity: 0.16 },
    effects: { ...DEFAULT_CANVAS_EFFECTS, texture: 'paper', textureIntensity: 28 },
  },
  {
    id: 'tablet-study',
    name: 'Tablet study',
    layoutId: 'tablet-center',
    preview: 'tablet',
    background: {
      type: 'radial',
      centerX: 0.48,
      centerY: 0.44,
      radius: 1.1,
      stops: [
        { offset: 0, color: '#f9f6eb' },
        { offset: 0.72, color: '#e9e7da' },
        { offset: 1, color: '#d8ddd3' },
      ],
    },
    frameStyle: 'inset-dark',
    shadow: softShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, texture: 'linen', textureIntensity: 21, vignette: 10 },
  },
  {
    id: 'wide-stage',
    name: 'Wide stage',
    layoutId: 'laptop-stage',
    preview: 'laptop',
    background: {
      type: 'linear',
      angle: 155,
      stops: [
        { offset: 0, color: '#214a50' },
        { offset: 0.55, color: '#173b43' },
        { offset: 1, color: '#10252f' },
      ],
    },
    frameStyle: 'dark',
    shadow: deepShadow,
    effects: { ...DEFAULT_CANVAS_EFFECTS, grain: 5, vignette: 18 },
  },
]

export interface StarterTemplateApplication {
  project: Project
  selectedLayerId: string
}

function cloneBackground(background: CanvasBackground): CanvasBackground {
  if (background.type === 'linear' || background.type === 'radial') {
    return { ...background, stops: background.stops.map((stop) => ({ ...stop })) }
  }
  return { ...background }
}

export function applyStarterTemplate(
  project: Project,
  sourceLayerId: string | null,
  templateId: string,
): StarterTemplateApplication | null {
  if (!sourceLayerId) return null
  const template = STARTER_TEMPLATES.find((item) => item.id === templateId)
  if (!template) return null
  const sourceIndex = project.layers.findIndex((layer) => layer.id === sourceLayerId)
  const sourceLayer = project.layers[sourceIndex]
  if (!sourceLayer || sourceLayer.locked || (sourceLayer.type !== 'image' && sourceLayer.type !== 'device')) return null

  const composed = applyLayoutPreset(project, sourceLayerId, template.layoutId)
  if (composed === project || composed.layers.length > 100) return null

  const insertedCount = composed.layers.length - project.layers.length + 1
  const createdLayers = composed.layers.slice(sourceIndex, sourceIndex + insertedCount)
  const primaryLayer = createdLayers[0]
  if (!primaryLayer || createdLayers.some((layer) => layer.type !== 'device')) return null
  const createdIds = new Set(createdLayers.map((layer) => layer.id))
  const layers = composed.layers.map((layer) => createdIds.has(layer.id) && layer.type === 'device'
    ? { ...layer, style: template.frameStyle, shadow: { ...template.shadow } }
    : layer)

  const timeline = composed.timeline
    ? {
      ...composed.timeline,
      tracks: composed.timeline.tracks.map((track) => track.layerId === sourceLayerId
        ? { ...track, layerId: primaryLayer.id }
        : track),
    }
    : undefined

  return {
    project: {
      ...composed,
      canvas: { ...composed.canvas, background: cloneBackground(template.background) },
      effects: { ...template.effects },
      ...(timeline ? { timeline } : {}),
      updatedAt: new Date().toISOString(),
      layers,
    },
    selectedLayerId: primaryLayer.id,
  }
}
