import { z } from 'zod'

export const MAX_CANVAS_DIMENSION = 4000
export const MAX_CANVAS_PIXELS = 16_000_000



export const TEXT_UNITS = ['block', 'line', 'word', 'letter'] as const
export type TextUnit = typeof TEXT_UNITS[number]

export const ANIMATION_PHASES = ['enter', 'emphasis', 'exit'] as const
export type AnimationPhase = typeof ANIMATION_PHASES[number]

export const ANIMATION_RESPONSES = ['linear', 'smooth', 'spring', 'glide', 'bounce'] as const
export type AnimationResponse = typeof ANIMATION_RESPONSES[number]

export const ENTER_EFFECTS = ['fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'rise', 'drop', 'zoom-in', 'zoom-out', 'blur-in', 'flip-in', 'rotate-in', 'scale-up', 'scale-down', 'spin-in', 'swing'] as const
export type EnterEffect = typeof ENTER_EFFECTS[number]

export const EXIT_EFFECTS = ['fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'zoom-out', 'blur-out', 'rotate-out', 'scale-out'] as const
export type ExitEffect = typeof EXIT_EFFECTS[number]

export const EMPHASIS_EFFECTS = ['pulse', 'flash', 'shake', 'float', 'tilt', 'grow', 'shrink', 'sway', 'breathe'] as const
export type EmphasisEffect = typeof EMPHASIS_EFFECTS[number]

const TransformSchema = z.object({
  x: z.number().finite().min(-100_000).max(100_000),
  y: z.number().finite().min(-100_000).max(100_000),
  scaleX: z.number().finite().min(0.02).max(8),
  scaleY: z.number().finite().min(0.02).max(8),
  rotation: z.number().finite().min(-360).max(360),
})

const ColorSchema = z.string().regex(/^#(?:[\da-f]{3}|[\da-f]{6})$/i, 'Colors must be valid 3- or 6-digit hex values.')

const ShadowSchema = z.object({
  blur: z.number().finite().min(0).max(160),
  offsetX: z.number().finite().min(-200).max(200),
  offsetY: z.number().finite().min(-200).max(200),
  opacity: z.number().finite().min(0).max(1),
  color: ColorSchema,
})

const LayerBaseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  visible: z.boolean(),
  locked: z.boolean(),
  transform: TransformSchema,
})

const ShadowStyleSchema = ShadowSchema

export const ImageAdjustmentsSchema = z.object({
  blur: z.number().finite().min(0).max(48),
  brightness: z.number().finite().min(-1).max(1),
  contrast: z.number().finite().min(-100).max(100),
  saturation: z.number().finite().min(-1).max(1),
})

export const DEFAULT_IMAGE_ADJUSTMENTS: ImageAdjustments = {
  blur: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
}

export const IMAGE_FRAME_STYLES = ['none', 'light', 'glass-light', 'glass-dark', 'inset-light', 'inset-dark', 'outline', 'border', 'metal', 'bezel'] as const
export type ImageFrameStyle = typeof IMAGE_FRAME_STYLES[number]

/** Exportable perspective for flat media, measured like the device camera so both share one control model. */
export const MediaPerspectiveSchema = z.object({
  rotationX: z.number().finite().min(-55).max(55),
  rotationY: z.number().finite().min(-55).max(55),
  distance: z.number().finite().min(0.6).max(3),
})

export const ImageLayerSchema = LayerBaseSchema.extend({
  type: z.literal('image'),
  assetId: z.string().min(1),
  radius: z.number().finite().min(0).max(200),
  shadow: ShadowStyleSchema,
  adjustments: ImageAdjustmentsSchema.optional(),
  frameStyle: z.enum(IMAGE_FRAME_STYLES).optional(),
  perspective: MediaPerspectiveSchema.optional(),
})

export const VideoLayerSchema = LayerBaseSchema.extend({
  type: z.literal('video'),
  assetId: z.string().min(1),
  width: z.number().finite().min(1).max(8_192),
  height: z.number().finite().min(1).max(8_192),
  duration: z.number().finite().min(0.01).max(600),
  shadow: ShadowStyleSchema,
  playbackRate: z.number().finite().min(0.25).max(4).optional(),
})

export const DEVICE_IDS = [
  'generic-phone', 'slim-phone', 'notched-phone', 'classic-phone', 'compact-phone', 'rugged-phone', 'android-phone',
  'generic-tablet', 'thin-tablet', 'classic-tablet', 'wide-tablet', 'ipad-pro',
  'generic-browser', 'compact-browser', 'developer-browser',
  'generic-laptop', 'thin-laptop', 'workstation-laptop',
  'generic-desktop', 'studio-display', 'classic-monitor',
  'generic-watch', 'rugged-watch',
] as const

export const DEVICE_FRAME_STYLES = ['light', 'dark', 'glass-light', 'glass-dark', 'liquid-glass', 'inset-light', 'inset-dark', 'outline', 'border'] as const

export const Device3DSettingsSchema = z.object({
  rotationX: z.number().finite().min(-55).max(55),
  rotationY: z.number().finite().min(-55).max(55),
  perspective: z.number().finite().min(0.72).max(1.7),
  lighting: z.number().finite().min(0.25).max(2.5),
})

export const AnimationKeyframeSchema = z.object({
  id: z.string().min(1),
  time: z.number().finite().min(0).max(60),
  transform: TransformSchema,
  opacity: z.number().finite().min(0).max(1),
  camera: Device3DSettingsSchema.partial().optional(),
  easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']),
})

export const CanvasWatermarkSchema = z.object({
  text: z.string().min(1).max(80),
  style: z.enum(['default', 'shadow', 'glass', 'badge']),
  tone: z.enum(['light', 'dark']),
  corner: z.enum(['bottom-left', 'bottom-right', 'top-left', 'top-right']),
  size: z.number().finite().min(10).max(72),
  inset: z.number().finite().min(0).max(200),
})

/**
 * The reference expresses motion as named presets on a phase track ("Rise" in Enter, "Pulse" in
 * Emphasis). Presets expand into keyframes (see motion-presets.ts) so both authoring models render
 * through one sampler.
 */
export const AnimationTrackSchema = z.object({
  id: z.string().min(1),
  layerId: z.string().min(1),
  preset: z.string().min(1).max(40).optional(),
  keyframes: z.array(AnimationKeyframeSchema).min(1).max(120),
}).superRefine((track, context) => {
  for (let index = 1; index < track.keyframes.length; index += 1) {
    if (track.keyframes[index]!.time <= track.keyframes[index - 1]!.time) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Keyframes must be ordered by time without duplicate timestamps.',
        path: ['keyframes', index, 'time'],
      })
    }
  }
})

