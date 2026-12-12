import { useMemo, useState } from 'react'
import { Icon } from '../../app/Icon'
import { DEVICE_REGISTRY } from '../../rendering/devices/device-registry'
import type {
  AnimationClip,
  AnimationPhase,
  AnimationResponse,
  Layer,
  Project,
  TextUnit,
} from '../../schemas/project'
import {
  EMPHASIS_EFFECTS,
  ENTER_EFFECTS,
  EXIT_EFFECTS,
} from '../../schemas/project'
import { sampleProjectAnimation } from '../../rendering/animation/keyframe-engine'
import type { ScenePerspective } from '../../rendering/scene/geometry'
import { commitProject } from '../../state/history-store'
import { useEditorStore } from '../../state/editor-store'
import { useProjectStore } from '../../state/project-store'
import {
  applyMotionPreset,
  DEFAULT_TIMELINE,
  type MotionPreset,
} from './AnimationTimeline'
import { createId, type AnimationKeyframe, type Timeline } from '../../schemas/project'
import { quantizeTimelineTime } from '../../rendering/animation/keyframe-engine'

export const TIMELINE_LIMITS = { min: 1, max: 30, default: 10 }

const MOTION_PRESETS: { id: MotionPreset; label: string }[] = [
  { id: 'rise', label: 'Rise' },
  { id: 'fade', label: 'Fade in' },
  { id: 'zoom', label: 'Zoom in' },
  { id: 'zoom-out', label: 'Zoom out' },
  { id: 'drift', label: 'Drift right' },
  { id: 'parallax', label: 'Parallax' },
  { id: 'turn', label: '3D turn' },
]

const PHASE_EFFECTS: Record<AnimationPhase, { id: string; label: string }[]> = {
  // The first three are the reference's defaults for each phase.
  enter: ENTER_EFFECTS.map(toOption),
  emphasis: EMPHASIS_EFFECTS.map(toOption),
  exit: EXIT_EFFECTS.map(toOption),
}

const DEFAULT_EFFECT: Record<AnimationPhase, string> = {
  enter: 'fade',
  emphasis: 'pulse',
  exit: 'fade-out',
}

const RESPONSES: { id: AnimationResponse; label: string }[] = [
  { id: 'smooth', label: 'Smooth' },
  { id: 'spring', label: 'Spring' },
  { id: 'glide', label: 'Glide' },
  { id: 'bounce', label: 'Bounce' },
]

const TEXT_UNITS: { id: TextUnit; label: string }[] = [
  { id: 'letter', label: 'Letter' },
  { id: 'word', label: 'Word' },
  { id: 'line', label: 'Line' },
  { id: 'block', label: 'Block' },
]

function toOption(id: string) {
  return {
    id,
    label: id
      .split('-')
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join(' '),
  }
}

function phaseLabel(phase: AnimationPhase): string {
  if (phase === 'enter') return 'Enter'
  if (phase === 'exit') return 'Exit'
  return 'Emphasis'
}

function layerKind(layer: Layer): string {
  if (layer.type === 'text') return 'Text'
  if (layer.type === 'video') return 'Video'
  if (layer.type === 'shape') return 'Shape'
  if (layer.type === 'image') return 'Image'
  return DEVICE_REGISTRY[layer.deviceId]?.name ?? 'Device'
}

function clampClip(project: Project, clip: AnimationClip): AnimationClip {
  const duration = project.timeline?.duration ?? TIMELINE_LIMITS.default
  const start = Math.max(0, Math.min(duration - 0.1, clip.start))
  const length = Math.max(0.1, Math.min(clip.duration, duration - start))
  return { ...clip, start, duration: length }
}

export function commitClip(project: Project, clip: AnimationClip): void {
  const timeline = project.timeline ?? { version: 1 as const, duration: TIMELINE_LIMITS.default, frameRate: 30 as const, tracks: [] }
  const clips = timeline.clips ?? []
  const exists = clips.some((item) => item.id === clip.id)
  commitProject({
    ...project,
    updatedAt: new Date().toISOString(),
    timeline: {
      ...timeline,
      clips: exists ? clips.map((item) => (item.id === clip.id ? clampClip(project, clip) : item)) : [...clips, clampClip(project, clip)],
    },
  })
}

