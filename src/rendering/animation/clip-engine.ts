import type {
  AnimationClip,
  AnimationPhase,
  AnimationResponse,
  Project,
  TextLayer,
  TextUnit,
} from '../../schemas/project'

/**
 * Clips are the human-facing animation model: "this layer enters with Fade Up at 0.4s, for 0.6s".
 * Keyframes stay the replay model; `sampleProjectClips` produces the same pose shape so preview and
 * export share one path (G137–G145).
 */
export interface ClipLayerSample {
  opacity: number
  /** Multiplier applied to the layer's own x/y, so clips never rewrite stored transforms. */
  offsetX: number
  offsetY: number
  scale: number
  /** Degrees added to the layer rotation. */
  rotation: number
  /** 0–1 progress used by effects that care about phase (emphasis pulses). */
  progress: number
  blur: number
}

export const CLIP_PHASES: readonly AnimationPhase[] = ['enter', 'emphasis', 'exit']

/** Per-unit staggering for text, by words, letters, lines and whole blocks. */
export const TEXT_UNIT_LABELS: Record<TextUnit, string> = {
  block: 'Block',
  line: 'Line',
  word: 'Word',
  letter: 'Letter',
}

export function clipEase(response: AnimationResponse, progress: number): number {
  const t = Math.max(0, Math.min(1, progress))
  if (response === 'spring') {
    // Damped spring, settled at t=1 with a single visible overshoot.
    return t === 0 || t === 1 ? t : 1 - Math.cos(t * Math.PI * 2.2) * Math.exp(-t * 6.4)
  }
  if (response === 'glide') {
    return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
  }
  if (response === 'bounce') {
    const n1 = 7.5625
    const d1 = 2.75
    if (t < 1 / d1) return n1 * t * t
    if (t < 2 / d1) return n1 * (t - 1.5 / d1) ** 2 + 0.75
    if (t < 2.5 / d1) return n1 * (t - 2.25 / d1) ** 2 + 0.9375
    return n1 * (t - 2.625 / d1) ** 2 + 0.984375
  }
  // Smooth: a short cubic ease on both ends reads as "no bounce", matching the reference default.
  return t * t * (3 - 2 * t)
}

export const IDENTITY_CLIP_SAMPLE: ClipLayerSample = {
  opacity: 1,
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  rotation: 0,
  progress: 0,
  blur: 0,
}

function effectiveClipDuration(clip: Pick<AnimationClip, 'duration' | 'speed'>): number {
  const speed = Math.max(0.25, clip.speed ?? 1)
  return Math.max(0.05, clip.duration / speed)
}

function expandClipsForLayer(clips: AnimationClip[], timelineEnd: number): AnimationClip[] {
  const list = clips.map((clip) =>
    clip.linkedToEnd
      ? { ...clip, start: Math.max(0, timelineEnd - effectiveClipDuration(clip)) }
      : clip,
  )
  if (!list.some((item) => item.phase === 'exit')) {
    const mirrored = list.find((item) => item.phase === 'enter' && item.mirror)
    if (mirrored) {
      list.push({
        ...mirrored,
        id: `${mirrored.id}:mirror`,
        phase: 'exit',
        linkedToEnd: true,
        start: Math.max(0, timelineEnd - effectiveClipDuration(mirrored)),
      })
    }
  }
  return list
}

function phaseWindow(clip: AnimationClip, time: number): { progress: number; active: boolean } {
  const effectiveDuration = effectiveClipDuration(clip)
  const end = clip.start + effectiveDuration
  if (time < clip.start || time > end) return { progress: 0, active: false }
  const raw = effectiveDuration <= 0 ? 1 : (time - clip.start) / effectiveDuration
  return { progress: Math.max(0, Math.min(1, raw)), active: true }
}

/**
 * Effects are authored as deltas from the layer's resting state. Every effect returns the offset it
 * asks for at the given eased progress; the phase decides whether the layer is visible outside the
 * clip window (enters and exits only affect their window, emphasis leaves the layer at rest).
 */
