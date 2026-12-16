import { DEFAULT_DEVICE_3D_SETTINGS } from '../../schemas/project'
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Arrow,
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text as KonvaText,
  Transformer,
} from "react-konva";
import Konva from "konva";
import {
  DEFAULT_CANVAS_EFFECTS,
  DEFAULT_IMAGE_ADJUSTMENTS,
  type DeviceLayer,
  type ImageLayer,
  type Layer as ProjectLayer,
  type Project,
  type ShapeLayer,
  type TextLayer,
  type VideoLayer,
} from "../../schemas/project";
import {
  fitCanvasToViewport,
  isIdentityPerspective,
  perspectiveCorners,
  planarTiltTransform,
  updateLayerTransform,
  videoSeekTime,
  type ScenePerspective,
} from "../../rendering/scene/geometry";
import {
  getKonvaGradientStops,
  getLinearGradientEndpoints,
  getRadialGradientGeometry,
} from "../../rendering/backgrounds/background-geometry";
import {
  DeviceFrame,
  DEVICE_REGISTRY,
  type DeviceId,
} from "../../rendering/devices";
import { getCoverCropRect } from "../../rendering/devices/crop-geometry";
import { fontStack, konvaFontStyle } from "../../rendering/fonts/font-library";
import {
  CanvasWatermarkNode,
  PortraitFocalOverlay,
  SceneBackdropOverlay,
  VfxEffectOverlay,
} from "../../rendering/effects/canvas-effects-render";

/** Reference frame: 958×719 artwork inside a 982×850 stage, i.e. 14px inner and 16px ring. */

/** Default angle for a device tilted from its inspector cell. */
const DEFAULT_PERSPECTIVE: ScenePerspective = {
  rotationX: 8,
  rotationY: -14,
  distance: 1.6,
};

/**
 * Frame materials for imported screenshots and video (G072). Fills sit behind the media; strokes
 * and the soft shadow come from the layer's own radius so a framed capture keeps its corners.
 */
const IMAGE_FRAME_FILLS: Record<string, string> = {
  light: "#ffffff",
  "glass-light": "rgba(255,255,255,0.42)",
  "glass-dark": "rgba(24,28,32,0.52)",
  "liquid-glass": "rgba(216,232,238,0.55)",
  "inset-light": "#f0f3f2",
  "inset-dark": "#1c2226",
  outline: "rgba(0,0,0,0)",
  border: "#f7f9f8",
  metal: "#c9ced2",
  bezel: "#141618",
};

const IMAGE_FRAME_STROKES: Record<string, string | undefined> = {
  light: "#e2e6e5",
  "glass-light": "rgba(255,255,255,0.72)",
  "glass-dark": "rgba(255,255,255,0.22)",
  "liquid-glass": "rgba(146,173,182,0.75)",
  "inset-light": "#d1d8d5",
  "inset-dark": "#0d1113",
  outline: "#5a6766",
  border: "#1f2a2e",
  metal: "#8c959c",
  bezel: "#000000",
};
import {
  createCanvasTexture,
  type CanvasTextureKind,
} from "../../rendering/effects/canvas-texture";
import { createFilmGrainTexture } from "../../rendering/effects/grain-texture";
import { sampleProjectAnimation } from "../../rendering/animation/keyframe-engine";
import type { AnimationPose } from "../../rendering/animation/keyframe-engine";
import { sampleTextClipUnits, type TextUnitSample } from "../../rendering/animation/clip-engine";
import type { ThreeDRendererStatus } from "../../rendering/three/ThreeDeviceFrame";
import { commitProject } from "../../state/history-store";
import { useEditorStore } from "../../state/editor-store";
import { useProjectStore } from "../../state/project-store";
import {
  seekVideoFrame,
  type LocalImageAsset,
  type LocalVideoAsset,
} from "../import/image-import";

const LazyThreeDeviceFrame = lazy(() =>
  import("../../rendering/three/ThreeDeviceFrame").then(
    ({ ThreeDeviceFrame }) => ({ default: ThreeDeviceFrame }),
  ),
);
const IMAGE_FILTERS = [
  Konva.Filters.Brighten,
  Konva.Filters.Contrast,
  Konva.Filters.HSL,
  Konva.Filters.Blur,
];
const MAX_PREVIEW_FILTER_CACHE_DIMENSION = 900;

interface EditorCanvasProps {
  project: Project;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  onSceneGroup: (group: Konva.Group | null) => void;
  /** Performance mode parks continuous effects so an older laptop keeps up (G177). */
  performance?: boolean;
}

interface ViewportSize {
  width: number;
  height: number;
}

interface SceneLayerProps {
  project: Project;
  timelineTime: number;
  layer: ProjectLayer;
  assets: ReturnType<typeof useEditorStore.getState>["assets"];
  spaceHeld: boolean;
  onSelect: (layerId: string) => void;
  onRegister: (layerId: string, node: Konva.Node | null) => void;
  onTransformEnd: (layerId: string, node: Konva.Node) => void;
  onTiltDrag: (layerId: string, rotationX: number, rotationY: number) => void;
  onRendererStatusChange: (status: ThreeDRendererStatus) => void;
  animationState?: AnimationPose;
  performance?: boolean;
}

