import type { Project } from '../../schemas/project'

export interface Transform {
  x: number
  y: number
  scaleX: number
  scaleY: number
  rotation: number
}

export interface CanvasViewport {
  x: number
  y: number
  scale: number
}

export function getInitialImageTransform(
  canvasWidth: number,
  canvasHeight: number,
  imageWidth: number,
  imageHeight: number,
): Transform {
  const fitScale = Math.min(
    (canvasWidth * 0.8) / imageWidth,
    (canvasHeight * 0.8) / imageHeight,
    1,
  )

  return {
    x: canvasWidth / 2,
    y: canvasHeight / 2,
    scaleX: fitScale,
    scaleY: fitScale,
    rotation: 0,
  }
}

export function fitCanvasToViewport(
  canvasWidth: number,
  canvasHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding = 56,
): CanvasViewport {
  const availableWidth = Math.max(1, viewportWidth - padding * 2)
  const availableHeight = Math.max(1, viewportHeight - padding * 2)
  const scale = Math.min(availableWidth / canvasWidth, availableHeight / canvasHeight)

  return {
    x: (viewportWidth - canvasWidth * scale) / 2,
    y: (viewportHeight - canvasHeight * scale) / 2,
    scale,
  }
}

/**
 * Planar perspective projection shared by flat image layers and 2D device frames (G120, G124).
 * The layer keeps its affine transform; the projection only adds foreshortening so an angle
 * survives export without the WebGL renderer. Values use the same camera math as the 3D
 * renderer, so a tilted image and a tilted phone read the same way.
 */
export interface ScenePerspective {
  rotationX: number
  rotationY: number
  distance: number
}

export const SCENE_PERSPECTIVE_LIMIT = 55

function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function normalizePerspective(perspective: ScenePerspective): ScenePerspective {
  return {
    rotationX: clampNumber(perspective.rotationX, -SCENE_PERSPECTIVE_LIMIT, SCENE_PERSPECTIVE_LIMIT),
    rotationY: clampNumber(perspective.rotationY, -SCENE_PERSPECTIVE_LIMIT, SCENE_PERSPECTIVE_LIMIT),
    distance: clampNumber(perspective.distance, 0.6, 3),
  }
}

export function isIdentityPerspective(perspective?: ScenePerspective | null): boolean {
  if (!perspective) return true
  return Math.abs(perspective.rotationX) < 0.01 && Math.abs(perspective.rotationY) < 0.01
}

export interface PlanarTilt {
  scaleX: number
  scaleY: number
  skewX: number
  skewY: number
}

/**
 * Computes Konva-compatible foreshortening and skew from a ScenePerspective so plain images
 * reflect tilt in both canvas preview and static/video export (G093).
 */
export function planarTiltTransform(perspective?: ScenePerspective | null): PlanarTilt {
  if (isIdentityPerspective(perspective)) {
    return { scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 }
  }
  const { rotationX, rotationY, distance } = normalizePerspective(perspective!)
  const rx = (rotationX * Math.PI) / 180
  const ry = (rotationY * Math.PI) / 180
  const depthFactor = 0.24 / Math.max(0.6, distance)
  return {
    scaleX: Math.max(0.35, Math.cos(ry)),
    scaleY: Math.max(0.35, Math.cos(rx)),
    skewX: Math.sin(rx) * depthFactor,
    skewY: -Math.sin(ry) * depthFactor,
  }
}

export interface ProjectionPoint {
  x: number
  y: number
}

/** Projects a plane point (local pixels, origin at the plane centre) into layer space. */
export function projectPerspectivePoint(
  perspective: ScenePerspective,
  width: number,
  height: number,
  x: number,
  y: number,
): ProjectionPoint {
  const { rotationX, rotationY, distance } = normalizePerspective(perspective)
  const halfWidth = Math.max(1, width / 2)
  const halfHeight = Math.max(1, height / 2)
  const focal = distance * halfHeight
  const ax = (rotationX * Math.PI) / 180
  const ay = (rotationY * Math.PI) / 180
  const cx = Math.cos(ax)
  const sx = Math.sin(ax)
  const cy = Math.cos(ay)
  const sy = Math.sin(ay)
  const px = x - halfWidth
  const py = y - halfHeight
  // Rotation Rx(rotationX) · Ry(rotationY) about the plane centre.
  const wx = cy * px + sy * py
  const wy = sx * sy * px + cx * py
  const wz = -cx * sy * px + sx * py
  const denominator = focal + wz
  const scale = focal / (Math.abs(denominator) < 1e-4 ? Math.sign(denominator || 1) * 1e-4 : denominator)
  return { x: halfWidth + wx * scale, y: halfHeight + wy * scale }
}

/** Eight values for Konva's `getRelativePointerPosition`-agnostic CornerMatrix setter. */
export function perspectiveCorners(
  perspective: ScenePerspective,
  width: number,
  height: number,
): { topLeft: ProjectionPoint; topRight: ProjectionPoint; bottomRight: ProjectionPoint; bottomLeft: ProjectionPoint; project: (x: number, y: number) => ProjectionPoint } {
  const project = (x: number, y: number) => projectPerspectivePoint(perspective, width, height, x, y)
  return {
    topLeft: project(0, 0),
    topRight: project(width, 0),
    bottomRight: project(width, height),
    bottomLeft: project(0, height),
    project,
  }
}

export function updateLayerTransform(
  project: Project,
  layerId: string,
  transform: Partial<Transform>,
): Project {
  return {
    ...project,
    updatedAt: new Date().toISOString(),
    layers: project.layers.map((layer) =>
      layer.id === layerId
        ? { ...layer, transform: { ...layer.transform, ...transform } }
        : layer,
    ),
  }
}

export function updateCanvasSize(project: Project, width: number, height: number): Project {
  return {
    ...project,
    updatedAt: new Date().toISOString(),
    canvas: { ...project.canvas, width, height },
  }
}

/** Computes the clamped media seek timestamp for a video layer given its playback rate (G148). */
export function videoSeekTime(timelineTime: number, duration: number, playbackRate = 1): number {
  const rate = Number.isFinite(playbackRate) && playbackRate > 0 ? playbackRate : 1
  return Math.max(0, Math.min(duration, timelineTime * rate))
}