export function sampleClipEffect(clip: AnimationClip, progress: number): ClipLayerSample {
  const eased = clipEase(clip.response, progress)
  const remaining = 1 - eased
  const distance = 48 * clip.amount
  const degrees = 24 * clip.amount
  const sample: ClipLayerSample = { ...IDENTITY_CLIP_SAMPLE, progress }
  // Exit effects read the same offsets in reverse: what enters from below leaves upwards.
  const leaving = clip.phase === 'exit'

  switch (clip.effect) {
    case 'fade':
      // Exits fade out; enters fade in.
      return leaving ? { ...sample, opacity: remaining } : { ...sample, opacity: eased }
    case 'slide-up':
      return { ...sample, opacity: leaving ? 1 : eased, offsetY: distance * (leaving ? -eased : remaining) }
    case 'slide-down':
      return { ...sample, opacity: leaving ? 1 : eased, offsetY: -distance * (leaving ? -eased : remaining) }
    case 'slide-left':
      return { ...sample, opacity: leaving ? 1 : eased, offsetX: -distance * (leaving ? eased : remaining) }
    case 'slide-right':
      return { ...sample, opacity: leaving ? 1 : eased, offsetX: distance * (leaving ? eased : remaining) }
    case 'rise':
      return { ...sample, opacity: leaving ? 1 : eased, offsetY: distance * 1.4 * (leaving ? -eased : remaining), blur: 8 * clip.amount * (leaving ? eased : remaining) }
    case 'drop':
      return { ...sample, opacity: leaving ? 1 : eased, offsetY: -distance * 1.4 * (leaving ? -eased : remaining), blur: 8 * clip.amount * (leaving ? eased : remaining) }
    case 'zoom-in':
      return leaving
        ? { ...sample, opacity: remaining, scale: 0.6 + 0.4 * remaining }
        : { ...sample, opacity: eased, scale: 0.6 + 0.4 * eased }
    case 'zoom-out':
      return leaving
        ? { ...sample, opacity: remaining, scale: 1 + 0.4 * eased }
        : { ...sample, opacity: eased, scale: 1.4 - 0.4 * eased }
    case 'blur-in':
      return { ...sample, opacity: leaving ? remaining : eased, blur: 18 * clip.amount * (leaving ? eased : remaining) }
    case 'typewriter':
      return { ...sample, opacity: leaving ? (progress < 0.95 ? 1 : 0) : (progress > 0.05 ? 1 : 0) }
    case 'cascade':
      return {
        ...sample,
        opacity: leaving ? remaining : eased,
        offsetY: 28 * clip.amount * (leaving ? -eased : remaining),
        scale: 0.9 + 0.1 * (leaving ? remaining : eased),
      }
    case 'scatter':
      return {
        ...sample,
        opacity: leaving ? remaining : eased,
        offsetX: 24 * clip.amount * (leaving ? eased : remaining) * (clip.start % 2 === 0 ? 1 : -1),
        offsetY: -30 * clip.amount * (leaving ? eased : remaining),
        rotation: 14 * clip.amount * (leaving ? eased : remaining),
      }
    case 'reveal':
      return {
        ...sample,
        opacity: leaving ? remaining : eased,
        offsetY: 22 * clip.amount * (leaving ? -eased : remaining),
        blur: 6 * clip.amount * (leaving ? eased : remaining),
      }
    case 'flip-in':
      return { ...sample, opacity: leaving ? remaining : eased, rotation: 90 * (leaving ? eased : remaining) }
    case 'rotate-in':
      return { ...sample, opacity: leaving ? remaining : eased, rotation: -degrees * (leaving ? eased : remaining), scale: 0.94 + 0.06 * (leaving ? remaining : eased) }
    case 'spin-in':
      return { ...sample, opacity: leaving ? remaining : eased, rotation: -180 * (leaving ? eased : remaining), scale: 0.8 + 0.2 * (leaving ? remaining : eased) }
    case 'scale-up':
      return { ...sample, opacity: leaving ? remaining : eased, scale: 0.82 + 0.18 * (leaving ? remaining : eased) }
    case 'scale-down':
      return { ...sample, opacity: leaving ? remaining : eased, scale: 1.18 - 0.18 * (leaving ? remaining : eased) }
    case 'blur-out':
      return { ...sample, opacity: remaining, blur: 18 * clip.amount * eased }
    case 'rotate-out':
      return { ...sample, opacity: remaining, rotation: degrees * eased }
    case 'scale-out':
      return { ...sample, opacity: remaining, scale: 1 + 0.18 * eased }
    case 'pulse':
      return { ...sample, scale: 1 + 0.06 * clip.amount * Math.sin(Math.PI * progress) }
    case 'flash':
      // Two strong beats, then settle — emphasis reads even at a glance.
      return { ...sample, opacity: 0.35 + 0.65 * Math.abs(Math.cos(progress * Math.PI * 2)) }
    case 'shake':
      return {
        ...sample,
        offsetX: 14 * clip.amount * Math.sin(progress * Math.PI * 6) * (1 - progress),
        offsetY: 8 * clip.amount * Math.cos(progress * Math.PI * 4) * (1 - progress),
      }
    case 'float':
      return { ...sample, offsetY: 12 * clip.amount * Math.sin(progress * Math.PI * 2) }
    case 'tilt':
      return { ...sample, rotation: 6 * clip.amount * Math.sin(Math.PI * progress) }
    case 'grow':
      return { ...sample, scale: 1 + 0.12 * clip.amount * Math.sin(Math.PI * progress) }
    case 'shrink':
      return { ...sample, scale: 1 - 0.14 * clip.amount * Math.sin(Math.PI * progress) }
    case 'sway':
      return { ...sample, rotation: 12 * clip.amount * Math.sin(progress * Math.PI * 2) }
    case 'breathe':
      return { ...sample, scale: 1 + 0.03 * clip.amount * Math.sin(progress * Math.PI * 2) }
    default:
      return sample
  }
}

