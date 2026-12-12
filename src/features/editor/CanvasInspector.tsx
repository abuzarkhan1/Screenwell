import { useEffect, useState } from "react";
import { Icon } from "../../app/Icon";
import {
  DEFAULT_CANVAS_EFFECTS,
  DEFAULT_DEVICE_3D_SETTINGS,
  DEFAULT_IMAGE_ADJUSTMENTS,
  MAX_CANVAS_DIMENSION,
  MAX_CANVAS_PIXELS,
  TEXT_FONT_FAMILIES,
  type CanvasBackground,
  type CanvasTexturePreset,
  type Device3DSettings,
  type DeviceLayer,
  type ImageAdjustments,
  type ImageLayer,
  type Layer,
  type Project,
  type ShapeLayer,
  type TextLayer,
} from "../../schemas/project";
import {
  updateCanvasSize,
  updateLayerTransform,
} from "../../rendering/scene/geometry";
import {
  generateMagicBackgrounds,
  magicBackgroundPreview,
} from "../../rendering/backgrounds/magic-backgrounds";
import {
  beginHistoryTransaction,
  commitProject,
  finishHistoryTransaction,
  updateProjectDuringTransaction,
} from "../../state/history-store";
import { useProjectStore } from "../../state/project-store";
import { useEditorStore } from "../../state/editor-store";
import { DEVICE_REGISTRY } from "../../rendering/devices";
import type { DeviceCategory, DeviceId } from "../../rendering/devices";

const PRESETS = [
  { id: "wide", label: "Landscape", detail: "16:9", width: 1200, height: 675 },
  { id: "square", label: "Square", detail: "1:1", width: 1080, height: 1080 },
  {
    id: "portrait",
    label: "Portrait",
    detail: "4:5",
    width: 1080,
    height: 1350,
  },
  { id: "story", label: "Story", detail: "9:16", width: 1080, height: 1920 },
  { id: "classic", label: "Classic", detail: "4:3", width: 1200, height: 900 },
];

const DEVICE_GROUPS: { category: DeviceCategory; label: string }[] = [
  { category: "phone", label: "Phones" },
  { category: "tablet", label: "Tablets" },
  { category: "watch", label: "Watches" },
  { category: "browser", label: "Browsers" },
  { category: "laptop", label: "Laptops" },
  { category: "desktop", label: "Desktop displays" },
];

const FRAME_STYLE_OPTIONS: { value: DeviceLayer["style"]; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "glass-light", label: "Glass" },
  { value: "glass-dark", label: "Glass dark" },
  { value: "liquid-glass", label: "Liquid" },
  { value: "inset-light", label: "Inset" },
  { value: "inset-dark", label: "Inset dark" },
  { value: "outline", label: "Outline" },
  { value: "border", label: "Border" },
];

type GradientBackground = Extract<
  CanvasBackground,
  { type: "linear" | "radial" }
>;
type GradientStop = GradientBackground["stops"][number];

interface CanvasInspectorProps {
  project: Project;
  selectedLayer: Layer | undefined;
  onDeleteLayer: (layerId: string) => void;
  onReplaceLayer: (layerId: string) => void;
  onConvertLayer: (layerId: string, deviceId: DeviceId) => void;
  onAddBackgroundImage: () => void;
  canExtractPalette: boolean;
  paletteBusy: boolean;
  paletteColors: string[];
  onSuggestPalette: () => void;
  onApplyPaletteColor: (color: string) => void;
  onApplyPaletteGradient: () => void;
  onError: (message: string | null) => void;
}

function PositionField({
  label,
  value,
  testId,
  onCommit,
}: {
  label: string;
  value: number;
  testId: string;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value)));

  useEffect(() => setDraft(String(Math.round(value))), [value]);

  const commit = () => {
    const next = Number(draft);
    if (Number.isFinite(next))
      onCommit(Math.max(-100_000, Math.min(100_000, next)));
    else setDraft(String(Math.round(value)));
  };

  return (
    <label className="field position-field">
      <span>{label}</span>
      <input
        type="number"
        value={draft}
        data-testid={testId}
        aria-label={label}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(String(Math.round(value)));
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  ends,
  testId,
  displayValue,
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  ends?: [string, string];
  testId?: string;
  displayValue?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field scale-field">
      <span>
        {label}
        <b>
          {displayValue ??
            `${Math.round(value * (max <= 1 ? 100 : 1))}${max <= 1 ? "%" : ""}`}
        </b>
      </span>
      <input
        aria-label={label}
        data-testid={testId}
        type="range"
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={beginHistoryTransaction}
        onPointerUp={finishHistoryTransaction}
        onKeyDown={beginHistoryTransaction}
        onKeyUp={finishHistoryTransaction}
        onBlur={finishHistoryTransaction}
        onChange={(event) => {
          beginHistoryTransaction();
          onChange(Number(event.currentTarget.value));
        }}
      />
      {ends && (
        <span className="range-ends">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </span>
      )}
    </label>
  );
}

function updateLayer(
  project: Project,
  layerId: string,
  mutate: (layer: Layer) => Layer,
): Project {
  let changed = false;
  const layers = project.layers.map((layer) => {
    if (layer.id !== layerId) return layer;
    const next = mutate(layer);
    if (JSON.stringify(next) === JSON.stringify(layer)) return layer;
    changed = true;
    return next;
  });
  return changed
    ? { ...project, updatedAt: new Date().toISOString(), layers }
    : project;
}