export function removeClip(project: Project, clipId: string): void {
  const timeline = project.timeline
  if (!timeline?.clips) return
  commitProject({
    ...project,
    updatedAt: new Date().toISOString(),
    timeline: { ...timeline, clips: timeline.clips.filter((clip) => clip.id !== clipId) },
  })
}

export function makeClip(layer: Layer, phase: AnimationPhase, start: number): AnimationClip {
  return {
    id: createClipId(),
    layerId: layer.id,
    start: Math.max(0, start),
    duration: 0.6,
    phase,
    effect: DEFAULT_EFFECT[phase],
    response: 'smooth',
    amount: 1,
    textUnit: 'block',
    stagger: layer.type === 'text' ? 0.2 : 0,
    linkedToEnd: phase === 'exit',
  }
}

let clipCounter = 0
function createClipId(): string {
  clipCounter += 1
  return `clip-${Date.now().toString(36)}-${clipCounter.toString(36)}`
}

interface MotionTimelineProps {
  project: Project
  selectedLayer?: Layer
  /** Rendered by the transport when the dock is open; kept separate so the transport can live in the toolbar. */
  onClose: () => void
}

export function MotionTimeline({ project, selectedLayer, onClose }: MotionTimelineProps) {
  const currentTime = useEditorStore((state) => state.timelineTime)
  const setTimelineTime = useEditorStore((state) => state.setTimelineTime)
  const setTimelinePlaying = useEditorStore((state) => state.setTimelinePlaying)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const duration = project.timeline?.duration ?? TIMELINE_LIMITS.default
  const clips = useMemo(
    () => (project.timeline?.clips ?? []).slice().sort((a, b) => a.start - b.start),
    [project.timeline?.clips],
  )
  const tracks = project.timeline?.tracks ?? []
  const currentTrack = tracks.find((track) => track.layerId === selectedLayer?.id)
  const selectedKeyframe = useMemo(() => {
    if (!currentTrack) return undefined
    const step = 1 / (project.timeline?.frameRate ?? 30)
    return currentTrack.keyframes.find((frame) => Math.abs(frame.time - currentTime) < step / 2)
  }, [currentTrack, currentTime, project.timeline?.frameRate])
  const maxKeyframeTime = Math.max(0, ...tracks.flatMap((track) => track.keyframes.map((frame) => frame.time)))
  const [activeClipId, setActiveClipId] = useState<string | null>(null)
  const activeClip = clips.find((clip) => clip.id === activeClipId) ?? null
  const activeLayer = activeClip
    ? project.layers.find((layer) => layer.id === activeClip.layerId)
    : undefined
  const animatedLayerIds = new Set([
    ...clips.map((clip) => clip.layerId),
    ...tracks.map((track) => track.layerId),
  ])
  const lanes = project.layers.filter(
    (layer) => animatedLayerIds.has(layer.id) || layer.id === selectedLayer?.id,
  )
  const videoLayers = lanes.filter((layer) => layer.type === 'video')
  const canAnimate = Boolean(selectedLayer)

  const applyPreset = (preset: MotionPreset) => {
    if (!selectedLayer) return
    if (preset === 'turn' && (selectedLayer.type !== 'device' || selectedLayer.renderMode !== '3d')) return
    applyMotionPreset(
      useProjectStore.getState().project,
      selectedLayer,
      preset,
      (time) => seekTo(time),
    )
    setActiveClipId(null)
  }

  const addKeyframe = () => {
    if (!selectedLayer) return
    const current = useProjectStore.getState().project
    const timeline = current.timeline ?? DEFAULT_TIMELINE
    const step = 1 / timeline.frameRate
    const time = Math.min(timeline.duration, quantizeTimelineTime(currentTime, timeline.frameRate))
    const pose = samplePoseForLayer(current, selectedLayer, time)
    const existingTrack = timeline.tracks.find((track) => track.layerId === selectedLayer.id)
    const nearby = existingTrack?.keyframes.find((frame) => Math.abs(frame.time - time) < step / 2)
    const nextFrame: AnimationKeyframe = {
      id: nearby?.id ?? createId('keyframe'),
      time,
      ...pose,
      easing: nearby?.easing ?? 'ease-in-out',
    }
    const nextTrack = existingTrack
      ? {
          ...existingTrack,
          preset: undefined,
          keyframes: [...existingTrack.keyframes.filter((frame) => frame.id !== nearby?.id), nextFrame].sort(
            (left, right) => left.time - right.time,
          ),
        }
      : {
          id: createId('track'),
          layerId: selectedLayer.id,
          keyframes: [nextFrame],
        }
    const nextTracks = existingTrack
      ? timeline.tracks.map((track) => (track.id === existingTrack.id ? nextTrack : track))
      : [...timeline.tracks, nextTrack]
    commitTimelineOn(current, { ...timeline, tracks: nextTracks })
    setActiveClipId(null)
  }

  const removeSelectedKeyframe = () => {
    if (!currentTrack || !selectedKeyframe) return
    const current = useProjectStore.getState().project
    const timeline = current.timeline ?? DEFAULT_TIMELINE
    const keyframes = currentTrack.keyframes.filter((frame) => frame.id !== selectedKeyframe.id)
    const nextTracks = keyframes.length === 0
      ? timeline.tracks.filter((track) => track.id !== currentTrack.id)
      : timeline.tracks.map((track) =>
          track.id === currentTrack.id ? { ...track, keyframes } : track,
        )
    commitTimelineOn(current, { ...timeline, tracks: nextTracks })
    const nearest = keyframes.reduce<AnimationKeyframe | undefined>(
      (best, frame) =>
        !best || Math.abs(frame.time - currentTime) < Math.abs(best.time - currentTime) ? frame : best,
      undefined,
    )
    if (nearest) seekTo(nearest.time)
  }

  const updateDuration = (next: number) => {
    const current = useProjectStore.getState().project
    const timeline = current.timeline
    if (!timeline) return
    const bounded = Math.max(
      Math.max(TIMELINE_LIMITS.min, maxKeyframeTime + 1 / timeline.frameRate),
      Math.min(TIMELINE_LIMITS.max, next),
    )
    commitTimelineOn(current, {
      ...timeline,
      duration: bounded,
      clips: (timeline.clips ?? []).filter((clip) => clip.start + clip.duration <= bounded),
    })
  }

  const updateFrameRate = (next: Timeline['frameRate']) => {
    const current = useProjectStore.getState().project
    const timeline = current.timeline ?? DEFAULT_TIMELINE
    commitTimelineOn(current, { ...timeline, frameRate: next })
    seekTo(quantizeTimelineTime(currentTime, next))
  }

  const addClip = (phase: AnimationPhase) => {
    if (!selectedLayer) return
    const clip = makeClip(selectedLayer, phase, Math.min(currentTime, duration - 0.5))
    commitClip(useProjectStore.getState().project, clip)
    setActiveClipId(clip.id)
  }

  const patchClip = (patch: Partial<AnimationClip>) => {
    if (!activeClip) return
    commitClip(useProjectStore.getState().project, { ...activeClip, ...patch })
  }

  const seekTo = (time: number) => {
    setTimelinePlaying(false)
    setTimelineTime(Math.max(0, Math.min(duration, time)))
  }

  const tickStep = duration <= 6 ? 1 : duration <= 16 ? 2 : 5
  const ticks = Array.from({ length: Math.floor(duration / tickStep) + 1 }, (_, index) => index * tickStep)

  return (
    <section className="motion-timeline" id="animation-timeline-dock" aria-label="Animate" data-testid="animation-timeline">
      <div className="motion-head">
        <h2>Animate</h2>
        <div className="motion-phases" role="group" aria-label="Add animation">
          {(['enter', 'emphasis', 'exit'] as AnimationPhase[]).map((phase) => (
            <button key={phase} className="motion-phase-button" type="button" disabled={!canAnimate} onClick={() => addClip(phase)}>
              <span aria-hidden="true">+</span> {phaseLabel(phase)}
            </button>
          ))}
        </div>
        <label className="motion-field is-compact">
          <span className="motion-sr">Motion</span>
          <select
            aria-label="Motion preset"
            value={currentTrack?.preset ?? ''}
            disabled={!selectedLayer}
            onChange={(event) => {
              const preset = event.currentTarget.value as MotionPreset
              if (preset) applyPreset(preset)
            }}
          >
            <option value="" disabled>
              Preset
            </option>
            {MOTION_PRESETS.map((option) => (
              <option
                key={option.id}
                value={option.id}
                disabled={option.id === 'turn' && (selectedLayer?.type !== 'device' || selectedLayer.renderMode !== '3d')}
              >
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="motion-field is-compact">
          <span className="motion-sr">FPS</span>
          <select
            aria-label="Timeline frame rate"
            value={project.timeline?.frameRate ?? 30}
            onChange={(event) => updateFrameRate(Number(event.currentTarget.value) as Timeline['frameRate'])}
          >
            <option value={24}>24</option>
            <option value={30}>30</option>
            <option value={60}>60</option>
          </select>
        </label>
        <label className="motion-duration">
          <input
            aria-label="Timeline duration in seconds"
            type="number"
            min={TIMELINE_LIMITS.min}
            max={TIMELINE_LIMITS.max}
            step={0.5}
            value={Number(duration.toFixed(2))}
            onChange={(event) => {
              const next = Number(event.currentTarget.value)
              if (Number.isFinite(next)) updateDuration(next)
            }}
          />
          <span>s</span>
        </label>
        <button className="motion-close" type="button" aria-label="Close animate dock" onClick={onClose}>
          <Icon name="close" size={14} />
        </button>
      </div>

      <div className="motion-ruler-row">
        <span className="motion-gutter" aria-hidden="true" />
        <div
          className="motion-ruler"
          role="slider"
          tabIndex={0}
          aria-label="Timeline playhead"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Number(currentTime.toFixed(2))}
          aria-valuetext={`${currentTime.toFixed(2)} of ${duration} seconds`}
          onPointerDown={(event) => {
            const element = event.currentTarget
            const seek = (clientX: number) => {
              const rect = element.getBoundingClientRect()
              const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)))
              seekTo(ratio * duration)
            }
            seek(event.clientX)
            element.setPointerCapture(event.pointerId)
            const move = (moveEvent: PointerEvent) => seek(moveEvent.clientX)
            const stop = () => {
              element.removeEventListener('pointermove', move)
              element.removeEventListener('pointerup', stop)
              element.removeEventListener('pointercancel', stop)
            }
            element.addEventListener('pointermove', move)
            element.addEventListener('pointerup', stop)
            element.addEventListener('pointercancel', stop)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const step = event.shiftKey ? 0.5 : 1 / 30
            seekTo(currentTime + (event.key === 'ArrowRight' ? step : -step))
          }}
        >
          {ticks.map((tick) => (
            <span key={tick} className="motion-tick" style={{ left: `${(tick / duration) * 100}%` }}>
              {tick}s
            </span>
          ))}
          <span className="motion-playhead" style={{ left: `${Math.min(100, (currentTime / duration) * 100)}%` }} aria-hidden="true" />
        </div>
      </div>

      <div className="motion-lanes">
        {lanes.length === 0 && (
          <button className="motion-empty" type="button" disabled={!canAnimate} onClick={() => addClip('enter')}>
            <Icon name="diamonds" size={13} /> Add animation
          </button>
        )}
        {lanes.map((layer) => {
          const laneClips = clips.filter((clip) => clip.layerId === layer.id)
          return (
            <div className={`motion-lane${layer.id === selectedLayer?.id ? ' is-selected' : ''}`} key={layer.id}>
              <button className="motion-lane-label" type="button" onClick={() => selectLayer(layer.id)} title={layer.name}>
                <span className="motion-lane-kind">{layerKind(layer)}</span>
                <span className="motion-lane-name">{layer.name}</span>
              </button>
              <div
                className="motion-lane-track"
                onDoubleClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect()
                  const start = ((event.clientX - rect.left) / Math.max(1, rect.width)) * duration
                  const clip = makeClip(layer, 'enter', start)
                  commitClip(useProjectStore.getState().project, clip)
                  setActiveClipId(clip.id)
                }}
              >
                {laneClips.map((clip) => (
                  <button
                    key={clip.id}
                    className={`motion-clip is-${clip.phase}${clip.id === activeClipId ? ' is-active' : ''}`}
                    type="button"
                    style={{
                      left: `${(clip.start / duration) * 100}%`,
                      width: `${Math.max(2, (clip.duration / duration) * 100)}%`,
                    }}
                    aria-label={`${clip.effect} ${phaseLabel(clip.phase)} for ${layer.name}, ${clip.start.toFixed(2)} to ${(clip.start + clip.duration).toFixed(2)} seconds`}
                    onClick={() => {
                      setActiveClipId(clip.id)
                      seekTo(clip.start)
                    }}
                  >
                    {toOption(clip.effect).label}
                  </button>
                ))}
                {layer.id === selectedLayer?.id && (
                  <button
                    className="motion-hover-add"
                    type="button"
                    aria-label={`Add animation for ${layer.name}`}
                    onClick={() => addClip('enter')}
                  >
                    <Icon name="plus" size={11} />
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {currentTrack && (
          <div className="motion-lane is-track" key="track">
            <div className="motion-lane-label">
              <span className="motion-lane-kind">Keyframes</span>
              <span className="motion-lane-name">{selectedLayer?.name ?? 'Layer'}</span>
            </div>
            <div className="motion-lane-track">
              {currentTrack.keyframes.map((frame) => (
                <button
                  key={frame.id}
                  className={`timeline-keyframe${Math.abs(frame.time - currentTime) < 1 / 60 ? ' is-current' : ''}`}
                  type="button"
                  style={{ left: `${Math.min(99.5, (frame.time / duration) * 100)}%` }}
                  aria-label={`Keyframe at ${frame.time.toFixed(2)} seconds`}
                  onClick={() => seekTo(frame.time)}
                />
              ))}
            </div>
          </div>
        )}
        {project.timeline?.lanes?.video &&
          videoLayers.map((layer) => (
            <div className="motion-lane is-video" key={`video-${layer.id}`}>
              <div className="motion-lane-label">
                <span className="motion-lane-kind">Video</span>
                <span className="motion-lane-name">{layer.name}</span>
              </div>
              <div className="motion-lane-track">
                <span
                  className="motion-clip is-enter is-video"
                  style={{ left: 0, width: '100%' }}
                >
                  {layer.type === 'video' ? `${(layerLength(layer) / 1000).toFixed(1)}s` : ''}
                </span>
              </div>
            </div>
          ))}
      </div>

      {!activeClip && selectedLayer && (
        <div className="motion-clip-inspector" aria-label="Keyframes">
          <div className="motion-clip-head">
            <span>Keyframes</span>
            <span aria-hidden="true">·</span>
            <span>{selectedLayer.name}</span>
          </div>
          <button className="motion-field is-action" type="button" onClick={addKeyframe}>
            <Icon name="diamonds" size={12} /> {selectedKeyframe ? 'Update keyframe' : 'Add keyframe'}
          </button>
          {selectedKeyframe && (
            <button className="motion-remove" type="button" onClick={removeSelectedKeyframe}>
              Remove keyframe
            </button>
          )}
          {videoLayers.length > 0 && (
            <button
              className="motion-field is-action"
              type="button"
              aria-pressed={Boolean(project.timeline?.lanes?.video)}
              onClick={() => {
                const current = useProjectStore.getState().project
                const timeline = current.timeline
                if (!timeline) return
                commitTimelineOn(current, {
                  ...timeline,
                  lanes: {
                    video: !timeline.lanes?.video,
                    audio: timeline.lanes?.audio ?? false,
                  },
                })
              }}
            >
              <Icon name="video" size={12} /> Video lane
            </button>
          )}
        </div>
      )}

      {activeClip && activeLayer && (
        <div className="motion-clip-inspector" aria-label="Clip settings">
          <div className="motion-clip-head">
            <span>{phaseLabel(activeClip.phase)}</span>
            <span aria-hidden="true">·</span>
            <span>{activeLayer.name}</span>
          </div>
          <label className="motion-field">
            <span>Effect</span>
            <select
              aria-label="Effect"
              value={activeClip.effect}
              onChange={(event) => patchClip({ effect: event.currentTarget.value })}
            >
              {PHASE_EFFECTS[activeClip.phase].map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="motion-field">
            <span>Response</span>
            <select
              aria-label="Response"
              value={activeClip.response}
              onChange={(event) => patchClip({ response: event.currentTarget.value as AnimationResponse })}
            >
              {RESPONSES.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="motion-field is-number">
            <span>Speed</span>
            <input
              aria-label="Clip speed"
              type="number"
              min={0.25}
              max={4}
              step={0.25}
              value={activeClip.speed ?? 1}
              onChange={(event) => patchClip({ speed: Number(event.currentTarget.value) })}
            />
          </label>
          <label className="motion-field is-number">
            <span>Duration</span>
            <input
              aria-label="Clip duration in seconds"
              type="number"
              min={0.1}
              max={10}
              step={0.1}
              value={Number(activeClip.duration.toFixed(2))}
              onChange={(event) => patchClip({ duration: Number(event.currentTarget.value) })}
            />
          </label>
          <label className="motion-field is-number">
            <span>Delay</span>
            <input
              aria-label="Clip start in seconds"
              type="number"
              min={0}
              max={duration}
              step={0.1}
              value={Number(activeClip.start.toFixed(2))}
              onChange={(event) => patchClip({ start: Number(event.currentTarget.value) })}
            />
          </label>
          <label className="motion-field is-slider">
            <span>Amount</span>
            <input
              aria-label="Animation amount"
              type="range"
              min={0}
              max={3}
              step={0.05}
              value={activeClip.amount}
              onChange={(event) => patchClip({ amount: Number(event.currentTarget.value) })}
            />
          </label>
          {activeLayer.type === 'text' && (
            <>
              <label className="motion-field">
                <span>Unit</span>
                <select
                  aria-label="Text unit"
                  value={activeClip.textUnit}
                  onChange={(event) => patchClip({ textUnit: event.currentTarget.value as TextUnit })}
                >
                  {TEXT_UNITS.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="motion-field is-slider">
                <span>Stagger</span>
                <input
                  aria-label="Stagger"
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={activeClip.stagger}
                  onChange={(event) => patchClip({ stagger: Number(event.currentTarget.value) })}
                />
              </label>
            </>
          )}
          {activeLayer.type === 'device' && (
            <label className="motion-field is-number">
              <span>Camera</span>
              <input
                aria-label="Camera rotation Y"
                type="number"
                min={-55}
                max={55}
                step={1}
                value={cameraY(activeLayer, activeClip)}
                onChange={(event) => {
                  const rotationY = Number(event.currentTarget.value)
                  if (!Number.isFinite(rotationY)) return
                  patchPerspective(activeClip, activeLayer, { rotationY })
                }}
              />
            </label>
          )}
          <button
            className="motion-remove"
            type="button"
            onClick={() => {
              removeClip(useProjectStore.getState().project, activeClip.id)
              setActiveClipId(null)
            }}
          >
            Remove
          </button>
        </div>
      )}
    </section>
  )
}

function cameraY(layer: Layer, _clip: AnimationClip): number {
  if (layer.type !== 'device') return 0
  return Math.round(layer.perspective?.rotationY ?? layer.render3d?.rotationY ?? 0)
}

function patchPerspective(clip: AnimationClip, layer: Layer, patch: Partial<ScenePerspective>): void {
  if (layer.type !== 'device') return
  const project = useProjectStore.getState().project
  const base: ScenePerspective = layer.perspective ?? {
    rotationX: layer.render3d?.rotationX ?? 8,
    rotationY: layer.render3d?.rotationY ?? -14,
    distance: 1.6,
  }
  commitProject({
    ...project,
    updatedAt: new Date().toISOString(),
    layers: project.layers.map((item) =>
      item.id === layer.id && item.type === 'device'
        ? { ...item, perspective: { ...base, ...patch }, renderMode: '2d' }
        : item,
    ),
  })
  void clip
}

function commitTimelineOn(project: Project, timeline: Timeline): void {
  commitProject({ ...project, updatedAt: new Date().toISOString(), timeline })
}

function layerLength(layer: Layer): number {
  return layer.type === 'video' ? layer.duration : 0
}

/**
 * Reads the layer's rendered pose at a time so a new keyframe starts from what the canvas shows,
 * including any motion a preset or clip already contributes.
 */
function samplePoseForLayer(
  project: Project,
  layer: Layer,
  time: number,
): { transform: Layer['transform']; opacity: number; camera?: AnimationKeyframe['camera'] } {
  const sampled = sampleProjectAnimation(project, time).get(layer.id)
  return {
    transform: sampled?.transform ?? layer.transform,
    opacity: sampled?.opacity ?? 1,
    ...(sampled?.camera ? { camera: sampled.camera } : {}),
  }
}