function getDeviceSceneSize(layer: DeviceLayer): {
  width: number;
  height: number;
  rotation: number;
} {
  const device = DEVICE_REGISTRY[layer.deviceId];
  const supportsLandscape =
    device.category === "phone" || device.category === "tablet";
  const rotateDevice = supportsLandscape && layer.orientation === "landscape";
  return rotateDevice
    ? { width: device.height, height: device.width, rotation: 90 }
    : { width: device.width, height: device.height, rotation: 0 };
}

interface SceneNodeCommon {
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  opacity: number;
  draggable: boolean;
  onClick: (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onTap: (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => void;
  onDragStart: () => void;
  onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (event: Konva.KonvaEventObject<Event>) => void;
  ref: (node: Konva.Node | null) => void;
}

function measureTextTokenWidths(
  tokens: TextUnitSample[],
  fontCss: string,
  letterSpacing: number,
): number[] {
  if (typeof document === "undefined") {
    return tokens.map((token) => token.text.length * 10);
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return tokens.map((token) => token.text.length * 10);
  ctx.font = fontCss;
  return tokens.map((token) => {
    const base = ctx.measureText(token.text).width;
    const extra = Math.max(0, token.text.length - 1) * letterSpacing;
    return base + extra;
  });
}

function TextSceneLayer({
  layer,
  common,
  unitSamples,
}: {
  layer: TextLayer;
  common: SceneNodeCommon;
  unitSamples: TextUnitSample[] | null;
}) {
  const stack = fontStack(layer.fontFamily);
  const konvaStyle = konvaFontStyle(layer.fontWeight, layer.fontStyle === "italic");

  if (!unitSamples || unitSamples.length === 0) {
    return (
      <KonvaText
        key={layer.id}
        {...common}
        name={`scene-layer-${layer.id}`}
        text={layer.text}
        width={layer.width}
        height={layer.height}
        offsetX={layer.width / 2}
        offsetY={layer.height / 2}
        fontFamily={stack}
        fontSize={layer.fontSize}
        fontStyle={konvaStyle}
        letterSpacing={layer.letterSpacing ?? 0}
        lineHeight={layer.lineHeight}
        align={layer.align}
        verticalAlign="middle"
        fill={layer.color}
        wrap="word"
      />
    );
  }

  const fontCss = `${layer.fontStyle === "italic" ? "italic " : ""}${typeof layer.fontWeight === "number" ? layer.fontWeight : layer.fontWeight === "bold" ? 700 : 400} ${layer.fontSize}px ${stack}`;
  const widths = measureTextTokenWidths(unitSamples, fontCss, layer.letterSpacing ?? 0);
  const lineHeightPx = layer.fontSize * layer.lineHeight;
  const lineCount = Math.max(1, (unitSamples.at(-1)?.lineIndex ?? 0) + 1);
  const totalHeight = lineCount * lineHeightPx;
  const startY = (layer.height - totalHeight) / 2;

  const lineWidths = new Map<number, number>();
  unitSamples.forEach((token, idx) => {
    lineWidths.set(token.lineIndex, (lineWidths.get(token.lineIndex) ?? 0) + (widths[idx] ?? 0));
  });

  const lineCursor = new Map<number, number>();
  const positioned = unitSamples.map((token, idx) => {
    const w = widths[idx] ?? 0;
    const lineW = lineWidths.get(token.lineIndex) ?? 0;
    const lineX = layer.align === "center"
      ? (layer.width - lineW) / 2
      : layer.align === "right"
        ? layer.width - lineW
        : 0;
    const cursor = lineCursor.get(token.lineIndex) ?? 0;
    lineCursor.set(token.lineIndex, cursor + w);
    return {
      token,
      w,
      x: lineX + cursor + w / 2,
      y: startY + token.lineIndex * lineHeightPx + lineHeightPx / 2,
    };
  });

  return (
    <Group
      key={layer.id}
      x={layer.transform.x}
      y={layer.transform.y}
      scaleX={layer.transform.scaleX}
      scaleY={layer.transform.scaleY}
      rotation={layer.transform.rotation}
      draggable={common.draggable}
      onClick={common.onClick}
      onTap={common.onTap}
      onDragStart={common.onDragStart}
      onDragEnd={common.onDragEnd}
      onTransformEnd={common.onTransformEnd}
      ref={common.ref}
      name={`scene-layer-${layer.id}`}
      offsetX={layer.width / 2}
      offsetY={layer.height / 2}
    >
      {positioned.map(({ token, w, x, y }, index) => (
        <KonvaText
          key={`${layer.id}-unit-${index}`}
          text={token.text}
          x={x + token.sample.offsetX}
          y={y + token.sample.offsetY}
          width={Math.max(1, w + 4)}
          height={lineHeightPx}
          offsetX={Math.max(1, w + 4) / 2}
          offsetY={lineHeightPx / 2}
          scaleX={token.sample.scale}
          scaleY={token.sample.scale}
          rotation={token.sample.rotation}
          opacity={token.sample.opacity}
          fontFamily={stack}
          fontSize={layer.fontSize}
          fontStyle={konvaStyle}
          letterSpacing={layer.letterSpacing ?? 0}
          lineHeight={layer.lineHeight}
          align="center"
          verticalAlign="middle"
          fill={layer.color}
          listening={false}
        />
      ))}
    </Group>
  );
}

function ShapeSceneLayer({
  layer,
  common,
}: {
  layer: ShapeLayer;
  common: SceneNodeCommon;
}) {
  const fill = layer.fill === "transparent" ? undefined : layer.fill;
  const stroke = layer.strokeWidth > 0 ? layer.stroke : undefined;
  const shared = {
    key: layer.id,
    ...common,
    name: `scene-layer-${layer.id}`,
    opacity: layer.opacity * common.opacity,
    fill,
    stroke,
    strokeWidth: layer.strokeWidth,
    lineCap: "round" as const,
    lineJoin: "round" as const,
  };

  if (layer.kind === "ellipse") {
    return (
      <Ellipse
        {...shared}
        radiusX={layer.width / 2}
        radiusY={layer.height / 2}
      />
    );
  }
  if (layer.kind === "line") {
    return (
      <Line
        {...shared}
        points={[
          -layer.width / 2,
          -layer.height / 2,
          layer.width / 2,
          layer.height / 2,
        ]}
        hitStrokeWidth={Math.max(12, layer.strokeWidth)}
      />
    );
  }
  if (layer.kind === "arrow") {
    return (
      <Arrow
        {...shared}
        fill={stroke ?? layer.fill}
        points={[
          -layer.width / 2,
          -layer.height / 2,
          layer.width / 2,
          layer.height / 2,
        ]}
        pointerLength={Math.max(8, Math.min(32, layer.width * 0.06))}
        pointerWidth={Math.max(8, Math.min(32, layer.width * 0.06))}
        hitStrokeWidth={Math.max(12, layer.strokeWidth)}
      />
    );
  }
  if (layer.kind === "callout") {
    const tailWidth = Math.max(18, Math.min(72, layer.width * 0.16));
    const tailHeight = Math.max(12, Math.min(48, layer.height * 0.2));
    const tailLeft = -layer.width * 0.2;
    const corner = Math.min(layer.cornerRadius, layer.width / 2, layer.height / 2);
    return (
      <Group
        key={layer.id}
        name={`scene-layer-${layer.id}`}
        x={common.x}
        y={common.y}
        scaleX={common.scaleX}
        scaleY={common.scaleY}
        rotation={common.rotation}
        opacity={layer.opacity * common.opacity}
        draggable={common.draggable}
        onClick={common.onClick}
        onTap={common.onTap}
        onDragStart={common.onDragStart}
        onDragEnd={common.onDragEnd}
        onTransformEnd={common.onTransformEnd}
        ref={common.ref}
      >
        <Line
          points={[
            tailLeft,
            layer.height / 2 - 1,
            tailLeft + tailWidth / 2,
            layer.height / 2 + tailHeight,
            tailLeft + tailWidth,
            layer.height / 2 - 1,
          ]}
          closed
          fill={fill}
          stroke={stroke}
          strokeWidth={layer.strokeWidth}
          lineJoin="round"
          lineCap="round"
        />
        <Rect
          x={-layer.width / 2}
          y={-layer.height / 2}
          width={layer.width}
          height={layer.height}
          cornerRadius={corner}
          fill={fill}
          stroke={stroke}
          strokeWidth={layer.strokeWidth}
          lineJoin="round"
        />
      </Group>
    );
  }
  return (
    <Rect
      {...shared}
      width={layer.width}
      height={layer.height}
      offsetX={layer.width / 2}
      offsetY={layer.height / 2}
      cornerRadius={layer.cornerRadius}
    />
  );
}

function VideoSceneLayer({
  layer,
  asset,
  common,
}: {
  layer: VideoLayer;
  asset: LocalVideoAsset;
  common: SceneNodeCommon;
}) {
  const nodeRef = useRef<Konva.Image>(null);
  const timelineTime = useEditorStore((state) => state.timelineTime);
  const timelinePlaying = useEditorStore((state) => state.timelinePlaying);
  const timeRef = useRef(timelineTime);
  timeRef.current = timelineTime;

  useEffect(() => {
    const video = asset.video;
    let stopped = false;
    let animationFrame = 0;
    let videoFrame = 0;
    const draw = () => {
      if (!stopped) nodeRef.current?.getLayer()?.batchDraw();
    };
    const scheduleDraw = () => {
      if (stopped) return;
      draw();
      if (typeof video.requestVideoFrameCallback === "function") {
        videoFrame = video.requestVideoFrameCallback(scheduleDraw);
      } else {
        animationFrame = window.requestAnimationFrame(scheduleDraw);
      }
    };

    if (timelinePlaying) {
      const startPlayback = async () => {
        const rate = layer.playbackRate ?? 1;
        video.playbackRate = rate;
        const target = videoSeekTime(timeRef.current, layer.duration, rate);
        if (Math.abs(video.currentTime - target) > 0.15)
          await seekVideoFrame(video, target).catch(() => undefined);
        if (stopped) return;
        await video.play().catch(() => undefined);
        scheduleDraw();
      };
      void startPlayback();
    } else {
      video.pause();
    }

    return () => {
      stopped = true;
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      if (videoFrame && typeof video.cancelVideoFrameCallback === "function")
        video.cancelVideoFrameCallback(videoFrame);
      if (!timelinePlaying) video.pause();
    };
  }, [asset, layer.duration, layer.playbackRate, timelinePlaying]);

  useEffect(() => {
    if (timelinePlaying) return;
    const video = asset.video;
    const target = videoSeekTime(timelineTime, layer.duration, layer.playbackRate);
    void seekVideoFrame(video, target)
      .then(() => nodeRef.current?.getLayer()?.batchDraw())
      .catch(() => undefined);
  }, [asset, layer.duration, layer.playbackRate, timelinePlaying, timelineTime]);

  return (
    <KonvaImage
      {...common}
      ref={(node) => {
        nodeRef.current = node;
        common.ref(node);
      }}
      name={`scene-layer-${layer.id}`}
      image={asset.video}
      width={layer.width}
      height={layer.height}
      offsetX={layer.width / 2}
      offsetY={layer.height / 2}
      shadowColor={layer.shadow.color}
      shadowBlur={layer.shadow.blur}
      shadowOffsetX={layer.shadow.offsetX}
      shadowOffsetY={layer.shadow.offsetY}
      shadowOpacity={layer.shadow.opacity}
    />
  );
}

function ImageSceneLayer({
  layer,
  asset,
  common,
}: {
  layer: ImageLayer;
  asset: LocalImageAsset;
  common: SceneNodeCommon;
}) {
  const nodeRef = useRef<Konva.Image>(null);
  const adjustments = { ...DEFAULT_IMAGE_ADJUSTMENTS, ...layer.adjustments };
  const { blur, brightness, contrast, saturation } = adjustments;
  const hasAdjustments =
    blur !== 0 || brightness !== 0 || contrast !== 0 || saturation !== 0;
  const cachePixelRatio = Math.min(
    1,
    MAX_PREVIEW_FILTER_CACHE_DIMENSION / Math.max(asset.width, asset.height),
  );

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    node.setAttr("screenwellBlur", blur);
    node.blurRadius(blur * cachePixelRatio);
    node.clearCache();
    if (hasAdjustments)
      node.cache({ pixelRatio: cachePixelRatio, hitCanvasPixelRatio: 1 });
    node.getLayer()?.batchDraw();
  }, [
    asset.image,
    blur,
    brightness,
    cachePixelRatio,
    contrast,
    hasAdjustments,
    saturation,
  ]);

  const frameStyle = layer.frameStyle ?? "none";
  const hasFrame = frameStyle !== "none";
  const framePad = frameStyle === "inset-light" || frameStyle === "inset-dark" || frameStyle === "bezel" || frameStyle === "metal" || frameStyle === "border" ? 18 : 12;
  const isGlass = frameStyle === "glass-light" || frameStyle === "glass-dark" || frameStyle === "liquid-glass";
  const tilt = planarTiltTransform(layer.perspective);
  const tiltedScaleX = common.scaleX * tilt.scaleX;
  const tiltedScaleY = common.scaleY * tilt.scaleY;

  return (
    <Group key={layer.id}>
      {hasFrame && (
        <Rect
          x={common.x}
          y={common.y}
          width={asset.width + framePad * 2}
          height={asset.height + framePad * 2}
          offsetX={(asset.width + framePad * 2) / 2}
          offsetY={(asset.height + framePad * 2) / 2}
          scaleX={tiltedScaleX}
          scaleY={tiltedScaleY}
          skewX={tilt.skewX}
          skewY={tilt.skewY}
          rotation={common.rotation}
          opacity={common.opacity}
          cornerRadius={layer.radius + framePad * 0.5}
          fill={IMAGE_FRAME_FILLS[frameStyle] ?? "rgba(0,0,0,0)"}
          stroke={IMAGE_FRAME_STROKES[frameStyle] ?? undefined}
          strokeWidth={frameStyle === "border" || frameStyle === "outline" ? 3 : 1.5}
          shadowColor={layer.shadow.color}
          shadowBlur={layer.shadow.blur}
          shadowOffsetX={layer.shadow.offsetX}
          shadowOffsetY={layer.shadow.offsetY}
          shadowOpacity={layer.shadow.opacity}
          listening={false}
        />
      )}
      <KonvaImage
        {...common}
        scaleX={tiltedScaleX}
        scaleY={tiltedScaleY}
        skewX={tilt.skewX}
        skewY={tilt.skewY}
        ref={(node) => {
          nodeRef.current = node;
          common.ref(node);
        }}
        name={`scene-layer-${layer.id}`}
        image={asset.image}
        width={asset.width}
        height={asset.height}
        offsetX={asset.width / 2}
        offsetY={asset.height / 2}
        cornerRadius={layer.radius}
        shadowColor={layer.shadow.color}
        shadowBlur={hasFrame ? 0 : layer.shadow.blur}
        shadowOffsetX={hasFrame ? 0 : layer.shadow.offsetX}
        shadowOffsetY={hasFrame ? 0 : layer.shadow.offsetY}
        shadowOpacity={hasFrame ? 0 : layer.shadow.opacity}
        filters={hasAdjustments ? IMAGE_FILTERS : []}
        brightness={brightness}
        contrast={contrast}
        saturation={saturation}
        hue={0}
        luminance={0}
        blurRadius={blur * cachePixelRatio}
      />
      {hasFrame && isGlass && (
        <Rect
          x={common.x}
          y={common.y}
          width={asset.width}
          height={asset.height}
          offsetX={asset.width / 2}
          offsetY={asset.height / 2}
          scaleX={tiltedScaleX}
          scaleY={tiltedScaleY}
          skewX={tilt.skewX}
          skewY={tilt.skewY}
          rotation={common.rotation}
          opacity={common.opacity}
          cornerRadius={layer.radius}
          fillLinearGradientStartPoint={{ x: 0, y: 0 }}
          fillLinearGradientEndPoint={{ x: asset.width, y: asset.height }}
          fillLinearGradientColorStops={[
            0,
            "rgba(255,255,255,0.22)",
            0.32,
            "rgba(255,255,255,0.04)",
            1,
            "rgba(255,255,255,0)",
          ]}
          stroke={IMAGE_FRAME_STROKES[frameStyle]}
          strokeWidth={1}
          listening={false}
        />
      )}
    </Group>
  );
}

function SceneLayer({
  project,
  timelineTime,
  layer,
  assets,
  spaceHeld,
  onSelect,
  onRegister,
  onTransformEnd,
  onTiltDrag,
  onRendererStatusChange,
  animationState,
}: SceneLayerProps) {
  if (!layer.visible) return null;

  const transform = animationState?.transform ?? layer.transform;
  const draggable = !layer.locked && !spaceHeld && !animationState;
  const common = {
    x: transform.x,
    y: transform.y,
    scaleX: transform.scaleX,
    scaleY: transform.scaleY,
    rotation: transform.rotation,
    opacity: animationState?.opacity ?? 1,
    draggable,
    onClick: (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      event.cancelBubble = true;
      onSelect(layer.id);
    },
    onTap: (event: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      event.cancelBubble = true;
      onSelect(layer.id);
    },
    onDragStart: () => onSelect(layer.id),
    onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) => {
      // A plain drag tilts media; Shift-drag keeps the layer movement gesture.
      if ((layer.type === "image" || (layer.type === "device" && layer.renderMode === "3d")) && !event.evt.shiftKey) {
        const pose = layer.type === "image"
          ? layer.perspective ?? { rotationX: 0, rotationY: 0 }
          : layer.render3d ?? { rotationX: 0, rotationY: 0 };
        const dx = event.target.x() - layer.transform.x;
        const dy = event.target.y() - layer.transform.y;
        event.target.position({ x: layer.transform.x, y: layer.transform.y });
        const clamp = (value: number) => Math.max(-55, Math.min(55, value));
        onTiltDrag(
          layer.id,
          clamp(pose.rotationX - dy * 0.35),
          clamp(pose.rotationY + dx * 0.35),
        );
        return;
      }
      onTransformEnd(layer.id, event.target);
    },
    onTransformEnd: (event: Konva.KonvaEventObject<Event>) =>
      onTransformEnd(layer.id, event.target),
    ref: (node: Konva.Node | null) => onRegister(layer.id, node),
  };

