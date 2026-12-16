import { useEffect, useRef, useState } from 'react'
import { createId, DEFAULT_DEVICE_3D_SETTINGS, type AnimationKeyframe, type AnimationTrack, type Layer, type Project, type Timeline } from '../../schemas/project'
import { commitProject } from '../../state/history-store'
import { useEditorStore } from '../../state/editor-store'
import { useProjectStore } from '../../state/project-store'
import { Icon } from '../../app/Icon'
import { quantizeTimelineTime, sampleProjectAnimation } from '../../rendering/animation/keyframe-engine'

export const ENTRANCE_PRESETS: { id: MotionPreset; label: string }[] = [
  { id: 'rise', label: 'Rise' },
  { id: 'fade', label: 'Fade' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'zoom-out', label: 'Zoom out' },
  { id: 'drift', label: 'Drift' },
  { id: 'parallax', label: 'Parallax' },
  { id: 'turn', label: 'Turn' },
]

export const DEFAULT_TIMELINE: Timeline = { version: 1, duration: 10, frameRate: 30, tracks: [] }

export type MotionPreset = 'rise' | 'zoom' | 'drift' | 'turn' | 'fade' | 'parallax' | 'zoom-out'

function commitTimeline(project: Project, timeline: Timeline): void {
  commitProject({ ...project, updatedAt: new Date().toISOString(), timeline })
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState(String(Number(value.toFixed(3))))
  useEffect(() => setDraft(String(Number(value.toFixed(3)))), [value])

  const commit = () => {
    const next = Number(draft)
    if (Number.isFinite(next)) onCommit(Math.max(min, Math.min(max, next)))
    else setDraft(String(Number(value.toFixed(3))))
  }

  return (
    <label className="timeline-number-field">
      <span>{label}</span>
      <input
        type="number"
        aria-label={label}
        value={draft}
        min={min}
        max={max}
        step={step}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }}
      />
    </label>
  )
}

export function currentPose(layer: Layer, project: Project, time: number): Omit<AnimationKeyframe, 'id' | 'time' | 'easing'> {
  const sampled = sampleProjectAnimation(project, time).get(layer.id)
  return {
    transform: sampled?.transform ?? layer.transform,
    opacity: sampled?.opacity ?? 1,
    ...(layer.type === 'device' && layer.renderMode === '3d' ? {
      camera: {
        ...DEFAULT_DEVICE_3D_SETTINGS,
        ...layer.render3d,
        ...sampled?.camera,
      },
    } : {}),
  }
}

function replaceKeyframe(project: Project, trackId: string, keyframeId: string, mutate: (frame: AnimationKeyframe) => AnimationKeyframe): void {
  const timeline = project.timeline ?? DEFAULT_TIMELINE
  const tracks = timeline.tracks.map((track) => track.id !== trackId
    ? track
    : { ...track, keyframes: track.keyframes.map((frame) => frame.id === keyframeId ? mutate(frame) : frame) })
  commitTimeline(project, { ...timeline, tracks })
}

/**
 * Preset motion: expands a named preset into a two-keyframe track using the layer's current pose.
 * Shared by the timeline dock and the studio toolbar.
 */
