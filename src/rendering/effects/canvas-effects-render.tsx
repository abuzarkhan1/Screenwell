import type { ReactNode } from 'react'
import { Circle, Ellipse, Group, Rect, Text as KonvaText } from 'react-konva'
import type { CanvasEffects, CanvasWatermark } from '../../schemas/project'

interface OverlayBoundsProps {
  width: number
  height: number
}

/**
 * Architectural light-blind shadows or ambient backdrop shapes rendered above the canvas
 * background and behind foreground layers (G108).
 */
export function SceneBackdropOverlay({
  scene,
  width,
  height,
}: OverlayBoundsProps & { scene?: CanvasEffects['scene'] }) {
  if (!scene || scene === 'none') return null

  if (scene === 'shadow') {
    const slatCount = 5
    const bandWidth = Math.max(width, height) * 1.4
    const step = bandWidth / slatCount
    return (
      <Group name="canvas-effect-scene" listening={false}>
        <Group x={width * 0.1} y={-height * 0.25} rotation={-26} opacity={0.14}>
          {Array.from({ length: slatCount }).map((_, index) => (
            <Rect
              key={`slat-${index}`}
              x={index * step}
              y={0}
              width={step * 0.45}
              height={bandWidth}
              fill="#0b1018"
              listening={false}
              perfectDrawEnabled={false}
            />
          ))}
        </Group>
      </Group>
    )
  }

  if (scene === 'window') {
    return (
      <Group name="canvas-effect-scene" listening={false} opacity={0.48}>
        <Rect x={width * 0.12} y={height * 0.08} width={width * 0.76} height={height * 0.74} cornerRadius={width * 0.025} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.28)" strokeWidth={Math.max(3, width * 0.008)} shadowColor="#09111b" shadowBlur={width * 0.06} shadowOpacity={0.24} />
        <Rect x={width * 0.49} y={height * 0.08} width={width * 0.018} height={height * 0.74} fill="rgba(255,255,255,0.3)" />
        <Rect x={width * 0.12} y={height * 0.43} width={width * 0.76} height={height * 0.018} fill="rgba(255,255,255,0.3)" />
      </Group>
    )
  }

  if (scene === 'studio') {
    return (
      <Group name="canvas-effect-scene" listening={false}>
        <Rect x={0} y={height * 0.72} width={width} height={height * 0.28} fillLinearGradientStartPoint={{ x: 0, y: height * 0.72 }} fillLinearGradientEndPoint={{ x: 0, y: height }} fillLinearGradientColorStops={[0, 'rgba(20,25,32,0.08)', 1, 'rgba(20,25,32,0.36)']} />
        <Circle x={width * 0.5} y={height * 0.91} radius={Math.min(width, height) * 0.34} scaleY={0.12} fill="rgba(12,16,22,0.28)" />
      </Group>
    )
  }

  if (scene === 'pedestal') {
    const pedestalWidth = width * 0.32
    const pedestalX = (width - pedestalWidth) / 2
    return (
      <Group name="canvas-effect-scene" listening={false}>
        <Circle x={width * 0.5} y={height * 0.84} radius={width * 0.22} scaleY={0.08} fill="rgba(12,16,22,0.22)" />
        <Rect x={pedestalX} y={height * 0.58} width={pedestalWidth} height={height * 0.26} fillLinearGradientStartPoint={{ x: pedestalX, y: 0 }} fillLinearGradientEndPoint={{ x: pedestalX + pedestalWidth, y: 0 }} fillLinearGradientColorStops={[0, '#d3d6d9', 0.5, '#f5f6f7', 1, '#b5bbc0']} />
        <Circle x={width * 0.5} y={height * 0.58} radius={pedestalWidth / 2} scaleY={0.13} fill="#f7f8f9" stroke="#c9cdd1" strokeWidth={Math.max(1, width * 0.002)} />
        <Rect x={pedestalX} y={height * 0.83} width={pedestalWidth} height={height * 0.035} fill="#b9bec3" />
      </Group>
    )
  }

  return (
    <Group name="canvas-effect-scene" listening={false}>
      <Circle
        x={width * 0.16}
        y={height * 0.22}
        radius={Math.min(width, height) * 0.26}
        fill="rgba(255, 255, 255, 0.12)"
        listening={false}
        perfectDrawEnabled={false}
      />
      <Rect
        x={width * 0.68}
        y={height * 0.56}
        width={width * 0.36}
        height={height * 0.52}
        cornerRadius={width * 0.18}
        rotation={-12}
        fill="rgba(255, 255, 255, 0.09)"
        listening={false}
        perfectDrawEnabled={false}
      />
    </Group>
  )
}