/**
 * A timed segment on the scene clock. Clips are the primary authoring model; keyframes remain
 * for pose interpolation inside a clip and for documents created before clips existed.
 */
export const AnimationClipSchema = z.object({
  id: z.string().min(1),
  layerId: z.string().min(1),
  start: z.number().finite().min(0).max(60),
  duration: z.number().finite().min(0.05).max(60),
  phase: z.enum(ANIMATION_PHASES),
  effect: z.string().min(1).max(40),
  response: z.enum(ANIMATION_RESPONSES),
  amount: z.number().finite().min(0).max(3),
  textUnit: z.enum(TEXT_UNITS),
  stagger: z.number().finite().min(0).max(1),
  /** When true, an exit clip starts at the scene end minus its duration. */
  linkedToEnd: z.boolean(),
  /** Response speed multiplier; 1 is the reference's default pace. */
  speed: z.number().finite().min(0.25).max(4).optional(),
})

export const TimelineSchema = z.object({
  version: z.literal(1),
  duration: z.number().finite().min(0.25).max(60),
  frameRate: z.union([z.literal(24), z.literal(30), z.literal(60)]),
  tracks: z.array(AnimationTrackSchema).max(100),
  clips: z.array(AnimationClipSchema).max(400).optional(),
  /** Timeline types a video lane needs; the reference toggles these per project (G142). */
  lanes: z
    .object({
      video: z.boolean(),
      audio: z.boolean(),
    })
    .optional(),
}).superRefine((timeline, context) => {
  const seenLayers = new Set<string>()
  for (const [trackIndex, track] of timeline.tracks.entries()) {
    if (seenLayers.has(track.layerId)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'A layer can have only one animation track.', path: ['tracks', trackIndex, 'layerId'] })
    }
    seenLayers.add(track.layerId)
    track.keyframes.forEach((keyframe, keyframeIndex) => {
      if (keyframe.time > timeline.duration) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: 'Keyframes must be within the timeline duration.', path: ['tracks', trackIndex, 'keyframes', keyframeIndex, 'time'] })
      }
    })
  }
})