function sampleLayerClip(
  clip: AnimationClip,
  time: number,
  resting: { opacity: number },
): ClipLayerSample | null {
  const window = phaseWindow(clip, time)
  if (clip.phase === 'emphasis') {
    // Emphasis only moves the layer while it runs; elsewhere the layer keeps its resting pose.
    if (!window.active) return null
    return sampleClipEffect(clip, window.progress)
  }
  const progress = window.active ? window.progress : time < clip.start ? 0 : 1
  const sample = sampleClipEffect(clip, progress)
  const restingOpacity = resting.opacity
  if (clip.phase === 'enter') {
    // Before the window the layer is invisible; after it the layer rests at its base opacity.
    // After the window the layer rests at its stored opacity; a dissolve keeps it fully shown.
    return window.active
      ? { ...sample, opacity: sample.opacity * restingOpacity }
      : { ...IDENTITY_CLIP_SAMPLE, opacity: time < clip.start ? 0 : sample.opacity * restingOpacity }
  }
  // Exit: visible at rest, then fading out and staying out.
  return window.active
    ? { ...sample, opacity: sample.opacity * restingOpacity }
    : { ...IDENTITY_CLIP_SAMPLE, opacity: time < clip.start ? restingOpacity : 0 }
}

export interface ClipTimelineSample {
  layers: Map<string, ClipLayerSample>
  /** Layers whose stored opacity/transform should be hidden because a clip is fully faded out. */
  hiddenLayers: Set<string>
}

/**
 * Samples every clip once, merging same-layer clips by multiplication so an enter and an emphasis
 * can run together. `linkedToEnd` is resolved here rather than stored, so moving the timeline end
 * moves the reveal with it.
 */
export function sampleProjectClips(project: Project, time: number): ClipTimelineSample {
  const layers = new Map<string, ClipLayerSample>()
  const hiddenLayers = new Set<string>()
  const clips = project.timeline?.clips ?? []
  if (clips.length === 0) return { layers, hiddenLayers }

  const timelineEnd = project.timeline?.duration ?? 0
  const byLayer = new Map<string, AnimationClip[]>()
  for (const clip of clips) {
    const list = byLayer.get(clip.layerId) ?? []
    list.push(clip)
    byLayer.set(clip.layerId, list)
  }

  for (const [layerId, rawClips] of byLayer) {
    const layerClips = expandClipsForLayer(rawClips, timelineEnd)
    const restingOpacity = 1
    const merged: ClipLayerSample = { ...IDENTITY_CLIP_SAMPLE, opacity: restingOpacity }
    let anyActive = false
    let enterBeforeStart = false
    let enterSettled = false
    let exited = false

    for (const clip of layerClips) {
      const sample = sampleLayerClip(clip, time, { opacity: restingOpacity })
      if (!sample) continue
      const duration = effectiveClipDuration(clip)
      if (clip.phase === 'enter') {
        if (time < clip.start) enterBeforeStart = true
        else enterSettled = true
      }
      if (clip.phase === 'exit' && time >= clip.start + duration) exited = true
      if (time >= clip.start && time <= clip.start + duration) anyActive = true
      merged.opacity *= sample.opacity
      merged.offsetX += sample.offsetX
      merged.offsetY += sample.offsetY
      merged.scale *= sample.scale
      merged.rotation += sample.rotation
      merged.blur = Math.max(merged.blur, sample.blur)
      merged.progress = sample.progress
    }

    if (enterBeforeStart && !enterSettled) merged.opacity = 0
    if (exited && !anyActive) merged.opacity = 0
    layers.set(layerId, merged)
    if (merged.opacity <= 0.001) hiddenLayers.add(layerId)
  }

  return { layers, hiddenLayers }
}

