import { sampleProjectClips } from './clip-engine'
import {
  DEFAULT_DEVICE_3D_SETTINGS,
  type AnimationKeyframe,
  type Device3DSettings,
  type Layer,
  type Project,
} from '../../schemas/project'

export interface AnimationPose {
  transform: Layer['transform']
  opacity: number
  camera?: Device3DSettings
  /** Motion blur requested by a clip; the canvas applies it to the rendered node. */
  blur?: number
}

function applyEasing(progress: number, easing: AnimationKeyframe['easing']): number {
  if (easing === 'ease-in') return progress * progress * progress
  if (easing === 'ease-out') return 1 - (1 - progress) ** 3
  if (easing === 'ease-in-out') return progress < 0.5
    ? 4 * progress ** 3
    : 1 - (-2 * progress + 2) ** 3 / 2
  return progress
}

function interpolateNumber(start: number, end: number, progress: number): number {
  return start + (end - start) * progress
}

function getCamera(keyframe: AnimationKeyframe, fallback: Device3DSettings): Device3DSettings {
  return { ...fallback, ...keyframe.camera }
}

function toPose(keyframe: AnimationKeyframe, fallbackCamera: Device3DSettings): AnimationPose {
  return {
    transform: { ...keyframe.transform },
    opacity: keyframe.opacity,
    ...(keyframe.camera ? { camera: getCamera(keyframe, fallbackCamera) } : {}),
  }
}

function sampleTrack(
  keyframes: AnimationKeyframe[],
  time: number,
  fallbackCamera: Device3DSettings,
): AnimationPose {
  const first = keyframes[0]!
  const last = keyframes.at(-1)!
  if (time <= first.time || keyframes.length === 1) return toPose(first, fallbackCamera)
  if (time >= last.time) return toPose(last, fallbackCamera)

  let nextIndex = keyframes.findIndex((frame) => frame.time >= time)
  if (nextIndex < 1) nextIndex = 1
  const start = keyframes[nextIndex - 1]!
  const end = keyframes[nextIndex]!
  const duration = end.time - start.time
  const progress = applyEasing((time - start.time) / duration, start.easing)
  const transform = {
    x: interpolateNumber(start.transform.x, end.transform.x, progress),
    y: interpolateNumber(start.transform.y, end.transform.y, progress),
    scaleX: interpolateNumber(start.transform.scaleX, end.transform.scaleX, progress),
    scaleY: interpolateNumber(start.transform.scaleY, end.transform.scaleY, progress),
    rotation: interpolateNumber(start.transform.rotation, end.transform.rotation, progress),
  }
  const pose: AnimationPose = {
    transform,
    opacity: interpolateNumber(start.opacity, end.opacity, progress),
  }

  if (start.camera || end.camera) {
    const startCamera = getCamera(start, fallbackCamera)
    const endCamera = getCamera(end, fallbackCamera)
    pose.camera = {
      rotationX: interpolateNumber(startCamera.rotationX, endCamera.rotationX, progress),
      rotationY: interpolateNumber(startCamera.rotationY, endCamera.rotationY, progress),
      perspective: interpolateNumber(startCamera.perspective, endCamera.perspective, progress),
      lighting: interpolateNumber(startCamera.lighting, endCamera.lighting, progress),
    }
  }
  return pose
}

/**
 * One sampler for preview, timeline ghosts and export: keyframe tracks first, then clip offsets
 * merged on top so the two authoring models compose instead of fighting (G137).
 */
export function sampleProjectAnimation(project: Project, time: number): Map<string, AnimationPose> {
  const timeline = project.timeline
  const safeTime = Number.isFinite(time) ? Math.max(0, Math.min(timeline?.duration ?? 0, time)) : 0
  const poses = new Map<string, AnimationPose>()
  if (!timeline) return poses

  for (const track of timeline.tracks) {
    const layer = project.layers.find((candidate) => candidate.id === track.layerId)
    if (!layer) continue
    const fallbackCamera = layer.type === 'device'
      ? { ...DEFAULT_DEVICE_3D_SETTINGS, ...layer.render3d }
      : DEFAULT_DEVICE_3D_SETTINGS
    poses.set(track.layerId, sampleTrack(track.keyframes, safeTime, fallbackCamera))
  }

  const clipSample = sampleProjectClips(project, safeTime)
  for (const [layerId, clip] of clipSample.layers) {
    const base: AnimationPose = poses.get(layerId) ?? {
      transform: { ...(project.layers.find((layer) => layer.id === layerId)?.transform ?? { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 }) },
      opacity: 1,
    }
    poses.set(layerId, {
      ...base,
      opacity: base.opacity * clip.opacity,
      transform: {
        ...base.transform,
        x: base.transform.x + clip.offsetX,
        y: base.transform.y + clip.offsetY,
        scaleX: base.transform.scaleX * clip.scale,
        scaleY: base.transform.scaleY * clip.scale,
        rotation: base.transform.rotation + clip.rotation,
      },
      ...(clip.blur > 0.05 ? { blur: clip.blur } : {}),
    })
  }
  return poses
}

export function quantizeTimelineTime(time: number, frameRate: number): number {
  if (!Number.isFinite(time) || !Number.isFinite(frameRate) || frameRate <= 0) return 0
  return Math.max(0, Math.round(time * frameRate) / frameRate)
}