  if (layer.type === "text") {
    const unitSamples = sampleTextClipUnits(project, layer, timelineTime);
    return <TextSceneLayer layer={layer} common={common} unitSamples={unitSamples} />;
  }

  if (layer.type === "shape") {
    return <ShapeSceneLayer layer={layer} common={common} />;
  }

  if (layer.type === "video") {
    const videoAsset = assets[layer.assetId];
    return videoAsset?.kind === "video" ? (
      <VideoSceneLayer layer={layer} asset={videoAsset} common={common} />
    ) : null;
  }

  const imageLayer = layer.type === "image" ? layer : null;
  const deviceLayer = layer.type === "device" ? layer : null;
  const assetId = imageLayer?.assetId ?? deviceLayer?.screen.assetId;
  const asset = assetId ? assets[assetId] : undefined;
  // Video assets carry their own element; a still layer never borrows one.
  const stillAsset = asset && asset.kind !== "video" ? asset : undefined;
  if (imageLayer) {
    if (!stillAsset) return null;
    return (
      <ImageSceneLayer
        layer={imageLayer}
        asset={stillAsset}
        common={common}
      />
    );
  }

  const dimensions = getDeviceSceneSize(deviceLayer!);
  const device = DEVICE_REGISTRY[deviceLayer!.deviceId];
  const screen = deviceLayer!.screen;
  const frameSize = dimensions.rotation ? { width: device.height, height: device.width } : { width: device.width, height: device.height };
  // Keyframe cameras win; otherwise the device keeps its own stored angle (2D devices only).
  const camera = animationState?.camera;
  const perspective: ScenePerspective | null = camera
    ? { rotationX: camera.rotationX, rotationY: camera.rotationY, distance: deviceLayer!.cameraDistance ?? 1.6 }
    : deviceLayer!.perspective ?? (deviceLayer!.cameraDistance ? { ...DEFAULT_PERSPECTIVE, distance: deviceLayer!.cameraDistance } : null);
  const projection = perspective && !isIdentityPerspective(perspective) ? perspective : null;
  const usable = stillAsset;