export function applyMotionPreset(
  project: Project,
  selectedLayer: Layer | undefined,
  preset: MotionPreset,
  onSeek: (time: number) => void,
): void {
  if (!selectedLayer) return

    
    const timeline = project.timeline ?? DEFAULT_TIMELINE
    const endTime = timeline.duration
    const endPose = currentPose(selectedLayer, project, endTime)
    const startTransform = { ...endPose.transform }
    let startOpacity = endPose.opacity
    const startCamera = endPose.camera ? { ...endPose.camera } : undefined

    if (preset === 'rise') {
      startTransform.y = Math.min(100_000, startTransform.y + 150)
      startOpacity = 0
    } else if (preset === 'zoom') {
      startTransform.scaleX *= 0.78
      startTransform.scaleY *= 0.78
    } else if (preset === 'drift') {
      startTransform.x = Math.max(-100_000, startTransform.x - 160)
    } else if (preset === 'turn' && startCamera) {
      startCamera.rotationY = -34
    } else if (preset === 'fade') {
      startOpacity = 0
    } else if (preset === 'parallax') {
      startTransform.x = Math.max(-100_000, startTransform.x - 90)
      startTransform.y = Math.min(100_000, startTransform.y + 60)
      startTransform.scaleX *= 1.12
      startTransform.scaleY *= 1.12
    } else if (preset === 'zoom-out') {
      startTransform.scaleX *= 1.22
      startTransform.scaleY *= 1.22
    }

    const makeFrame = (time: number, transform: Layer['transform'], opacity: number, camera?: AnimationKeyframe['camera']): AnimationKeyframe => ({
      id: createId('keyframe'),
      time,
      transform,
      opacity,
      ...(camera ? { camera } : {}),
      easing: 'ease-in-out',
    })
    const startFrame = makeFrame(0, startTransform, startOpacity, startCamera)
    const endFrame = makeFrame(endTime, endPose.transform, endPose.opacity, endPose.camera)
    const existing = timeline.tracks.find((track) => track.layerId === selectedLayer.id)
    const nextTrack: AnimationTrack = { id: existing?.id ?? createId('track'), layerId: selectedLayer.id, preset, keyframes: [startFrame, endFrame] }
    const nextTracks = existing
      ? timeline.tracks.map((track) => track.id === existing.id ? nextTrack : track)
      : [...timeline.tracks, nextTrack]
  commitTimeline(project, { ...timeline, tracks: nextTracks })
  onSeek(0)
}