export const DEFAULT_DEVICE_3D_SETTINGS: Device3DSettings = {
  rotationX: 8,
  rotationY: -14,
  perspective: 1.12,
  lighting: 1,
}

export const BROWSER_CHROME_VARIANTS = ['auto', 'safari', 'chrome', 'arc', 'minimal'] as const
export type BrowserChromeVariant = typeof BROWSER_CHROME_VARIANTS[number]

export const DEVICE_FINISHES = ['default', 'black', 'silver', 'burgundy', 'glacier', 'gold'] as const
export type DeviceFinish = typeof DEVICE_FINISHES[number]

export const BrowserChromeSchema = z.object({
  variant: z.enum(BROWSER_CHROME_VARIANTS),
  theme: z.enum(['light', 'dark']),
  address: z.string().max(200),
  uiScale: z.number().finite().min(0.75).max(1.5),
})
export type BrowserChrome = z.infer<typeof BrowserChromeSchema>

export const DeviceLayerSchema = LayerBaseSchema.extend({
  type: z.literal('device'),
  deviceId: z.enum(DEVICE_IDS),
  orientation: z.enum(['portrait', 'landscape']),
  style: z.enum(DEVICE_FRAME_STYLES),
  /** Hardware finish, independent of the frame treatment. */
  finish: z.enum(DEVICE_FINISHES).optional(),
  /** Display rendition: keeps the screen fit and drops the chassis. */
  displayOnly: z.boolean().optional(),
  chrome: BrowserChromeSchema.optional(),
  cameraDistance: z.number().finite().min(0.6).max(3).optional(),
  /** Stored angle for 2D devices, so a tilt survives export without the WebGL renderer. */
  perspective: MediaPerspectiveSchema.optional(),
  renderMode: z.enum(['2d', '3d']).optional(),
  render3d: Device3DSettingsSchema.optional(),
  screen: z.object({
    // Empty until media is chosen: layouts place blank slots that the user fills later (G072, G088).
    assetId: z.string().min(0),
    crop: z.object({
      x: z.number().finite().min(0).max(1),
      y: z.number().finite().min(0).max(1),
      zoom: z.number().finite().min(1).max(8),
    }),
  }),
  shadow: ShadowStyleSchema,
})

export const TEXT_FONT_FAMILIES = ['Inter Variable', 'Geist Variable', 'DM Sans Variable', 'Archivo Variable', 'Instrument Serif', 'Fraunces Variable', 'Anton', 'Syne Variable', 'JetBrains Mono Variable', 'Caveat Variable'] as const

export const TEXT_POSITION_PRESETS = ['center', 'left', 'top', 'right', 'bottom'] as const
export type TextPositionPreset = typeof TEXT_POSITION_PRESETS[number]


export const TextLayerSchema = LayerBaseSchema.extend({
  type: z.literal('text'),
  text: z.string().max(500),
  width: z.number().finite().min(40).max(MAX_CANVAS_DIMENSION),
  height: z.number().finite().min(20).max(MAX_CANVAS_DIMENSION),
  fontFamily: z.enum(TEXT_FONT_FAMILIES),
  fontSize: z.number().finite().min(8).max(320),
  fontWeight: z.union([z.enum(['normal', 'bold']), z.number().int().min(100).max(900)]),
  lineHeight: z.number().finite().min(0.8).max(2.5),
  align: z.enum(['left', 'center', 'right']),
  color: ColorSchema,
  fontStyle: z.enum(['normal', 'italic']).optional(),
  letterSpacing: z.number().finite().min(-20).max(80).optional(),
  caps: z.boolean().optional(),
  positionPreset: z.enum(TEXT_POSITION_PRESETS).optional(),
  autoWidth: z.boolean().optional(),
})