  return (
    <Group
      key={layer.id}
      {...common}
      name={`scene-layer-${layer.id}`}
      offsetX={dimensions.width / 2}
      offsetY={dimensions.height / 2}
    >
      <Group
        x={dimensions.rotation ? device.height : 0}
        y={0}
        rotation={dimensions.rotation}
        {...(projection ? { perspective: perspectiveCorners(projection, frameSize.width, frameSize.height) } : {})}
      >
        <DeviceFrame
          deviceId={deviceLayer!.deviceId as DeviceId}
          image={usable ? usable.image : null}
          style={deviceLayer!.style}
          finish={deviceLayer!.finish}
          watchBand={deviceLayer!.watchBand}
          displayOnly={deviceLayer!.displayOnly}
          chrome={deviceLayer!.chrome}
          crop={screen.crop}
          shadow={deviceLayer!.shadow}
          projected={Boolean(projection)}
        />
      </Group>
      {deviceLayer!.renderMode === "3d" && usable ? (
        <Suspense fallback={null}>
          <LazyThreeDeviceFrame
            layer={deviceLayer!}
            camera={animationState?.camera}
            image={usable.image}
            width={dimensions.width}
            height={dimensions.height}
            onStatusChange={onRendererStatusChange}
          />
        </Suspense>
      ) : null}
    </Group>
  );
}