/**
 * Focal lighting / portrait mask overlay (G107) rendered via Konva nodes so exports clone it
 * identically.
 */
export function PortraitFocalOverlay({
  portrait,
  width,
  height,
}: OverlayBoundsProps & { portrait?: CanvasEffects['portrait'] }) {
  if (!portrait || portrait.preset === 'none' || portrait.strength <= 0) return null

  const cx = portrait.centerX * width
  const cy = portrait.centerY * height
  const strength = Math.max(0, Math.min(1, portrait.strength / 100))
  const sizeRatio = Math.max(0.1, Math.min(1.5, portrait.size / 100))
  const radius = Math.max(width, height) * sizeRatio * 0.65

  const outerColor =
    portrait.preset === 'cinema'
      ? `rgba(8, 10, 16, ${0.78 * strength})`
      : portrait.preset === 'prism'
        ? `rgba(42, 24, 92, ${0.56 * strength})`
        : portrait.preset === 'stage'
          ? `rgba(10, 12, 18, ${0.72 * strength})`
          : `rgba(14, 18, 26, ${0.52 * strength})`

  const innerHighlight =
    portrait.preset === 'spotlight' || portrait.preset === 'stage'
      ? `rgba(255, 248, 232, ${0.16 * strength})`
      : portrait.preset === 'prism'
        ? `rgba(160, 210, 255, ${0.14 * strength})`
        : 'rgba(255, 255, 255, 0)'

  const rx = portrait.shape === 'oval' ? radius * 0.78 : radius
  const ry = portrait.shape === 'oval' ? radius * 1.12 : radius

  return (
    <Group name="canvas-effect-portrait" listening={false}>
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fillRadialGradientStartPoint={{ x: cx, y: cy }}
        fillRadialGradientEndPoint={{ x: cx, y: cy }}
        fillRadialGradientStartRadius={radius * 0.22}
        fillRadialGradientEndRadius={Math.max(width, height) * 0.9}
        fillRadialGradientColorStops={[
          0,
          innerHighlight,
          0.42,
          'rgba(0, 0, 0, 0)',
          1,
          outerColor,
        ]}
        listening={false}
        perfectDrawEnabled={false}
      />
      {(portrait.shape === 'circle' || portrait.shape === 'oval') && (
        <Ellipse
          x={cx}
          y={cy}
          radiusX={rx}
          radiusY={ry}
          rotation={portrait.rotation}
          fill={innerHighlight}
          stroke={`rgba(255, 255, 255, ${0.16 * strength})`}
          strokeWidth={1.5}
          listening={false}
          perfectDrawEnabled={false}
        />
      )}
      {(portrait.shape === 'square' || portrait.shape === 'arch') && (
        <Rect
          x={cx}
          y={cy}
          width={rx * 1.4}
          height={ry * 1.4}
          offsetX={rx * 0.7}
          offsetY={ry * 0.7}
          rotation={portrait.rotation}
          cornerRadius={
            portrait.shape === 'arch'
              ? [rx * 0.7, rx * 0.7, 16, 16]
              : 24
          }
          stroke={`rgba(255, 255, 255, ${0.18 * strength})`}
          strokeWidth={1.5}
          listening={false}
          perfectDrawEnabled={false}
        />
      )}
    </Group>
  )
}

/**
 * Deterministic VFX layer (G106) covering scanline, glitch, light leak, particle, and glitter looks.
 */