/** Clips on one layer sorted by start time, used by the timeline lanes and the inspector list. */
export function clipsForLayer(project: Project, layerId: string): AnimationClip[] {
  return (project.timeline?.clips ?? [])
    .filter((clip) => clip.layerId === layerId)
    .sort((a, b) => a.start - b.start)
}

/** True when the document has anything worth playing: clips, keyframes, video or audio. */
export function projectHasMotion(project: Project): boolean {
  if (project.audio) return true
  if ((project.timeline?.clips ?? []).length > 0) return true
  if ((project.timeline?.tracks ?? []).some((track) => track.keyframes.length > 1)) return true
  return project.layers.some((layer) => layer.type === 'video')
}

export interface TextUnitSample {
  text: string
  lineIndex: number
  isWhitespace: boolean
  sample: ClipLayerSample
}

/**
 * Splits a text layer into block/line/word/letter tokens and computes per-unit staggered clip poses
 * (G119, G120). Returns null when the layer has no staggered sub-block clips so static and block
 * text keeps its single-node path.
 */
export function sampleTextClipUnits(
  project: Project,
  layer: TextLayer,
  time: number,
): TextUnitSample[] | null {
  const layerClips = clipsForLayer(project, layer.id)
  const staggeredClip = layerClips.find((clip) => clip.textUnit !== 'block')
  if (!staggeredClip) return null

  const unit = staggeredClip.textUnit
  const rawLines = layer.text.split('\n')
  const tokens: { text: string; lineIndex: number; isWhitespace: boolean }[] = []

  rawLines.forEach((line, lineIndex) => {
    if (unit === 'line') {
      tokens.push({ text: line, lineIndex, isWhitespace: line.trim().length === 0 })
    } else if (unit === 'word') {
      for (const part of line.split(/(\s+)/)) {
        if (!part) continue
        tokens.push({ text: part, lineIndex, isWhitespace: /^\s+$/.test(part) })
      }
    } else {
      for (const ch of [...line]) {
        tokens.push({ text: ch, lineIndex, isWhitespace: /\s/.test(ch) })
      }
    }
  })

  const activeTokens = tokens.filter((token) => !token.isWhitespace)
  const total = Math.max(1, activeTokens.length)
  const timelineEnd = project.timeline?.duration ?? 0
  const expandedClips = expandClipsForLayer(layerClips, timelineEnd)

  let animatedIndex = 0
  return tokens.map((token) => {
    if (token.isWhitespace) {
      return { ...token, sample: { ...IDENTITY_CLIP_SAMPLE } }
    }
    const index = animatedIndex++
    const ratio = total > 1 ? index / (total - 1) : 0
    const merged: ClipLayerSample = { ...IDENTITY_CLIP_SAMPLE }
    let enterBeforeStart = false
    let enterSettled = false
    let exited = false
    let anyActive = false

    for (const clip of expandedClips) {
      const speed = Math.max(0.25, clip.speed ?? 1)
      const effectiveDuration = Math.max(0.05, clip.duration / speed)
      const staggerSpan = clip.textUnit === 'block' ? 0 : effectiveDuration * Math.min(0.8, clip.stagger)
      const unitDuration = Math.max(0.05, effectiveDuration - staggerSpan)
      const unitStart = clip.start + staggerSpan * ratio
      const shiftedClip: AnimationClip = { ...clip, start: unitStart, duration: unitDuration, speed: 1 }
      const sample = sampleLayerClip(shiftedClip, time, { opacity: 1 })
      if (!sample) continue
      if (clip.phase === 'enter') {
        if (time < unitStart) enterBeforeStart = true
        else enterSettled = true
      }
      if (clip.phase === 'exit' && time >= unitStart + unitDuration) exited = true
      if (time >= unitStart && time <= unitStart + unitDuration) anyActive = true
      merged.opacity *= sample.opacity
      merged.offsetX += sample.offsetX
      merged.offsetY += sample.offsetY
      merged.scale *= sample.scale
      merged.rotation += sample.rotation
      merged.blur = Math.max(merged.blur, sample.blur)
      merged.progress = sample.progress
    }

    if (enterBeforeStart && !enterSettled) merged.opacity = 0
    if (exited && !anyActive) merged.opacity = 0
    return { ...token, sample: merged }
  })
}