function colorValue(color: string): string {
  if (/^#[\da-f]{6}$/i.test(color)) return color;
  if (/^#[\da-f]{3}$/i.test(color))
    return `#${color[1]}${color[1]}${color[2]}${color[2]}${color[3]}${color[3]}`;
  return "#f3f6f5";
}

function HexColorField({
  value,
  label = "Background color",
  onCommit,
}: {
  value: string;
  label?: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const normalized = draft.trim();
    if (/^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(normalized)) {
      onCommit(colorValue(normalized));
    } else {
      setDraft(value);
    }
  };

  return (
    <label className="field">
      <span>{label}</span>
      <input
        aria-label={`${label} hex`}
        type="text"
        value={draft}
        maxLength={7}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            setDraft(value);
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

function TextContentField({
  value,
  onCommit,
}: {
  value: string;
  onCommit: (value: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="field text-content-field">
      <span>Content</span>
      <textarea
        aria-label="Text content"
        rows={3}
        maxLength={500}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={() => onCommit(draft.slice(0, 500))}
      />
    </label>
  );
}

function DimensionField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value)));
  useEffect(() => setDraft(String(Math.round(value))), [value]);
  const commit = () => {
    const next = Number(draft);
    if (Number.isFinite(next))
      onCommit(Math.max(1, Math.min(MAX_CANVAS_DIMENSION, next)));
    else setDraft(String(Math.round(value)));
  };
  return (
    <label className="field position-field">
      <span>{label}</span>
      <input
        aria-label={`Layer ${label.toLowerCase()}`}
        type="number"
        min="1"
        max={MAX_CANVAS_DIMENSION}
        value={draft}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    </label>
  );
}

function ColorPickerField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="field color-picker-field">
      <span>{label}</span>
      <input
        aria-label={`${label} picker`}
        type="color"
        value={colorValue(value)}
        onPointerDown={beginHistoryTransaction}
        onPointerUp={finishHistoryTransaction}
        onKeyDown={beginHistoryTransaction}
        onKeyUp={finishHistoryTransaction}
        onBlur={finishHistoryTransaction}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </label>
  );
}

function GradientStopsEditor({
  stops,
  onChange,
}: {
  stops: GradientStop[];
  onChange: (stops: GradientStop[]) => void;
}) {
  const largestGap = stops.slice(0, -1).reduce(
    (best, stop, index) => {
      const gap = stops[index + 1]!.offset - stop.offset;
      return gap > best.gap ? { index, gap } : best;
    },
    { index: 0, gap: -1 },
  );
  const canAdd = stops.length < 8 && largestGap.gap >= 0.02;

  const addStop = () => {
    if (!canAdd) return;
    const left = stops[largestGap.index]!;
    const right = stops[largestGap.index + 1]!;
    const next = [...stops];
    next.splice(largestGap.index + 1, 0, {
      offset: Number(((left.offset + right.offset) / 2).toFixed(2)),
      color: left.color,
    });
    onChange(next);
  };

  return (
    <div className="gradient-stop-editor">
      {stops.map((stop, index) => (
        <div className="gradient-stop-row" key={`${index}-${stop.offset}`}>
          <ColorPickerField
            label={`Stop ${index + 1}`}
            value={stop.color}
            onChange={(color) =>
              onChange(
                stops.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, color } : item,
                ),
              )
            }
          />
          <RangeField
            label={`Stop ${index + 1} position`}
            value={stop.offset}
            min={index > 0 ? stops[index - 1]!.offset : 0}
            max={index < stops.length - 1 ? stops[index + 1]!.offset : 1}
            step={0.01}
            displayValue={`${Math.round(stop.offset * 100)}%`}
            ends={["0%", "100%"]}
            onChange={(offset) =>
              onChange(
                stops.map((item, itemIndex) =>
                  itemIndex === index ? { ...item, offset } : item,
                ),
              )
            }
          />
          {stops.length > 2 && (
            <button
              className="gradient-stop-remove"
              type="button"
              aria-label={`Remove gradient stop ${index + 1}`}
              onClick={() =>
                onChange(stops.filter((_, itemIndex) => itemIndex !== index))
              }
            >
              ×
            </button>
          )}
        </div>
      ))}
      <button
        className="gradient-stop-add"
        type="button"
        disabled={!canAdd}
        onClick={addStop}
      >
        Add color stop
      </button>
    </div>
  );
}