export function VfxEffectOverlay({
  vfx,
  intensity = 50,
  noiseType,
  noiseIntensity = 0,
  grainTexture,
  width,
  height,
}: OverlayBoundsProps & {
  vfx?: CanvasEffects['vfx']
  intensity?: number
  noiseType?: CanvasEffects['noise']
  noiseIntensity?: number
  grainTexture: HTMLCanvasElement
}) {
  const nodes: ReactNode[] = []

  if (noiseType && noiseType !== 'none' && noiseIntensity > 0) {
    const scale = noiseType === 'fine' ? 0.55 : noiseType === 'color' ? 1.15 : 1
    nodes.push(
      <Rect
        key="noise-overlay"
        name="canvas-effect-noise"
        width={width}
        height={height}
        fillPatternImage={grainTexture as unknown as HTMLImageElement}
        fillPatternRepeat="repeat"
        fillPatternScaleX={scale}
        fillPatternScaleY={scale}
        globalCompositeOperation={noiseType === 'color' ? 'overlay' : 'soft-light'}
        opacity={Math.min(1, noiseIntensity / 100)}
        listening={false}
        perfectDrawEnabled={false}
      />,
    )
  }

  if (vfx && vfx !== 'none' && intensity > 0) {
    const alpha = Math.max(0.05, Math.min(1, intensity / 100))

    if (vfx === 'tv' || vfx === 'vhs' || vfx === 'vhs-glitch') {
      const lineStep = 6
      const lines = Math.min(180, Math.floor(height / lineStep))
      nodes.push(
        <Group key="vfx-scanlines" name="canvas-effect-vfx" opacity={0.22 * alpha} listening={false}>
          {Array.from({ length: lines }).map((_, idx) => (
            <Rect
              key={`scan-${idx}`}
              x={0}
              y={idx * lineStep}
              width={width}
              height={1.5}
              fill="#000000"
              listening={false}
              perfectDrawEnabled={false}
            />
          ))}
          {vfx !== 'tv' && (
            <>
              <Rect
                x={0}
                y={height * 0.28}
                width={width}
                height={Math.max(4, height * 0.015)}
                fill="rgba(86, 224, 255, 0.38)"
                listening={false}
              />
              <Rect
                x={0}
                y={height * 0.74}
                width={width}
                height={Math.max(3, height * 0.01)}
                fill="rgba(255, 72, 168, 0.34)"
                listening={false}
              />
            </>
          )}
          {vfx === 'vhs-glitch' && [0.16, 0.39, 0.62, 0.84].map((row, idx) => (
            <Group key={`vhs-dropout-${idx}`} x={idx % 2 === 0 ? width * 0.08 : width * 0.31} y={row * height}>
              <Rect width={width * (idx % 2 === 0 ? 0.58 : 0.46)} height={Math.max(2, height * 0.006)} fill="rgba(255,255,255,0.62)" />
              <Rect y={Math.max(3, height * 0.009)} width={width * 0.24} height={Math.max(2, height * 0.004)} fill="rgba(255,48,132,0.52)" />
              <Rect x={width * 0.26} y={Math.max(3, height * 0.009)} width={width * 0.18} height={Math.max(2, height * 0.004)} fill="rgba(64,220,255,0.48)" />
            </Group>
          ))}
        </Group>,
      )
    } else if (vfx === 'light-leak') {
      nodes.push(
        <Group key="vfx-leak" name="canvas-effect-vfx" opacity={0.68 * alpha} listening={false}>
          <Rect
            width={width}
            height={height}
            fillRadialGradientStartPoint={{ x: width * 0.08, y: height * 0.14 }}
            fillRadialGradientEndPoint={{ x: width * 0.08, y: height * 0.14 }}
            fillRadialGradientStartRadius={0}
            fillRadialGradientEndRadius={Math.max(width, height) * 0.75}
            fillRadialGradientColorStops={[
              0,
              'rgba(255, 146, 72, 0.68)',
              0.42,
              'rgba(255, 68, 128, 0.22)',
              1,
              'rgba(0, 0, 0, 0)',
            ]}
            globalCompositeOperation="screen"
            listening={false}
            perfectDrawEnabled={false}
          />
        </Group>,
      )
    } else if (vfx === 'tech-glitch') {
      nodes.push(
        <Group key="vfx-tech-glitch" name="canvas-effect-vfx" opacity={0.45 * alpha} listening={false}>
          {[0.18, 0.44, 0.67, 0.85].map((row, idx) => (
            <Rect
              key={`glitch-${idx}`}
              x={(idx % 2 === 0 ? 0.04 : 0.24) * width}
              y={row * height}
              width={(0.36 + idx * 0.09) * width}
              height={Math.max(4, height * 0.012)}
              fill={idx % 2 === 0 ? 'rgba(0, 232, 255, 0.55)' : 'rgba(255, 42, 133, 0.55)'}
              listening={false}
              perfectDrawEnabled={false}
            />
          ))}
        </Group>,
      )
    } else if (vfx === 'particles' || vfx === 'glitter') {
      const specks = 28
      const isGlitter = vfx === 'glitter'
      nodes.push(
        <Group key="vfx-particles" name="canvas-effect-vfx" opacity={(isGlitter ? 0.8 : 0.48) * alpha} listening={false}>
          {Array.from({ length: specks }).map((_, idx) => {
            // Deterministic quasi-random distribution inside artboard.
            const rx = ((idx * 37 + 19) % 97) / 97
            const ry = ((idx * 53 + 11) % 89) / 89
            const r = isGlitter ? 2 + (idx % 4) * 1.4 : 4 + (idx % 5) * 4
            return (
              <Circle
                key={`speck-${idx}`}
                x={rx * width}
                y={ry * height}
                radius={r}
                fill={idx % 3 === 0 ? '#ffffff' : isGlitter ? '#fde68a' : 'rgba(255,255,255,0.65)'}
                listening={false}
                perfectDrawEnabled={false}
              />
            )
          })}
        </Group>,
      )
    } else if (vfx === 'noise') {
      nodes.push(
        <Rect
          key="vfx-noise"
          name="canvas-effect-vfx"
          width={width}
          height={height}
          fillPatternImage={grainTexture as unknown as HTMLImageElement}
          fillPatternRepeat="repeat"
          fillPatternScaleX={0.36}
          fillPatternScaleY={0.36}
          globalCompositeOperation="overlay"
          opacity={0.8 * alpha}
          listening={false}
          perfectDrawEnabled={false}
        />,
      )
    }
  }

  return nodes.length > 0 ? <>{nodes}</> : null
}