export function AnimationTimeline({ project, selectedLayer }: { project: Project; selectedLayer?: Layer }) {
  const currentTime = useEditorStore((state) => state.timelineTime)
  const isPlaying = useEditorStore((state) => state.timelinePlaying)
  const setTimelineTime = useEditorStore((state) => state.setTimelineTime)
  const setTimelinePlaying = useEditorStore((state) => state.setTimelinePlaying)
  const selectLayer = useEditorStore((state) => state.selectLayer)
  const duration = project.timeline?.duration ?? DEFAULT_TIMELINE.duration
  const frameRate = project.timeline?.frameRate ?? DEFAULT_TIMELINE.frameRate
  const tracks = project.timeline?.tracks ?? []
  const timeRef = useRef(currentTime)
  timeRef.current = currentTime
  const [durationDraft, setDurationDraft] = useState(String(duration))
  const currentTrack = tracks.find((track) => track.layerId === selectedLayer?.id)
  const keyframeStep = 1 / frameRate
  const selectedKeyframe = currentTrack?.keyframes.find((frame) => Math.abs(frame.time - currentTime) < keyframeStep / 2)
  const maxKeyframeTime = Math.max(0, ...tracks.flatMap((track) => track.keyframes.map((frame) => frame.time)))

  useEffect(() => {
    setDurationDraft(String(duration))
    if (currentTime > duration) setTimelineTime(duration)
  }, [currentTime, duration, setTimelineTime])

  useEffect(() => () => setTimelinePlaying(false), [setTimelinePlaying])

  useEffect(() => {
    if (!isPlaying) return
    const startedAt = performance.now() - timeRef.current * 1000
    let frameId = 0
    const tick = (now: number) => {
      const nextTime = (now - startedAt) / 1000
      if (nextTime >= duration) {
        setTimelineTime(duration)
        setTimelinePlaying(false)
        return
      }
      setTimelineTime(nextTime)
      frameId = window.requestAnimationFrame(tick)
    }
    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [duration, isPlaying, setTimelinePlaying, setTimelineTime])



  const addKeyframe = () => {
    if (!selectedLayer) return
    const timeline = project.timeline ?? DEFAULT_TIMELINE
    const time = Math.min(timeline.duration, quantizeTimelineTime(currentTime, timeline.frameRate))
    const existingTrack = timeline.tracks.find((track) => track.layerId === selectedLayer.id)
    const pose = currentPose(selectedLayer, project, time)
    const nearby = existingTrack?.keyframes.find((frame) => Math.abs(frame.time - time) < keyframeStep / 2)
    const nextFrame: AnimationKeyframe = {
      id: nearby?.id ?? createId('keyframe'),
      time,
      ...pose,
      easing: nearby?.easing ?? 'ease-in-out',
    }
    let nextTracks: AnimationTrack[]
    if (existingTrack) {
      const keyframes = existingTrack.keyframes.filter((frame) => frame.id !== nearby?.id)
      nextTracks = timeline.tracks.map((track) => track.id === existingTrack.id
        ? { ...track, keyframes: [...keyframes, nextFrame].sort((left, right) => left.time - right.time) }
        : track)
    } else {
      nextTracks = [...timeline.tracks, { id: createId('track'), layerId: selectedLayer.id, keyframes: [nextFrame] }]
    }
    commitTimeline(project, { ...timeline, tracks: nextTracks })
    setTimelineTime(time)
  }

  const updateDuration = () => {
    const parsed = Number(durationDraft)
    if (!Number.isFinite(parsed)) {
      setDurationDraft(String(duration))
      return
    }
    const nextDuration = Math.max(0.25, Math.min(60, Math.max(parsed, maxKeyframeTime)))
    const timeline = project.timeline ?? DEFAULT_TIMELINE
    commitTimeline(project, { ...timeline, duration: nextDuration })
  }

  const updateFrameRate = (nextFrameRate: Timeline['frameRate']) => {
    const timeline = project.timeline ?? DEFAULT_TIMELINE
    commitTimeline(project, { ...timeline, frameRate: nextFrameRate })
    setTimelineTime(quantizeTimelineTime(currentTime, nextFrameRate))
  }

  const updateSelectedKeyframe = (mutate: (frame: AnimationKeyframe) => AnimationKeyframe) => {
    if (!currentTrack || !selectedKeyframe) return
    const current = useProjectStore.getState().project
    replaceKeyframe(current, currentTrack.id, selectedKeyframe.id, mutate)
  }

  const updateSelectedTransform = (key: keyof Layer['transform'], value: number) => {
    updateSelectedKeyframe((frame) => ({ ...frame, transform: { ...frame.transform, [key]: value } }))
  }

  const updateSelectedScale = (value: number) => {
    updateSelectedKeyframe((frame) => ({ ...frame, transform: { ...frame.transform, scaleX: value, scaleY: value } }))
  }

  const moveSelectedKeyframe = (value: number) => {
    if (!currentTrack || !selectedKeyframe) return
    const current = useProjectStore.getState().project
    const timeline = current.timeline ?? DEFAULT_TIMELINE
    const time = Math.min(timeline.duration, quantizeTimelineTime(value, timeline.frameRate))
    const track = timeline.tracks.find((item) => item.id === currentTrack.id)
    if (!track || track.keyframes.some((frame) => frame.id !== selectedKeyframe.id && Math.abs(frame.time - time) < keyframeStep / 2)) return
    const keyframes = track.keyframes.map((frame) => frame.id === selectedKeyframe.id ? { ...frame, time } : frame).sort((left, right) => left.time - right.time)
    commitTimeline(current, { ...timeline, tracks: timeline.tracks.map((item) => item.id === track.id ? { ...item, keyframes } : item) })
    setTimelineTime(time)
  }

  const removeSelectedKeyframe = () => {
    if (!currentTrack || !selectedKeyframe) return
    const current = useProjectStore.getState().project
    const timeline = current.timeline ?? DEFAULT_TIMELINE
    const keyframes = currentTrack.keyframes.filter((frame) => frame.id !== selectedKeyframe.id)
    const tracks = keyframes.length === 0
      ? timeline.tracks.filter((track) => track.id !== currentTrack.id)
      : timeline.tracks.map((track) => track.id === currentTrack.id ? { ...track, keyframes } : track)
    commitTimeline(current, { ...timeline, tracks })
    const nearest = keyframes.reduce<AnimationKeyframe | undefined>((best, frame) => !best || Math.abs(frame.time - currentTime) < Math.abs(best.time - currentTime) ? frame : best, undefined)
    if (nearest) setTimelineTime(nearest.time)
  }

  const createPreset = (preset: MotionPreset) => {
    applyMotionPreset(project, selectedLayer, preset, setTimelineTime)
    setTimelinePlaying(false)
  }

  const rulerStep = duration <= 5 ? 1 : duration <= 12 ? 2 : Math.ceil(duration / 6)
  const rulerTicks = Array.from({ length: Math.max(1, Math.floor(duration / rulerStep)) }, (_, index) => (index + 1) * rulerStep)
  const formatClock = (seconds: number) => `0:${String(Math.round(seconds)).padStart(2, '0')}`

  const deleteTrack = (track: AnimationTrack) => {
    const timeline = project.timeline ?? DEFAULT_TIMELINE
    commitTimeline(project, { ...timeline, tracks: timeline.tracks.filter((item) => item.id !== track.id) })
  }

  return (
    <section className="animation-timeline" id="animation-timeline-dock" aria-label="Animation timeline" data-testid="animation-timeline">
      <div className="timeline-toolbar">
        <div className="timeline-settings">
          <label className="timeline-compact-field"><span>Duration</span><input aria-label="Timeline duration" type="number" min={Math.max(0.25, maxKeyframeTime)} max={60} step={0.25} value={durationDraft} onChange={(event) => setDurationDraft(event.currentTarget.value)} onBlur={updateDuration} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} /></label>
          <label className="timeline-compact-field"><span>FPS</span><select aria-label="Timeline frame rate" value={frameRate} onChange={(event) => updateFrameRate(Number(event.currentTarget.value) as Timeline['frameRate'])}><option value={24}>24</option><option value={30}>30</option><option value={60}>60</option></select></label>
          <label className="timeline-compact-field"><span>Motion</span><select aria-label="Motion preset" value="" disabled={!selectedLayer} onChange={(event) => { if (event.currentTarget.value) createPreset(event.currentTarget.value as MotionPreset); event.currentTarget.value = '' }}><option value="" disabled>Preset</option><option value="rise">Rise</option><option value="zoom">Zoom in</option><option value="drift">Drift right</option><option value="fade">Fade in</option><option value="parallax">Parallax</option><option value="zoom-out">Zoom out</option><option value="turn" disabled={selectedLayer?.type !== 'device' || selectedLayer.renderMode !== '3d'}>3D turn</option></select></label>
        </div>
        <button className="timeline-add-keyframe" type="button" aria-label="Add keyframe" title="Add keyframe at playhead" disabled={!selectedLayer} onClick={addKeyframe}>◇ <span>Keyframe</span></button>
      </div>
      <div className="timeline-gallery" role="group" aria-label="Enter motion">
        {ENTRANCE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            className="timeline-preset-card"
            type="button"
            aria-label={`${preset.label} entrance`}
            disabled={!selectedLayer}
            onClick={() => createPreset(preset.id)}
          >
            <span className={`timeline-preset-preview is-${preset.id}`} aria-hidden="true"><i /></span>
            {preset.label}
          </button>
        ))}
      </div>
      <div className="timeline-ruler-row">
        <span className="timeline-ruler-gutter" aria-hidden="true" />
        <div
          className="timeline-ruler"
          role="slider"
          tabIndex={0}
          aria-label="Timeline ruler"
          aria-valuemin={0}
          aria-valuemax={duration}
          aria-valuenow={Number(currentTime.toFixed(2))}
          aria-valuetext={`${formatClock(currentTime)} of ${formatClock(duration)}`}
          onPointerDown={(event) => {
            const element = event.currentTarget;
            const seek = (clientX: number) => {
              const rect = element.getBoundingClientRect();
              const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
              setTimelinePlaying(false);
              setTimelineTime(ratio * duration);
            };
            seek(event.clientX);
            element.setPointerCapture(event.pointerId);
            const move = (moveEvent: PointerEvent) => seek(moveEvent.clientX);
            const stop = () => {
              element.removeEventListener('pointermove', move);
              element.removeEventListener('pointerup', stop);
              element.removeEventListener('pointercancel', stop);
            };
            element.addEventListener('pointermove', move);
            element.addEventListener('pointerup', stop);
            element.addEventListener('pointercancel', stop);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            setTimelinePlaying(false);
            const step = event.shiftKey ? 1 : 1 / frameRate;
            const next = currentTime + (event.key === 'ArrowRight' ? step : -step);
            setTimelineTime(Math.min(duration, Math.max(0, next)));
          }}
        >
          {rulerTicks.map((tick) => (
            <span key={tick} className="timeline-ruler-tick" style={{ left: `${duration > 0 ? (tick / duration) * 100 : 0}%` }}>
              {formatClock(tick)}
            </span>
          ))}
          <span className="timeline-ruler-playhead" style={{ left: `${duration > 0 ? Math.min(100, Math.max(0, currentTime / duration * 100)) : 0}%` }} aria-hidden="true" />
        </div>
      </div>
      <div className="timeline-intro-row">
        <span className="timeline-ruler-gutter" aria-hidden="true" />
        <span
          className="timeline-intro-band"
          aria-hidden="true"
          style={{ width: `${Math.min(100, 100 / Math.max(1, duration))}%` }}
        >
          <Icon name="diamonds" size={13} /> Intro
        </span>
      </div>
      <button
        className="timeline-hover-row"
        type="button"
        disabled={!selectedLayer}
        aria-label="Add animation at the playhead"
        onClick={() => createPreset('rise')}
      >
        <Icon name="diamonds" size={13} /> Hover to Add Animation
      </button>
      <div className="timeline-tracks">
        {tracks.length === 0 && project.layers.length > 0 ? project.layers.map((layer) => (
          <div className={`timeline-track is-idle${layer.id === selectedLayer?.id ? ' is-selected' : ''}`} key={layer.id}>
            <button className="timeline-track-label" type="button" onClick={() => selectLayer(layer.id)} title={layer.name}>{layer.name}</button>
            <div className="timeline-keyframe-lane" />
            <span className="timeline-track-state">{layer.type === 'text' ? 'Text' : layer.type === 'shape' ? 'Shape' : 'No media'}</span>
          </div>
        )) : tracks.length === 0 ? (
          <div className="timeline-empty-track"><span>—</span><span>No keyframes</span></div>
        ) : tracks.map((track) => {
          const trackLayer = project.layers.find((layer) => layer.id === track.layerId)
          if (!trackLayer) return null
          return (
            <div className={`timeline-track${track.layerId === selectedLayer?.id ? ' is-selected' : ''}`} key={track.id}>
              <button className="timeline-track-label" type="button" onClick={() => selectLayer(track.layerId)} title={trackLayer.name}>{trackLayer.name}</button>
              <div className="timeline-keyframe-lane">
                {track.keyframes.slice(0, -1).map((frame, index) => {
                  const next = track.keyframes[index + 1]!;
                  return (
                    <span
                      key={`${frame.id}-span`}
                      className="timeline-interval-bar"
                      style={{
                        left: `${duration > 0 ? frame.time / duration * 100 : 0}%`,
                        width: `${duration > 0 ? Math.max(0, (next.time - frame.time) / duration * 100) : 0}%`,
                      }}
                      aria-hidden="true"
                    />
                  );
                })}
                {track.keyframes.map((frame) => (
                  <button
                    className={`timeline-keyframe${selectedKeyframe?.id === frame.id ? ' is-active' : ''}`}
                    key={frame.id}
                    type="button"
                    aria-label={`Keyframe at ${frame.time.toFixed(2)} seconds for ${trackLayer.name}`}
                    title={`${frame.time.toFixed(2)}s`}
                    style={{ left: `${Math.min(100, Math.max(0, frame.time / duration * 100))}%` }}
                    onClick={() => { selectLayer(track.layerId); setTimelinePlaying(false); setTimelineTime(frame.time) }}
                  />
                ))}
              </div>
              <button className="timeline-delete-track" type="button" aria-label={`Remove animation for ${trackLayer.name}`} onClick={() => deleteTrack(track)}>×</button>
            </div>
          )
        })}
        {project.audio && (
          <div className="timeline-track is-audio">
            <span className="timeline-track-label" title={project.audio.name}>
              <Icon name="music" size={12} /> {project.audio.name}
            </span>
            <div className="timeline-keyframe-lane">
              <span
                className="timeline-audio-bar"
                style={{ width: `${Math.min(100, project.audio.duration / Math.max(duration, 0.001) * 100)}%` }}
              />
            </div>
            <span className="timeline-track-state">{project.audio.duration.toFixed(1)}s</span>
          </div>
        )}
      </div>
      {selectedKeyframe && currentTrack && (
        <div className="timeline-keyframe-inspector" aria-label="Keyframe properties">
          <span className="timeline-properties-label">{selectedLayer?.name}</span>
          <NumberField label="Time" value={selectedKeyframe.time} min={0} max={duration} step={keyframeStep} onCommit={moveSelectedKeyframe} />
          <NumberField label="X" value={selectedKeyframe.transform.x} min={-100_000} max={100_000} onCommit={(value) => updateSelectedTransform('x', value)} />
          <NumberField label="Y" value={selectedKeyframe.transform.y} min={-100_000} max={100_000} onCommit={(value) => updateSelectedTransform('y', value)} />
          <NumberField label="Scale" value={selectedKeyframe.transform.scaleX} min={0.02} max={8} step={0.01} onCommit={updateSelectedScale} />
          <NumberField label="Rotation" value={selectedKeyframe.transform.rotation} min={-360} max={360} onCommit={(value) => updateSelectedTransform('rotation', value)} />
          <NumberField label="Opacity" value={selectedKeyframe.opacity} min={0} max={1} step={0.01} onCommit={(value) => updateSelectedKeyframe((frame) => ({ ...frame, opacity: value }))} />
          <label className="timeline-easing-field"><span>Ease</span><select aria-label="Keyframe easing" value={selectedKeyframe.easing} onChange={(event) => updateSelectedKeyframe((frame) => ({ ...frame, easing: event.currentTarget.value as AnimationKeyframe['easing'] }))}><option value="linear">Linear</option><option value="ease-in">Ease in</option><option value="ease-out">Ease out</option><option value="ease-in-out">Ease in/out</option></select></label>
          {selectedLayer?.type === 'device' && selectedLayer.renderMode === '3d' && selectedKeyframe.camera && (
            <NumberField label="3D Y" value={selectedKeyframe.camera.rotationY ?? DEFAULT_DEVICE_3D_SETTINGS.rotationY} min={-55} max={55} onCommit={(rotationY) => updateSelectedKeyframe((frame) => ({ ...frame, camera: { ...DEFAULT_DEVICE_3D_SETTINGS, ...frame.camera, rotationY } }))} />
          )}
          <button className="timeline-remove-keyframe" type="button" aria-label="Remove keyframe" onClick={removeSelectedKeyframe}>Remove keyframe</button>
        </div>
      )}
    </section>
  )
}