export function EditorCanvas({
  project,
  zoom,
  pan,
  onPanChange,
  onSceneGroup,
  performance = false,
}: EditorCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const sceneGroupRef = useRef<Konva.Group>(null);
  const layerRefs = useRef<Record<string, Konva.Node | null>>({});
  const panStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    x: number;
    y: number;
  } | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>({
    width: 0,
    height: 0,
  });
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [grainTexture] = useState(() => createFilmGrainTexture());
  const [canvasTextures] = useState<
    Record<CanvasTextureKind, HTMLCanvasElement>
  >(() => ({
    paper: createCanvasTexture("paper"),
    linen: createCanvasTexture("linen"),
  }));
  const assets = useEditorStore((state) => state.assets);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const timelineTime = useEditorStore((state) => state.timelineTime);
  const timelinePlaying = useEditorStore((state) => state.timelinePlaying);
  const setThreeDRendererStatus = useEditorStore(
    (state) => state.setThreeDRendererStatus,
  );
  const animationStates = useMemo(
    () => sampleProjectAnimation(project, timelineTime),
    [project, timelineTime],
  );
  const selectedLayerAnimated =
    Boolean(
      project.timeline?.tracks.some((track) => track.layerId === selectedLayerId),
    ) || (project.timeline?.clips ?? []).some((clip) => clip.layerId === selectedLayerId);

  // A seek should be paintable immediately (deterministic frame reads); playback keeps its own loop.
  useLayoutEffect(() => {
    if (timelinePlaying) return;
    sceneGroupRef.current
      ?.getStage()
      ?.getLayers()
      .forEach((layer) => layer.draw());
  }, [animationStates, timelinePlaying, timelineTime]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setViewport({ width: rect.width, height: rect.height });
    });
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      const target = event.target;
      // Space types; only hold-to-pan when no field owns the key.
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest(
            'input, textarea, select, [role="textbox"], [contenteditable="true"]',
          ))
      )
        return;
      event.preventDefault();
      setSpaceHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    const onWindowBlur = () => {
      setSpaceHeld(false);
      setPanning(false);
      panStartRef.current = null;
    };
    const onPointerUp = () => {
      panStartRef.current = null;
      setPanning(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("mouseup", onPointerUp);
    window.addEventListener("touchend", onPointerUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("mouseup", onPointerUp);
      window.removeEventListener("touchend", onPointerUp);
    };
  }, []);

  useEffect(() => {
    const group = sceneGroupRef.current;
    onSceneGroup(group);
    return () => onSceneGroup(null);
  }, [onSceneGroup, viewport]);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const selectedNode =
      selectedLayerId && !selectedLayerAnimated
        ? layerRefs.current[selectedLayerId]
        : null;
    transformerRef.current?.nodes(selectedNode ? [selectedNode] : []);
    transformer.getLayer()?.batchDraw();
  }, [
    assets,
    project.layers,
    project.timeline,
    selectedLayerAnimated,
    selectedLayerId,
    timelineTime,
    viewport,
  ]);

  const viewportTransform = useMemo(() => {
    if (!viewport.width || !viewport.height) return { x: 0, y: 0, scale: 1 };
    const fitted = fitCanvasToViewport(
      project.canvas.width,
      project.canvas.height,
      viewport.width,
      viewport.height,
      0,
    );
    const scale = fitted.scale * zoom;
    return {
      x: (viewport.width - project.canvas.width * scale) / 2 + pan.x,
      y: (viewport.height - project.canvas.height * scale) / 2 + pan.y,
      scale,
    };
  }, [
    pan.x,
    pan.y,
    project.canvas.height,
    project.canvas.width,
    viewport.height,
    viewport.width,
    zoom,
  ]);

  const background = project.canvas.background;
  const effects = project.effects ?? DEFAULT_CANVAS_EFFECTS;
  const activeTexture = effects.texture ?? "none";
  const gradient =
    background.type === "linear"
      ? getLinearGradientEndpoints(
          project.canvas.width,
          project.canvas.height,
          background.angle,
        )
      : null;
  const radialGradient =
    background.type === "radial"
      ? getRadialGradientGeometry(
          project.canvas.width,
          project.canvas.height,
          background,
        )
      : null;
  const gradientStops =
    background.type === "linear" || background.type === "radial"
      ? getKonvaGradientStops(background)
      : undefined;
  const backgroundAsset =
    background.type === "image" ? assets[background.assetId] : undefined;
  const backgroundCrop = backgroundAsset
    ? getCoverCropRect(
        backgroundAsset.width,
        backgroundAsset.height,
        project.canvas.width,
        project.canvas.height,
      )
    : null;

  const handleStagePointerDown = (
    event: Konva.KonvaEventObject<MouseEvent>,
  ) => {
    const nativeEvent = event.evt;
    if (spaceHeld || nativeEvent.button === 1) {
      nativeEvent.preventDefault();
      panStartRef.current = {
        pointerX: nativeEvent.clientX,
        pointerY: nativeEvent.clientY,
        x: pan.x,
        y: pan.y,
      };
      setPanning(true);
      return;
    }
    if (
      event.target === event.target.getStage() ||
      event.target.name() === "artboard-background"
    )
      selectLayer(null);
  };

  const handleStagePointerMove = (
    event: Konva.KonvaEventObject<MouseEvent>,
  ) => {
    const start = panStartRef.current;
    if (!start) return;
    onPanChange({
      x: start.x + event.evt.clientX - start.pointerX,
      y: start.y + event.evt.clientY - start.pointerY,
    });
  };

  const onLayerTiltDrag = (layerId: string, rotationX: number, rotationY: number) => {
    const current = useProjectStore.getState().project;
    const layer = current.layers.find((item) => item.id === layerId);
    if (!layer) return;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((item) => {
        if (item.id !== layerId) return item;
        // G040 — a dragged plane keeps its tilt in `perspective`, whatever the layer type.
        if (item.type === "image") {
          return {
            ...item,
            perspective: {
              ...(item.perspective ?? { rotationX: 0, rotationY: 0, distance: 1 }),
              rotationX,
              rotationY,
            },
          };
        }
        if (item.type !== "device") return item;
        return {
          ...item,
          renderMode: "3d",
          render3d: {
            ...(item.render3d ?? DEFAULT_DEVICE_3D_SETTINGS),
            rotationX,
            rotationY,
          },
        };
      }),
    });
  };

  const onLayerTransformEnd = (layerId: string, node: Konva.Node) => {
    const current = useProjectStore.getState().project;
    commitProject(
      updateLayerTransform(current, layerId, {
        x: node.x(),
        y: node.y(),
        scaleX: Math.max(0.02, Math.min(8, node.scaleX())),
        scaleY: Math.max(0.02, Math.min(8, node.scaleY())),
        rotation: Math.max(-360, Math.min(360, node.rotation())),
      }),
    );
  };

  const registerLayer = (layerId: string, node: Konva.Node | null) => {
    layerRefs.current[layerId] = node;
  };

  return (
    <div
      ref={hostRef}
      className={`canvas-viewport${spaceHeld || panning ? " is-pannable" : ""}${panning ? " is-panning" : ""}${background.type === "transparent" ? " is-transparent-preview" : ""}`}
      role="application"
      tabIndex={0}
      aria-label="Image editing canvas. Hold Space and drag to pan."
      data-testid="canvas-viewport"
      onContextMenu={(event) => event.preventDefault()}
    >
      {viewport.width > 0 && viewport.height > 0 && (
        <Stage
          width={viewport.width}
          height={viewport.height}
          onMouseDown={handleStagePointerDown}
          onTouchStart={(event) => {
            if (event.target === event.target.getStage()) selectLayer(null);
          }}
          onMouseMove={handleStagePointerMove}
          onMouseUp={() => setPanning(false)}
          onMouseLeave={() => {
            if (!spaceHeld) setPanning(false);
          }}
          onTouchEnd={() => setPanning(false)}
        >
          <Layer>
            <Group
              x={viewportTransform.x}
              y={viewportTransform.y}
              scaleX={viewportTransform.scale}
              scaleY={viewportTransform.scale}
              clipFunc={(ctx) => {
                const width = project.canvas.width;
                const height = project.canvas.height;
                // Keep the inner artboard radius at 14 screen pixels while the outer
                // viewport supplies the 16px frame corner (G022–G023).
                const radius = Math.min(width, height, 14 / Math.max(0.001, viewportTransform.scale));
                ctx.beginPath();
                ctx.moveTo(radius, 0);
                ctx.lineTo(width - radius, 0);
                ctx.quadraticCurveTo(width, 0, width, radius);
                ctx.lineTo(width, height - radius);
                ctx.quadraticCurveTo(width, height, width - radius, height);
                ctx.lineTo(radius, height);
                ctx.quadraticCurveTo(0, height, 0, height - radius);
                ctx.lineTo(0, radius);
                ctx.quadraticCurveTo(0, 0, radius, 0);
                ctx.closePath();
              }}
            >
            <Group
              ref={(node) => {
                sceneGroupRef.current = node;
                onSceneGroup(node);
              }}
              clipX={0}
              clipY={0}
              clipWidth={project.canvas.width}
              clipHeight={project.canvas.height}
            >
              <Rect
                name="artboard-background"
                width={project.canvas.width}
                height={project.canvas.height}
                fill={
                  background.type === "solid"
                    ? background.color
                    : background.type === "transparent" ||
                        background.type === "image"
                      ? "#ffffff"
                      : undefined
                }
                opacity={
                  background.type === "transparent" ||
                  background.type === "image"
                    ? 0
                    : 1
                }
                fillLinearGradientStartPoint={
                  gradient
                    ? { x: gradient.startX, y: gradient.startY }
                    : undefined
                }
                fillLinearGradientEndPoint={
                  gradient ? { x: gradient.endX, y: gradient.endY } : undefined
                }
                fillLinearGradientColorStops={
                  background.type === "linear" ? gradientStops : undefined
                }
                fillRadialGradientStartPoint={
                  radialGradient
                    ? { x: radialGradient.centerX, y: radialGradient.centerY }
                    : undefined
                }
                fillRadialGradientEndPoint={
                  radialGradient
                    ? { x: radialGradient.centerX, y: radialGradient.centerY }
                    : undefined
                }
                fillRadialGradientStartRadius={radialGradient ? 0 : undefined}
                fillRadialGradientEndRadius={radialGradient?.radius}
                fillRadialGradientColorStops={
                  background.type === "radial" ? gradientStops : undefined
                }
                shadowColor="#203038"
                shadowBlur={30}
                shadowOffsetY={12}
                shadowOpacity={0.12}
                stroke="#d0d9d7"
                strokeWidth={1 / viewportTransform.scale}
              />
              {backgroundAsset && backgroundCrop && (
                <KonvaImage
                  name="artboard-background-image"
                  image={backgroundAsset.image}
                  x={0}
                  y={0}
                  width={project.canvas.width}
                  height={project.canvas.height}
                  crop={backgroundCrop}
                  listening={false}
                />
              )}
              {activeTexture !== "none" && (
                <Rect
                  name="canvas-background-texture"
                  width={project.canvas.width}
                  height={project.canvas.height}
                  fillPatternImage={
                    canvasTextures[activeTexture] as unknown as HTMLImageElement
                  }
                  fillPatternRepeat="repeat"
                  globalCompositeOperation="soft-light"
                  opacity={
                    (effects.textureIntensity ??
                      DEFAULT_CANVAS_EFFECTS.textureIntensity ??
                      0) / 100
                  }
                  listening={false}
                  perfectDrawEnabled={false}
                />
              )}
              {!performance && (
                <SceneBackdropOverlay
                  scene={effects.scene}
                  width={project.canvas.width}
                  height={project.canvas.height}
                />
              )}
              {project.layers.map((layer) => (
                <SceneLayer
                  key={layer.id}
                  project={project}
                  timelineTime={timelineTime}
                  layer={layer}
                  assets={assets}
                  spaceHeld={spaceHeld}
                  onSelect={selectLayer}
                  onRegister={registerLayer}
                  onTransformEnd={onLayerTransformEnd}
                  onTiltDrag={onLayerTiltDrag}
                  onRendererStatusChange={setThreeDRendererStatus}
                  animationState={animationStates.get(layer.id)}
                />
              ))}
              {!performance && (
                <>
                  <VfxEffectOverlay
                    vfx={effects.vfx}
                    intensity={effects.vfxIntensity ?? 50}
                    noiseType={effects.noise}
                    noiseIntensity={effects.noiseIntensity ?? 0}
                    grainTexture={grainTexture}
                    width={project.canvas.width}
                    height={project.canvas.height}
                  />
                  <PortraitFocalOverlay
                    portrait={effects.portrait}
                    width={project.canvas.width}
                    height={project.canvas.height}
                  />
                </>
              )}
              <CanvasWatermarkNode
                watermark={project.watermark}
                width={project.canvas.width}
                height={project.canvas.height}
              />
              {/* Continuous textures are the first thing performance mode parks (G177). */}
              {!performance && effects.grain > 0 && (
                <Rect
                  name="canvas-effect-grain"
                  width={project.canvas.width}
                  height={project.canvas.height}
                  fillPatternImage={grainTexture as unknown as HTMLImageElement}
                  fillPatternRepeat="repeat"
                  globalCompositeOperation="soft-light"
                  opacity={effects.grain / 100}
                  listening={false}
                  perfectDrawEnabled={false}
                />
              )}
              {!performance && effects.vignette > 0 && (
                <Rect
                  name="canvas-effect-vignette"
                  width={project.canvas.width}
                  height={project.canvas.height}
                  fillRadialGradientStartPoint={{
                    x: project.canvas.width / 2,
                    y: project.canvas.height / 2,
                  }}
                  fillRadialGradientEndPoint={{
                    x: project.canvas.width / 2,
                    y: project.canvas.height / 2,
                  }}
                  fillRadialGradientStartRadius={0}
                  fillRadialGradientEndRadius={
                    Math.hypot(project.canvas.width, project.canvas.height) / 2
                  }
                  fillRadialGradientColorStops={[
                    0,
                    "rgba(15, 19, 27, 0)",
                    0.62,
                    "rgba(15, 19, 27, 0)",
                    1,
                    "rgba(15, 19, 27, 0.78)",
                  ]}
                  opacity={effects.vignette / 100}
                  listening={false}
                  perfectDrawEnabled={false}
                />
              )}
              {!performance && <Transformer
                ref={transformerRef}
                rotateEnabled={true}
                flipEnabled={false}
                keepRatio={true}
                enabledAnchors={[
                  "top-left",
                  "top-right",
                  "bottom-left",
                  "bottom-right",
                ]}
                anchorSize={10 / viewportTransform.scale}
                anchorCornerRadius={2 / viewportTransform.scale}
                borderStroke="#3d70e8"
                anchorStroke="#3d70e8"
                anchorFill="#ffffff"
                anchorStrokeWidth={1.5 / viewportTransform.scale}
                borderStrokeWidth={1.3 / viewportTransform.scale}
                padding={3 / viewportTransform.scale}
                boundBoxFunc={(oldBox, newBox) =>
                  newBox.width < 8 || newBox.height < 8 ? oldBox : newBox
                }
              />}
            </Group>
            </Group>
          </Layer>
        </Stage>
      )}
    </div>
  );
}