export function CanvasInspector({
  project,
  selectedLayer,
  onDeleteLayer,
  onReplaceLayer,
  onConvertLayer,
  onAddBackgroundImage,
  canExtractPalette,
  paletteBusy,
  paletteColors,
  onSuggestPalette,
  onApplyPaletteColor,
  onApplyPaletteGradient,
  onError,
}: CanvasInspectorProps) {
  const threeDRendererStatus = useEditorStore(
    (state) => state.threeDRendererStatus,
  );
  const [customWidth, setCustomWidth] = useState(String(project.canvas.width));
  const [customHeight, setCustomHeight] = useState(
    String(project.canvas.height),
  );
  const [showCustom, setShowCustom] = useState(false);

  useEffect(() => {
    setCustomWidth(String(project.canvas.width));
    setCustomHeight(String(project.canvas.height));
  }, [project.canvas.width, project.canvas.height]);

  const currentPreset = PRESETS.find(
    (preset) =>
      preset.width === project.canvas.width &&
      preset.height === project.canvas.height,
  );
  const selectedFormat = currentPreset?.id ?? "custom";

  const applyCanvasSize = (width: number, height: number) => {
    try {
      if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1
      ) {
        throw new Error(
          "Enter whole-number canvas dimensions greater than zero.",
        );
      }
      if (
        width > MAX_CANVAS_DIMENSION ||
        height > MAX_CANVAS_DIMENSION ||
        width * height > MAX_CANVAS_PIXELS
      ) {
        throw new Error(
          "This canvas is too large. Use up to 4,000 px per side and 16 megapixels total.",
        );
      }
      commitProject(updateCanvasSize(project, width, height));
      onError(null);
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "Canvas size could not be updated.",
      );
    }
  };

  const setLayerTransform = (transform: Partial<Layer["transform"]>) => {
    if (!selectedLayer) return;
    try {
      commitProject(updateLayerTransform(project, selectedLayer.id, transform));
      onError(null);
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "That change could not be applied.",
      );
    }
  };

  const updateSelectedLayer = (
    mutate: (layer: Layer) => Layer,
    transactional = false,
  ) => {
    if (!selectedLayer) return;
    try {
      const current = useProjectStore.getState().project;
      const next = updateLayer(current, selectedLayer.id, mutate);
      if (transactional) updateProjectDuringTransaction(next);
      else commitProject(next);
      onError(null);
    } catch (error) {
      onError(
        error instanceof Error
          ? error.message
          : "That change could not be applied.",
      );
    }
  };

  const updateImageAdjustment = (
    key: keyof ImageAdjustments,
    value: number,
  ) => {
    updateSelectedLayer(
      (layer) =>
        layer.type === "image"
          ? {
              ...layer,
              adjustments: {
                ...DEFAULT_IMAGE_ADJUSTMENTS,
                ...layer.adjustments,
                [key]: value,
              },
            }
          : layer,
      true,
    );
  };

  const resetImageAdjustments = () =>
    updateSelectedLayer((layer) =>
      layer.type === "image"
        ? { ...layer, adjustments: DEFAULT_IMAGE_ADJUSTMENTS }
        : layer,
    );

  const updateDevice3DSetting = (
    key: keyof Device3DSettings,
    value: number,
  ) => {
    updateSelectedLayer(
      (layer) =>
        layer.type === "device"
          ? {
              ...layer,
              renderMode: "3d",
              render3d: {
                ...(layer.render3d ?? DEFAULT_DEVICE_3D_SETTINGS),
                [key]: value,
              },
            }
          : layer,
      true,
    );
  };

  const setBackground = (background: CanvasBackground) => {
    commitProject({
      ...useProjectStore.getState().project,
      updatedAt: new Date().toISOString(),
      canvas: { ...useProjectStore.getState().project.canvas, background },
    });
    onError(null);
  };

  const updateBackground = (
    mutate: (background: CanvasBackground) => CanvasBackground,
  ) => {
    const current = useProjectStore.getState().project;
    setBackground(mutate(current.canvas.background));
  };

  const updateCanvasEffect = (
    key: "grain" | "vignette" | "textureIntensity",
    value: number,
  ) => {
    const current = useProjectStore.getState().project;
    updateProjectDuringTransaction({
      ...current,
      updatedAt: new Date().toISOString(),
      effects: { ...(current.effects ?? DEFAULT_CANVAS_EFFECTS), [key]: value },
    });
    onError(null);
  };

  const setCanvasTexture = (texture: CanvasTexturePreset) => {
    const current = useProjectStore.getState().project;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      effects: { ...DEFAULT_CANVAS_EFFECTS, ...current.effects, texture },
    });
    onError(null);
  };

  const imageLayer =
    selectedLayer?.type === "image" ? (selectedLayer as ImageLayer) : undefined;
  const videoLayer =
    selectedLayer?.type === "video" ? selectedLayer : undefined;
  const deviceLayer =
    selectedLayer?.type === "device"
      ? (selectedLayer as DeviceLayer)
      : undefined;
  const textLayer =
    selectedLayer?.type === "text" ? (selectedLayer as TextLayer) : undefined;
  const shapeLayer =
    selectedLayer?.type === "shape" ? (selectedLayer as ShapeLayer) : undefined;
  const device3DSettings = deviceLayer?.render3d ?? DEFAULT_DEVICE_3D_SETTINGS;
  const threeDUnavailable = threeDRendererStatus === "unavailable";
  const selectedIcon = deviceLayer
    ? (
        {
          phone: "phone",
          tablet: "tablet",
          watch: "watch",
          browser: "browser",
          laptop: "laptop",
          desktop: "desktop",
        } as const
      )[DEVICE_REGISTRY[deviceLayer.deviceId].category]
    : videoLayer
      ? "video"
      : textLayer
        ? "type"
        : shapeLayer
          ? "shape"
          : "image";
  const currentBackground = project.canvas.background;
  const selectedBackgroundMode = currentBackground.type;
  const gradientBackground =
    currentBackground.type === "linear" || currentBackground.type === "radial"
      ? currentBackground
      : undefined;
  const magicBackgrounds = canExtractPalette
    ? generateMagicBackgrounds(paletteColors)
    : [];

  return (
    <section className="inspector-panel" aria-label="Properties">
      <div className="panel-title-row inspector-title-row">
        <div>
          <h2>Inspector</h2>
        </div>
        <span className="inspector-live">
          <span /> LOCAL
        </span>
      </div>

      <section className="inspector-section">
        <div className="section-heading">
          <h3>Artboard</h3>
          <span className="mono-label">CANVAS</span>
        </div>
        <label className="field select-field">
          <span>Format</span>
          <select
            aria-label="Canvas size"
            value={selectedFormat}
            onChange={(event) => {
              const preset = PRESETS.find(
                (item) => item.id === event.currentTarget.value,
              );
              if (preset) applyCanvasSize(preset.width, preset.height);
              else setShowCustom(true);
            }}
          >
            {PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label} · {preset.detail}
              </option>
            ))}
            <option value="custom">Custom size</option>
          </select>
        </label>
        {showCustom && (
          <div className="custom-size-row">
            <label className="field">
              <span>Width</span>
              <input
                aria-label="Custom canvas width"
                type="number"
                min="1"
                max={MAX_CANVAS_DIMENSION}
                value={customWidth}
                onChange={(event) => setCustomWidth(event.currentTarget.value)}
              />
            </label>
            <span className="dimension-times" aria-hidden="true">
              ×
            </span>
            <label className="field">
              <span>Height</span>
              <input
                aria-label="Custom canvas height"
                type="number"
                min="1"
                max={MAX_CANVAS_DIMENSION}
                value={customHeight}
                onChange={(event) => setCustomHeight(event.currentTarget.value)}
              />
            </label>
            <button
              className="button button-outline apply-size"
              type="button"
              onClick={() =>
                applyCanvasSize(Number(customWidth), Number(customHeight))
              }
            >
              Apply
            </button>
          </div>
        )}
        <div className="canvas-dimensions">
          <span>Pixel dimensions</span>
          <span className="dimension-value">
            {project.canvas.width} <b>×</b> {project.canvas.height}
          </span>
        </div>
      </section>

      <section className="inspector-section background-section">
        <div className="section-heading">
          <h3>Background</h3>
          <button
            className="palette-trigger"
            type="button"
            disabled={!canExtractPalette || paletteBusy}
            onClick={onSuggestPalette}
          >
            {paletteBusy ? "Extracting…" : "Extract palette"}
          </button>
        </div>
        <label className="field select-field">
          <span>Type</span>
          <select
            aria-label="Background type"
            value={selectedBackgroundMode}
            onChange={(event) => {
              const mode = event.currentTarget.value;
              if (mode === "transparent")
                setBackground({ type: "transparent" });
              if (mode === "solid")
                setBackground({ type: "solid", color: "#e9eff3" });
              if (mode === "linear")
                setBackground({
                  type: "linear",
                  angle: 45,
                  stops: [
                    { offset: 0, color: "#e5edff" },
                    { offset: 1, color: "#efe8db" },
                  ],
                });
              if (mode === "radial")
                setBackground({
                  type: "radial",
                  centerX: 0.5,
                  centerY: 0.48,
                  radius: 0.8,
                  stops: [
                    { offset: 0, color: "#dbe8ff" },
                    { offset: 1, color: "#e8e2d8" },
                  ],
                });
              if (mode === "image") onAddBackgroundImage();
            }}
          >
            <option value="solid">Solid color</option>
            <option value="linear">Linear gradient</option>
            <option value="radial">Radial gradient</option>
            <option value="transparent">Transparent</option>
            <option value="image">Image</option>
          </select>
        </label>
        {canExtractPalette && paletteColors.length > 0 && (
          <div className="palette-suggestions" aria-label="Screenshot palette">
            <div className="palette-swatches">
              {paletteColors.map((color, index) => (
                <button
                  key={`${color}-${index}`}
                  type="button"
                  className="palette-swatch"
                  style={{ backgroundColor: color }}
                  aria-label={`Apply ${color} as background`}
                  title={color}
                  onClick={() => onApplyPaletteColor(color)}
                />
              ))}
            </div>
            <button
              className="palette-gradient-button"
              type="button"
              disabled={paletteColors.length < 2}
              onClick={onApplyPaletteGradient}
            >
              Use gradient
            </button>
          </div>
        )}
        {magicBackgrounds.length > 0 && (
          <div
            className="magic-background-grid"
            role="group"
            aria-label="Suggested backgrounds"
          >
            {magicBackgrounds.map((suggestion) => (
              <button
                className="magic-background-option"
                type="button"

                key={suggestion.id}
                aria-label={`Apply ${suggestion.name} background`}
                aria-pressed={
                  JSON.stringify(currentBackground) ===
                  JSON.stringify(suggestion.background)
                }
                onClick={() => setBackground(suggestion.background)}
              >
                <span
                  className="magic-background-preview"
                  style={{
                    background: magicBackgroundPreview(suggestion.background),
                  }}
                  aria-hidden="true"
                />
                <span>{suggestion.name}</span>
              </button>
            ))}
          </div>
        )}
        {currentBackground.type === "solid" && (
          <div className="color-field-row">
            <input
              aria-label="Background color picker"
              type="color"
              value={colorValue(currentBackground.color)}
              onChange={(event) =>
                setBackground({
                  ...currentBackground,
                  color: event.currentTarget.value,
                })
              }
            />
            <HexColorField
              value={currentBackground.color}
              onCommit={(color) =>
                setBackground({ ...currentBackground, color })
              }
            />
          </div>
        )}
        {currentBackground.type === "linear" && (
          <RangeField
            label="Gradient angle"
            value={currentBackground.angle}
            min={0}
            max={360}
            step={1}
            displayValue={`${currentBackground.angle}°`}
            ends={["0°", "360°"]}
            onChange={(angle) =>
              updateBackground((background) =>
                background.type === "linear"
                  ? { ...background, angle }
                  : background,
              )
            }
          />
        )}
        {currentBackground.type === "radial" && (
          <>
            <RangeField
              label="Gradient center X"
              value={currentBackground.centerX}
              min={0}
              max={1}
              step={0.01}
              displayValue={`${Math.round(currentBackground.centerX * 100)}%`}
              ends={["Left", "Right"]}
              onChange={(centerX) =>
                updateBackground((background) =>
                  background.type === "radial"
                    ? { ...background, centerX }
                    : background,
                )
              }
            />
            <RangeField
              label="Gradient center Y"
              value={currentBackground.centerY}
              min={0}
              max={1}
              step={0.01}
              displayValue={`${Math.round(currentBackground.centerY * 100)}%`}
              ends={["Top", "Bottom"]}
              onChange={(centerY) =>
                updateBackground((background) =>
                  background.type === "radial"
                    ? { ...background, centerY }
                    : background,
                )
              }
            />
            <RangeField
              label="Gradient radius"
              value={currentBackground.radius}
              min={0.05}
              max={2.5}
              step={0.01}
              displayValue={`${Math.round(currentBackground.radius * 100)}%`}
              ends={["5%", "250%"]}
              onChange={(radius) =>
                updateBackground((background) =>
                  background.type === "radial"
                    ? { ...background, radius }
                    : background,
                )
              }
            />
          </>
        )}
        {gradientBackground && (
          <GradientStopsEditor
            stops={gradientBackground.stops}
            onChange={(stops) =>
              updateBackground((background) =>
                background.type === "linear" || background.type === "radial"
                  ? { ...background, stops }
                  : background,
              )
            }
          />
        )}
        {currentBackground.type === "image" && (
          <button
            className="button button-outline background-image-button"
            type="button"
            onClick={onAddBackgroundImage}
          >
            <Icon name="image" size={15} /> Replace background image
          </button>
        )}
        {currentBackground.type === "transparent" && (
          <p className="field-help">PNG export preserves transparency.</p>
        )}
      </section>

      <section className="inspector-section effects-section">
        <div className="section-heading">
          <h3>Effects</h3>
          <span className="mono-label">CANVAS</span>
        </div>
        <label className="field select-field">
          <span>Background texture</span>
          <select
            aria-label="Canvas texture"
            value={
              project.effects?.texture ??
              DEFAULT_CANVAS_EFFECTS.texture ??
              "none"
            }
            onChange={(event) =>
              setCanvasTexture(event.currentTarget.value as CanvasTexturePreset)
            }
          >
            <option value="none">None</option>
            <option value="paper">Paper</option>
            <option value="linen">Linen</option>
          </select>
        </label>
        {(project.effects?.texture ?? DEFAULT_CANVAS_EFFECTS.texture) !==
          "none" && (
          <RangeField
            label="Texture amount"
            value={
              project.effects?.textureIntensity ??
              DEFAULT_CANVAS_EFFECTS.textureIntensity ??
              0
            }
            min={0}
            max={100}
            step={1}
            testId="canvas-texture-intensity"
            displayValue={`${project.effects?.textureIntensity ?? DEFAULT_CANVAS_EFFECTS.textureIntensity ?? 0}%`}
            ends={["Subtle", "Strong"]}
            onChange={(value) => updateCanvasEffect("textureIntensity", value)}
          />
        )}
        <RangeField
          label="Film grain"
          value={project.effects?.grain ?? DEFAULT_CANVAS_EFFECTS.grain}
          min={0}
          max={100}
          step={1}
          testId="canvas-grain"
          displayValue={`${project.effects?.grain ?? DEFAULT_CANVAS_EFFECTS.grain}%`}
          ends={["Off", "Strong"]}
          onChange={(value) => updateCanvasEffect("grain", value)}
        />
        <RangeField
          label="Vignette"
          value={project.effects?.vignette ?? DEFAULT_CANVAS_EFFECTS.vignette}
          min={0}
          max={100}
          step={1}
          testId="canvas-vignette"
          displayValue={`${project.effects?.vignette ?? DEFAULT_CANVAS_EFFECTS.vignette}%`}
          ends={["Off", "Strong"]}
          onChange={(value) => updateCanvasEffect("vignette", value)}
        />
      </section>

      <section className="inspector-section layer-inspector-section">
        <div className="section-heading">
          <h3>Selected layer</h3>
          <span className="mono-label">
            {deviceLayer
              ? "DEVICE"
              : videoLayer
                ? "VIDEO"
                : imageLayer
                  ? "IMAGE"
                  : textLayer
                    ? "TEXT"
                    : shapeLayer
                      ? "SHAPE"
                      : "—"}
          </span>
        </div>
        {selectedLayer ? (
          <>
            <div className="selected-asset">
              <span className="selected-asset-icon">
                <Icon name={selectedIcon} size={16} />
              </span>
              <span className="selected-asset-name">{selectedLayer.name}</span>
            </div>
            <div className="field-group-label">
              Position <span>canvas pixels</span>
            </div>
            <div className="position-grid">
              <PositionField
                label="X"
                value={selectedLayer.transform.x}
                testId="position-x"
                onCommit={(x) => setLayerTransform({ x })}
              />
              <PositionField
                label="Y"
                value={selectedLayer.transform.y}
                testId="position-y"
                onCommit={(y) => setLayerTransform({ y })}
              />
            </div>
            <RangeField
              label="Layer scale"
              value={selectedLayer.transform.scaleX}
              min={0.02}
              max={4}
              step={0.01}
              testId="layer-scale"
              displayValue={`${Math.round(selectedLayer.transform.scaleX * 100)}%`}
              ends={["2%", "400%"]}
              onChange={(scale) =>
                updateSelectedLayer(
                  (layer) => ({
                    ...layer,
                    transform: {
                      ...layer.transform,
                      scaleX: scale,
                      scaleY: scale,
                    },
                  }),
                  true,
                )
              }
            />
            <RangeField
              label="Rotation"
              value={selectedLayer.transform.rotation}
              min={-180}
              max={180}
              step={1}
              ends={["−180°", "180°"]}
              onChange={(rotation) =>
                updateSelectedLayer(
                  (layer) => ({
                    ...layer,
                    transform: { ...layer.transform, rotation },
                  }),
                  true,
                )
              }
            />

            {textLayer && (
              <div className="creative-layer-controls">
                <div className="field-group-label">
                  Text <span>{textLayer.text.length}/500</span>
                </div>
                <TextContentField
                  value={textLayer.text}
                  onCommit={(text) =>
                    updateSelectedLayer((layer) =>
                      layer.type === "text" ? { ...layer, text } : layer,
                    )
                  }
                />
                <div className="field-group-label">
                  Dimensions <span>canvas pixels</span>
                </div>
                <div className="position-grid">
                  <DimensionField
                    label="Width"
                    value={textLayer.width}
                    onCommit={(width) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text" ? { ...layer, width } : layer,
                      )
                    }
                  />
                  <DimensionField
                    label="Height"
                    value={textLayer.height}
                    onCommit={(height) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text" ? { ...layer, height } : layer,
                      )
                    }
                  />
                </div>
                <label className="field select-field">
                  <span>Font</span>
                  <select
                    aria-label="Text font family"
                    value={textLayer.fontFamily}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text"
                          ? {
                              ...layer,
                              fontFamily: event.currentTarget
                                .value as TextLayer["fontFamily"],
                            }
                          : layer,
                      )
                    }
                  >
                    {TEXT_FONT_FAMILIES.map((font, index) => (
                      <option key={font} value={font}>
                        {["Sans serif", "Serif", "Monospace"][index]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field select-field">
                  <span>Weight</span>
                  <select
                    aria-label="Text weight"
                    value={textLayer.fontWeight}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text"
                          ? {
                              ...layer,
                              fontWeight: event.currentTarget
                                .value as TextLayer["fontWeight"],
                            }
                          : layer,
                      )
                    }
                  >
                    <option value="normal">Regular</option>
                    <option value="bold">Bold</option>
                  </select>
                </label>
                <RangeField
                  label="Font size"
                  value={textLayer.fontSize}
                  min={8}
                  max={240}
                  step={1}
                  displayValue={`${textLayer.fontSize}px`}
                  ends={["8 px", "240 px"]}
                  onChange={(fontSize) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "text" ? { ...layer, fontSize } : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Line height"
                  value={textLayer.lineHeight}
                  min={0.8}
                  max={2.5}
                  step={0.05}
                  displayValue={`${textLayer.lineHeight.toFixed(2)}×`}
                  ends={["0.8×", "2.5×"]}
                  onChange={(lineHeight) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "text"
                          ? { ...layer, lineHeight }
                          : layer,
                      true,
                    )
                  }
                />
                <label className="field select-field">
                  <span>Alignment</span>
                  <select
                    aria-label="Text alignment"
                    value={textLayer.align}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text"
                          ? {
                              ...layer,
                              align: event.currentTarget
                                .value as TextLayer["align"],
                            }
                          : layer,
                      )
                    }
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </label>
                <div className="layer-color-row">
                  <ColorPickerField
                    label="Text color"
                    value={textLayer.color}
                    onChange={(color) =>
                      updateSelectedLayer(
                        (layer) =>
                          layer.type === "text" ? { ...layer, color } : layer,
                        true,
                      )
                    }
                  />
                  <HexColorField
                    label="Text color"
                    value={textLayer.color}
                    onCommit={(color) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "text" ? { ...layer, color } : layer,
                      )
                    }
                  />
                </div>
              </div>
            )}

            {shapeLayer && (
              <div className="creative-layer-controls">
                <div className="field-group-label">
                  Shape <span>{shapeLayer.kind.toUpperCase()}</span>
                </div>
                <label className="field select-field">
                  <span>Type</span>
                  <select
                    aria-label="Shape type"
                    value={shapeLayer.kind}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "shape"
                          ? {
                              ...layer,
                              kind: event.currentTarget
                                .value as ShapeLayer["kind"],
                            }
                          : layer,
                      )
                    }
                  >
                    <option value="rect">Rectangle</option>
                    <option value="ellipse">Ellipse</option>
                    <option value="line">Line</option>
                    <option value="arrow">Arrow</option>
                  </select>
                </label>
                <div className="field-group-label">
                  Dimensions <span>canvas pixels</span>
                </div>
                <div className="position-grid">
                  <DimensionField
                    label="Width"
                    value={shapeLayer.width}
                    onCommit={(width) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "shape" ? { ...layer, width } : layer,
                      )
                    }
                  />
                  <DimensionField
                    label="Height"
                    value={shapeLayer.height}
                    onCommit={(height) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "shape" ? { ...layer, height } : layer,
                      )
                    }
                  />
                </div>
                {shapeLayer.kind !== "line" && shapeLayer.kind !== "arrow" && (
                  <>
                    <label className="field select-field">
                      <span>Fill</span>
                      <select
                        aria-label="Shape fill"
                        value={
                          shapeLayer.fill === "transparent" ? "none" : "solid"
                        }
                        onChange={(event) =>
                          updateSelectedLayer((layer) =>
                            layer.type === "shape"
                              ? {
                                  ...layer,
                                  fill:
                                    event.currentTarget.value === "none"
                                      ? "transparent"
                                      : layer.fill === "transparent"
                                        ? "#dbe8ff"
                                        : layer.fill,
                                }
                              : layer,
                          )
                        }
                      >
                        <option value="solid">Solid color</option>
                        <option value="none">No fill</option>
                      </select>
                    </label>
                    {shapeLayer.fill !== "transparent" && (
                      <div className="layer-color-row">
                        <ColorPickerField
                          label="Shape fill"
                          value={shapeLayer.fill}
                          onChange={(fill) =>
                            updateSelectedLayer(
                              (layer) =>
                                layer.type === "shape"
                                  ? { ...layer, fill }
                                  : layer,
                              true,
                            )
                          }
                        />
                        <HexColorField
                          label="Shape fill"
                          value={shapeLayer.fill}
                          onCommit={(fill) =>
                            updateSelectedLayer((layer) =>
                              layer.type === "shape"
                                ? { ...layer, fill }
                                : layer,
                            )
                          }
                        />
                      </div>
                    )}
                  </>
                )}
                <div className="layer-color-row">
                  <ColorPickerField
                    label="Shape stroke"
                    value={shapeLayer.stroke}
                    onChange={(stroke) =>
                      updateSelectedLayer(
                        (layer) =>
                          layer.type === "shape" ? { ...layer, stroke } : layer,
                        true,
                      )
                    }
                  />
                  <HexColorField
                    label="Shape stroke"
                    value={shapeLayer.stroke}
                    onCommit={(stroke) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "shape" ? { ...layer, stroke } : layer,
                      )
                    }
                  />
                </div>
                <RangeField
                  label="Stroke width"
                  value={shapeLayer.strokeWidth}
                  min={0}
                  max={40}
                  step={1}
                  ends={["0 px", "40 px"]}
                  onChange={(strokeWidth) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "shape"
                          ? { ...layer, strokeWidth }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Opacity"
                  value={shapeLayer.opacity}
                  min={0}
                  max={1}
                  step={0.01}
                  ends={["0%", "100%"]}
                  onChange={(opacity) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "shape" ? { ...layer, opacity } : layer,
                      true,
                    )
                  }
                />
                {shapeLayer.kind === "rect" && (
                  <RangeField
                    label="Corner radius"
                    value={shapeLayer.cornerRadius}
                    min={0}
                    max={200}
                    step={1}
                    ends={["0 px", "200 px"]}
                    onChange={(cornerRadius) =>
                      updateSelectedLayer(
                        (layer) =>
                          layer.type === "shape"
                            ? { ...layer, cornerRadius }
                            : layer,
                        true,
                      )
                    }
                  />
                )}
              </div>
            )}

            {videoLayer && (
              <div className="field-group-label">
                Clip duration <span>{videoLayer.duration.toFixed(2)}s</span>
              </div>
            )}

            {imageLayer && (
              <>
                <label className="field select-field device-select-field">
                  <span>Frame this screen</span>
                  <select
                    aria-label="Create device frame"
                    value=""
                    onChange={(event) =>
                      onConvertLayer(
                        imageLayer.id,
                        event.currentTarget.value as DeviceId,
                      )
                    }
                  >
                    <option value="" disabled>
                      Choose a device frame…
                    </option>
                    {DEVICE_GROUPS.map(({ category, label }) => {
                      const devices = Object.values(DEVICE_REGISTRY).filter(
                        (device) => device.category === category,
                      );
                      return devices.length > 0 ? (
                        <optgroup key={category} label={label}>
                          {devices.map((device) => (
                            <option key={device.id} value={device.id}>
                              {device.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : null;
                    })}
                  </select>
                </label>
                <RangeField
                  label="Corner radius"
                  value={imageLayer.radius}
                  min={0}
                  max={200}
                  step={1}
                  ends={["0", "200"]}
                  onChange={(radius) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "image" ? { ...layer, radius } : layer,
                      true,
                    )
                  }
                />
                <div className="creative-layer-controls image-adjustment-controls">
                  <div className="field-group-label">Adjustments</div>
                  <RangeField
                    label="Image blur"
                    value={
                      imageLayer.adjustments?.blur ??
                      DEFAULT_IMAGE_ADJUSTMENTS.blur
                    }
                    min={0}
                    max={48}
                    step={1}
                    displayValue={`${imageLayer.adjustments?.blur ?? 0}px`}
                    ends={["Off", "Soft"]}
                    onChange={(value) => updateImageAdjustment("blur", value)}
                  />
                  <RangeField
                    label="Brightness"
                    value={
                      imageLayer.adjustments?.brightness ??
                      DEFAULT_IMAGE_ADJUSTMENTS.brightness
                    }
                    min={-1}
                    max={1}
                    step={0.01}
                    displayValue={`${Math.round((imageLayer.adjustments?.brightness ?? 0) * 100)}%`}
                    ends={["−100%", "+100%"]}
                    onChange={(value) =>
                      updateImageAdjustment("brightness", value)
                    }
                  />
                  <RangeField
                    label="Contrast"
                    value={
                      imageLayer.adjustments?.contrast ??
                      DEFAULT_IMAGE_ADJUSTMENTS.contrast
                    }
                    min={-100}
                    max={100}
                    step={1}
                    displayValue={`${imageLayer.adjustments?.contrast ?? 0}`}
                    ends={["−100", "+100"]}
                    onChange={(value) =>
                      updateImageAdjustment("contrast", value)
                    }
                  />
                  <RangeField
                    label="Saturation"
                    value={
                      imageLayer.adjustments?.saturation ??
                      DEFAULT_IMAGE_ADJUSTMENTS.saturation
                    }
                    min={-1}
                    max={1}
                    step={0.01}
                    displayValue={`${Math.round((imageLayer.adjustments?.saturation ?? 0) * 100)}%`}
                    ends={["Muted", "Rich"]}
                    onChange={(value) =>
                      updateImageAdjustment("saturation", value)
                    }
                  />
                  {Object.values({
                    ...DEFAULT_IMAGE_ADJUSTMENTS,
                    ...imageLayer.adjustments,
                  }).some((value) => value !== 0) && (
                    <button
                      className="text-action image-adjustment-reset"
                      type="button"
                      onClick={resetImageAdjustments}
                    >
                      Reset adjustments
                    </button>
                  )}
                </div>
                <RangeField
                  label="Shadow blur"
                  value={imageLayer.shadow.blur}
                  min={0}
                  max={100}
                  step={1}
                  ends={["0", "100"]}
                  onChange={(blur) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "image"
                          ? { ...layer, shadow: { ...layer.shadow, blur } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow strength"
                  value={imageLayer.shadow.opacity}
                  min={0}
                  max={1}
                  step={0.01}
                  ends={["0%", "100%"]}
                  onChange={(opacity) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "image"
                          ? { ...layer, shadow: { ...layer.shadow, opacity } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow horizontal offset"
                  value={imageLayer.shadow.offsetX}
                  min={-100}
                  max={100}
                  step={1}
                  ends={["−100 px", "100 px"]}
                  onChange={(offsetX) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "image"
                          ? { ...layer, shadow: { ...layer.shadow, offsetX } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow vertical offset"
                  value={imageLayer.shadow.offsetY}
                  min={-100}
                  max={100}
                  step={1}
                  ends={["−100 px", "100 px"]}
                  onChange={(offsetY) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "image"
                          ? { ...layer, shadow: { ...layer.shadow, offsetY } }
                          : layer,
                      true,
                    )
                  }
                />
              </>
            )}

            {deviceLayer && (
              <>
                <label className="field select-field device-select-field">
                  <span>Frame</span>
                  <select
                    aria-label="Device frame"
                    value={deviceLayer.deviceId}
                    onChange={(event) =>
                      onConvertLayer(
                        deviceLayer.id,
                        event.currentTarget.value as DeviceId,
                      )
                    }
                  >
                    {DEVICE_GROUPS.map(({ category, label }) => {
                      const devices = Object.values(DEVICE_REGISTRY).filter(
                        (device) => device.category === category,
                      );
                      return devices.length > 0 ? (
                        <optgroup key={category} label={label}>
                          {devices.map((device) => (
                            <option key={device.id} value={device.id}>
                              {device.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : null;
                    })}
                  </select>
                </label>
                {(DEVICE_REGISTRY[deviceLayer.deviceId].category === "phone" ||
                  DEVICE_REGISTRY[deviceLayer.deviceId].category ===
                    "tablet") && (
                  <label className="field select-field device-select-field">
                    <span>Orientation</span>
                    <select
                      aria-label="Device orientation"
                      value={deviceLayer.orientation}
                      onChange={(event) =>
                        updateSelectedLayer((layer) =>
                          layer.type === "device"
                            ? {
                                ...layer,
                                orientation: event.currentTarget
                                  .value as DeviceLayer["orientation"],
                              }
                            : layer,
                        )
                      }
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </label>
                )}
                <label className="field select-field device-select-field">
                  <span>Rendering</span>
                  <select
                    aria-label="Device rendering"
                    data-renderer-status={threeDRendererStatus}
                    value={deviceLayer.renderMode ?? "2d"}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "device"
                          ? {
                              ...layer,
                              renderMode: event.currentTarget
                                .value as DeviceLayer["renderMode"],
                              render3d:
                                layer.render3d ?? DEFAULT_DEVICE_3D_SETTINGS,
                            }
                          : layer,
                      )
                    }
                  >
                    <option value="2d">2D frame</option>
                    <option value="3d">3D studio</option>
                  </select>
                </label>
                {deviceLayer.renderMode === "3d" && threeDUnavailable && (
                  <p className="renderer-status" role="status">
                    3D unavailable · showing 2D
                  </p>
                )}
                {deviceLayer.renderMode === "3d" && (
                  <>
                    <div className="field-group-label">Camera &amp; light</div>
                    <RangeField
                      label="Tilt X"
                      value={device3DSettings.rotationX}
                      min={-55}
                      max={55}
                      step={1}
                      ends={["−55°", "55°"]}
                      displayValue={`${Math.round(device3DSettings.rotationX)}°`}
                      disabled={threeDUnavailable}
                      onChange={(rotationX) =>
                        updateDevice3DSetting("rotationX", rotationX)
                      }
                    />
                    <RangeField
                      label="Tilt Y"
                      value={device3DSettings.rotationY}
                      min={-55}
                      max={55}
                      step={1}
                      ends={["−55°", "55°"]}
                      displayValue={`${Math.round(device3DSettings.rotationY)}°`}
                      disabled={threeDUnavailable}
                      onChange={(rotationY) =>
                        updateDevice3DSetting("rotationY", rotationY)
                      }
                    />
                    <RangeField
                      label="Perspective"
                      value={device3DSettings.perspective}
                      min={0.72}
                      max={1.7}
                      step={0.01}
                      ends={["Flat", "Deep"]}
                      displayValue={`${device3DSettings.perspective.toFixed(2)}×`}
                      disabled={threeDUnavailable}
                      onChange={(perspective) =>
                        updateDevice3DSetting("perspective", perspective)
                      }
                    />
                    <RangeField
                      label="Light intensity"
                      value={device3DSettings.lighting}
                      min={0.25}
                      max={2.5}
                      step={0.05}
                      ends={["25%", "250%"]}
                      displayValue={`${Math.round(device3DSettings.lighting * 100)}%`}
                      disabled={threeDUnavailable}
                      onChange={(lighting) =>
                        updateDevice3DSetting("lighting", lighting)
                      }
                    />
                  </>
                )}
                <label className="field select-field device-select-field">
                  <span>Frame style</span>
                  <select
                    aria-label="Frame style"
                    value={deviceLayer.style}
                    onChange={(event) =>
                      updateSelectedLayer((layer) =>
                        layer.type === "device"
                          ? {
                              ...layer,
                              style: event.currentTarget
                                .value as DeviceLayer["style"],
                            }
                          : layer,
                      )
                    }
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                    <option value="glass-light">Glass · Light</option>
                    <option value="glass-dark">Glass · Dark</option>
                    <option value="liquid-glass">Liquid glass</option>
                    <option value="inset-light">Inset · Light</option>
                    <option value="inset-dark">Inset · Dark</option>
                    <option value="outline">Outline</option>
                    <option value="border">Border</option>
                  </select>
                </label>
                <div
                  className="frame-style-grid"
                  role="group"
                  aria-label="Frame style previews"
                >
                  {FRAME_STYLE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      className={`frame-style-swatch is-${option.value}${deviceLayer.style === option.value ? " is-active" : ""}`}
                      type="button"
                      aria-pressed={deviceLayer.style === option.value}
                      aria-label={`Frame style preview: ${option.label}`}
                      onClick={() =>
                        updateSelectedLayer((layer) =>
                          layer.type === "device"
                            ? { ...layer, style: option.value }
                            : layer,
                        )
                      }
                    >
                      <span
                        className="frame-style-preview"
                        aria-hidden="true"
                      />
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
                <div className="field-group-label">
                  Screen crop <span>image focus</span>
                </div>
                <RangeField
                  label="Crop horizontal position"
                  value={deviceLayer.screen.crop.x}
                  min={0}
                  max={1}
                  step={0.01}
                  ends={["Left", "Right"]}
                  onChange={(x) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? {
                              ...layer,
                              screen: {
                                ...layer.screen,
                                crop: { ...layer.screen.crop, x },
                              },
                            }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Crop vertical position"
                  value={deviceLayer.screen.crop.y}
                  min={0}
                  max={1}
                  step={0.01}
                  ends={["Top", "Bottom"]}
                  onChange={(y) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? {
                              ...layer,
                              screen: {
                                ...layer.screen,
                                crop: { ...layer.screen.crop, y },
                              },
                            }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Screen zoom"
                  value={deviceLayer.screen.crop.zoom}
                  min={1}
                  max={8}
                  step={0.05}
                  ends={["100%", "800%"]}
                  onChange={(zoom) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? {
                              ...layer,
                              screen: {
                                ...layer.screen,
                                crop: { ...layer.screen.crop, zoom },
                              },
                            }
                          : layer,
                      true,
                    )
                  }
                />
                <button
                  className="button button-outline reset-crop"
                  type="button"
                  onClick={() =>
                    updateSelectedLayer((layer) =>
                      layer.type === "device"
                        ? {
                            ...layer,
                            screen: {
                              ...layer.screen,
                              crop: { x: 0.5, y: 0.5, zoom: 1 },
                            },
                          }
                        : layer,
                    )
                  }
                >
                  Reset crop
                </button>
                <RangeField
                  label="Shadow blur"
                  value={deviceLayer.shadow.blur}
                  min={0}
                  max={100}
                  step={1}
                  ends={["0", "100"]}
                  onChange={(blur) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? { ...layer, shadow: { ...layer.shadow, blur } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow strength"
                  value={deviceLayer.shadow.opacity}
                  min={0}
                  max={1}
                  step={0.01}
                  ends={["0%", "100%"]}
                  onChange={(opacity) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? { ...layer, shadow: { ...layer.shadow, opacity } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow horizontal offset"
                  value={deviceLayer.shadow.offsetX}
                  min={-100}
                  max={100}
                  step={1}
                  ends={["−100 px", "100 px"]}
                  onChange={(offsetX) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? { ...layer, shadow: { ...layer.shadow, offsetX } }
                          : layer,
                      true,
                    )
                  }
                />
                <RangeField
                  label="Shadow vertical offset"
                  value={deviceLayer.shadow.offsetY}
                  min={-100}
                  max={100}
                  step={1}
                  ends={["−100 px", "100 px"]}
                  onChange={(offsetY) =>
                    updateSelectedLayer(
                      (layer) =>
                        layer.type === "device"
                          ? { ...layer, shadow: { ...layer.shadow, offsetY } }
                          : layer,
                      true,
                    )
                  }
                />
              </>
            )}

            <div className="layer-action-row">
              {(imageLayer || deviceLayer) && (
                <button
                  className="button button-outline"
                  type="button"
                  onClick={() => onReplaceLayer(selectedLayer.id)}
                >
                  <Icon name="upload" size={14} /> Replace screen
                </button>
              )}
              <button
                className="delete-layer-button"
                type="button"
                onClick={() => onDeleteLayer(selectedLayer.id)}
              >
                <Icon name="trash" size={14} /> Remove layer
              </button>
            </div>
          </>
        ) : (
          <div className="selection-empty">
            <span className="selection-crosshair">
              <Icon name="plus" size={14} />
            </span>
            <p>
              Select a canvas layer to position, style, crop, or replace it.
            </p>
          </div>
        )}
      </section>

      <div className="inspector-footnote">
        <span className="footnote-dash" />
        <p>
          Images and projects stay in this browser. Export a portable copy any
          time.
        </p>
      </div>
    </section>
  );
}