export const ShapeLayerSchema = LayerBaseSchema.extend({
  type: z.literal('shape'),
  kind: z.enum(['rect', 'ellipse', 'line', 'arrow']),
  width: z.number().finite().min(1).max(MAX_CANVAS_DIMENSION),
  height: z.number().finite().min(1).max(MAX_CANVAS_DIMENSION),
  fill: z.union([ColorSchema, z.literal('transparent')]),
  stroke: ColorSchema,
  strokeWidth: z.number().finite().min(0).max(80),
  opacity: z.number().finite().min(0).max(1),
  cornerRadius: z.number().finite().min(0).max(200),
})

export const LayerSchema = z.discriminatedUnion('type', [ImageLayerSchema, VideoLayerSchema, DeviceLayerSchema, TextLayerSchema, ShapeLayerSchema])

const GradientStopsSchema = z.array(z.object({
  offset: z.number().finite().min(0).max(1),
  color: ColorSchema,
})).min(2).max(24).superRefine((stops, context) => {
  for (let index = 1; index < stops.length; index += 1) {
    if (stops[index]!.offset < stops[index - 1]!.offset) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Gradient stops must be ordered from start to end.',
        path: [index, 'offset'],
      })
    }
  }
})

const BackgroundSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('transparent') }),
  z.object({ type: z.literal('solid'), color: ColorSchema }),
  z.object({
    type: z.literal('linear'),
    angle: z.number().finite().min(0).max(360),
    stops: GradientStopsSchema,
  }),
  z.object({
    type: z.literal('radial'),
    centerX: z.number().finite().min(0).max(1),
    centerY: z.number().finite().min(0).max(1),
    radius: z.number().finite().min(0.01).max(2.5),
    stops: GradientStopsSchema,
  }),
  z.object({ type: z.literal('image'), assetId: z.string().min(1) }),
])

export const CANVAS_TEXTURE_PRESETS = ['none', 'paper', 'linen'] as const

export const NOISE_PRESETS = ['none', 'grain', 'fine', 'color'] as const
export const VFX_PRESETS = ['none', 'tv', 'vhs', 'vhs-glitch', 'noise', 'light-leak', 'tech-glitch', 'particles', 'glitter'] as const
export const PORTRAIT_PRESETS = ['none', 'portrait', 'prism', 'cinema', 'spotlight', 'stage'] as const
export const PORTRAIT_SHAPES = ['circle', 'oval', 'square', 'arch'] as const
export const SCENE_PRESETS = ['none', 'shadow', 'shapes'] as const

export const CanvasEffectsSchema = z.object({
  grain: z.number().finite().min(0).max(100),
  vignette: z.number().finite().min(0).max(100),
  texture: z.enum(CANVAS_TEXTURE_PRESETS).optional(),
  textureIntensity: z.number().finite().min(0).max(100).optional(),
  noise: z.enum(NOISE_PRESETS).optional(),
  noiseIntensity: z.number().finite().min(0).max(100).optional(),
  vfx: z.enum(VFX_PRESETS).optional(),
  vfxIntensity: z.number().finite().min(0).max(100).optional(),
  portrait: z.object({
    preset: z.enum(PORTRAIT_PRESETS),
    shape: z.enum(PORTRAIT_SHAPES),
    centerX: z.number().finite().min(0).max(1),
    centerY: z.number().finite().min(0).max(1),
    size: z.number().finite().min(10).max(150),
    rotation: z.number().finite().min(-180).max(180),
    strength: z.number().finite().min(0).max(100),
  }).optional(),
  scene: z.enum(SCENE_PRESETS).optional(),
})

export const DEFAULT_CANVAS_EFFECTS: CanvasEffects = {
  grain: 0,
  vignette: 0,
  texture: 'none',
  textureIntensity: 28,
}

export const ProjectAudioSchema = z.object({
  assetId: z.string().min(1),
  name: z.string().min(1).max(120),
  duration: z.number().finite().min(0).max(3600),
  offset: z.number().finite().min(0).max(3600),
  volume: z.number().finite().min(0).max(1),
})

export type ProjectAudio = z.infer<typeof ProjectAudioSchema>