/**
 * Live scene watermark object rendered in Konva so preview and all static/motion exports stay in sync (G109).
 */
export function CanvasWatermarkNode({
  watermark,
  width,
  height,
}: OverlayBoundsProps & { watermark?: CanvasWatermark }) {
  if (!watermark || !watermark.text.trim()) return null

  const fontSize = watermark.size
  const padX = Math.round(fontSize * 0.65)
  const padY = Math.round(fontSize * 0.35)
  const textWidth = Math.max(fontSize * 2, watermark.text.length * fontSize * 0.56)
  const boxWidth = textWidth + padX * 2
  const boxHeight = fontSize * 1.2 + padY * 2
  const inset = watermark.inset

  const x = watermark.corner.endsWith('right') ? Math.max(8, width - inset - boxWidth) : inset
  const y = watermark.corner.startsWith('bottom') ? Math.max(8, height - inset - boxHeight) : inset

  const lightTone = watermark.tone === 'light'
  const textColor = lightTone ? '#ffffff' : '#111827'
  const badgeFill =
    watermark.style === 'badge'
      ? (lightTone ? 'rgba(15, 23, 42, 0.68)' : 'rgba(255, 255, 255, 0.84)')
      : watermark.style === 'glass'
        ? (lightTone ? 'rgba(255, 255, 255, 0.18)' : 'rgba(17, 24, 39, 0.14)')
        : 'rgba(0, 0, 0, 0)'
  const badgeStroke =
    watermark.style === 'glass' || watermark.style === 'badge'
      ? (lightTone ? 'rgba(255, 255, 255, 0.28)' : 'rgba(17, 24, 39, 0.16)')
      : undefined

  return (
    <Group name="canvas-watermark" x={x} y={y} listening={false}>
      {(watermark.style === 'badge' || watermark.style === 'glass') && (
        <Rect
          width={boxWidth}
          height={boxHeight}
          cornerRadius={boxHeight / 2}
          fill={badgeFill}
          stroke={badgeStroke}
          strokeWidth={1}
          listening={false}
          perfectDrawEnabled={false}
        />
      )}
      <KonvaText
        x={0}
        y={0}
        width={boxWidth}
        height={boxHeight}
        text={watermark.text}
        fontFamily="Inter Variable, Inter, system-ui, sans-serif"
        fontSize={fontSize}
        fontStyle="600"
        fill={textColor}
        align="center"
        verticalAlign="middle"
        shadowColor={watermark.style === 'shadow' ? (lightTone ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.65)') : undefined}
        shadowBlur={watermark.style === 'shadow' ? 10 : 0}
        shadowOffsetY={watermark.style === 'shadow' ? 2 : 0}
        listening={false}
      />
    </Group>
  )
}