export const ProjectSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  deckId: z.string().min(1).max(80).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  canvas: z.object({
    width: z.number().int().min(1).max(MAX_CANVAS_DIMENSION),
    height: z.number().int().min(1).max(MAX_CANVAS_DIMENSION),
    background: BackgroundSchema,
  }).superRefine((canvas, context) => {
    if (canvas.width * canvas.height > MAX_CANVAS_PIXELS) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Canvas area must be no more than ${MAX_CANVAS_PIXELS.toLocaleString()} pixels.`,
        path: ['width'],
      })
    }
  }),
  effects: CanvasEffectsSchema.optional(),
  watermark: CanvasWatermarkSchema.optional(),
  timeline: TimelineSchema.optional(),
  audio: ProjectAudioSchema.optional(),
  layers: z.array(LayerSchema).max(100),
}).superRefine((project, context) => {
  const layerIds = new Set(project.layers.map((layer) => layer.id))
  project.timeline?.tracks.forEach((track, trackIndex) => {
    if (!layerIds.has(track.layerId)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Animation tracks must reference an existing layer.', path: ['timeline', 'tracks', trackIndex, 'layerId'] })
    }
  })
  project.timeline?.clips?.forEach((clip, clipIndex) => {
    if (!layerIds.has(clip.layerId)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Animation clips must reference an existing layer.', path: ['timeline', 'clips', clipIndex, 'layerId'] })
    }
    if (clip.start + clip.duration > (project.timeline?.duration ?? 0) + 1e-6) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Animation clips must be within the timeline duration.', path: ['timeline', 'clips', clipIndex, 'duration'] })
    }
  })
})

export type CanvasEffects = z.infer<typeof CanvasEffectsSchema>
export type CanvasWatermark = z.infer<typeof CanvasWatermarkSchema>
export type AnimationClip = z.infer<typeof AnimationClipSchema>
export type ImageAdjustments = z.infer<typeof ImageAdjustmentsSchema>
export type CanvasTexturePreset = NonNullable<z.infer<typeof CanvasEffectsSchema>['texture']>
export type Project = z.infer<typeof ProjectSchema>
export type ImageLayer = z.infer<typeof ImageLayerSchema>
export type VideoLayer = z.infer<typeof VideoLayerSchema>
export type DeviceFrameStyle = typeof DEVICE_FRAME_STYLES[number]
export type Device3DSettings = z.infer<typeof Device3DSettingsSchema>
export type DeviceLayer = z.infer<typeof DeviceLayerSchema>
export type AnimationKeyframe = z.infer<typeof AnimationKeyframeSchema>
export type AnimationTrack = z.infer<typeof AnimationTrackSchema>
export type Timeline = z.infer<typeof TimelineSchema>
export type TextLayer = z.infer<typeof TextLayerSchema>
export type ShapeLayer = z.infer<typeof ShapeLayerSchema>
export type Layer = z.infer<typeof LayerSchema>
export type CanvasBackground = z.infer<typeof BackgroundSchema>

export function createId(prefix: string): string {
  const randomId = globalThis.crypto?.randomUUID?.()
  return `${prefix}_${randomId ?? Math.random().toString(36).slice(2, 12)}`
}

export function createEmptyProject(deckId?: string): Project {
  const now = new Date().toISOString()

  return {
    schemaVersion: 1,
    id: createId('project'),
    name: 'Untitled project',
    ...(deckId ? { deckId } : {}),
    createdAt: now,
    updatedAt: now,
    canvas: {
      width: 1200,
      height: 900,
      background: {
        type: 'linear',
        angle: 135,
        stops: [
          { offset: 0, color: '#ff6432' },
          { offset: 0.12, color: '#ff6432' },
          { offset: 0.3, color: '#ff324c' },
          { offset: 0.45, color: '#ff0662' },
          { offset: 0.6, color: '#d70d92' },
          { offset: 0.75, color: '#a220ce' },
          { offset: 0.86, color: '#7a2efd' },
          { offset: 1, color: '#7a2efd' },
        ],
      },
    },
    effects: { ...DEFAULT_CANVAS_EFFECTS },
    timeline: { version: 1, duration: 10, frameRate: 30, tracks: [] },
    layers: [],
  }
}
