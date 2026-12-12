import { useCallback, useEffect, useRef, useState } from "react";
import type Konva from "konva";
import { CanvasInspector } from "../features/editor/CanvasInspector";
import { EditorCanvas } from "../features/editor/EditorCanvas";
import { ImportPanel } from "../features/import/ImportPanel";
import { SetupPanel } from "../features/import/SetupPanel";
import { StageRail } from "../features/stage/StageRail";
import {
  decodeAudioFile,
  decodeImageFile,
  decodeVideoFile,
  disposeLocalAsset,
  ImageImportError,
  restoreLocalImageAsset,
  seekVideoFrame,
  VideoImportError,
  type LocalMediaAsset,
} from "../features/import/image-import";
import {
  ExportDialog,
  type ExportBatchRequest,
  type ExportRequest,
  type ExportVideoRequest,
} from "../features/export/ExportDialog";
import {
  makeDeviceLayerFromImage,
  type LayoutPresetId,
} from "../features/layouts/layout-presets";
import { applyStarterTemplate } from "../features/layouts/starter-templates";
import { ProjectManagerDialog } from "../features/projects/ProjectManagerDialog";
import { SettingsDialog } from "../features/settings/SettingsDialog";
import { MotionTimeline } from "../features/timeline/MotionTimeline";
import { TimelineTransport } from "../features/timeline/TimelineTransport";
import {
  localProjectRepository,
  restoreProjectAssets,
  toProjectAssetInputs,
} from "../features/projects/local-project-service";
import {
  exportProjectBundle,
  getProjectBundleFilename,
} from "../persistence/bundle";
import { PersistenceError, type ProjectAssetInput } from "../persistence/types";
import { exportStaticImage } from "../rendering/export/static-image-export";
import { exportTimelineVideo } from "../rendering/export/video-export";
import {
  exportBatchImageZip,
  getBatchImageSources,
} from "../rendering/export/batch-export";
import { suggestPaletteFromImage } from "../rendering/backgrounds/palette";
import type { DeviceId } from "../rendering/devices";
import {
  getInitialImageTransform,
  updateCanvasSize,
  updateLayerTransform,
} from "../rendering/scene/geometry";
import {
  createEmptyProject,
  createId,
  DEFAULT_DEVICE_3D_SETTINGS,
  MAX_CANVAS_DIMENSION,
  MAX_CANVAS_PIXELS,
  TEXT_FONT_FAMILIES,
  type ImageLayer,
  type Layer,
  type Project,
  type ShapeLayer,
  type VideoLayer,
} from "../schemas/project";
import {
  BrandKitSchema,
  type BrandKit,
  type BrandKitSummary,
} from "../schemas/brand-kit";
import type { ProjectTemplateSummary } from "../persistence/types";
import { useEditorStore } from "../state/editor-store";
import {
  clearHistory,
  commitProject,
  redoProject,
  undoProject,
  useHistoryStore,
} from "../state/history-store";
import { useProjectStore } from "../state/project-store";
import { Icon } from "./Icon";
import { FloatingMenu } from "./FloatingMenu";
import {
  applyThemePreference,
  readThemePreference,
  resolveTheme,
  type ThemePreference,
} from "./theme";
import { activeTransientMenu, closeTransientMenus } from "./transient-menu";
import { NotificationHost, notify } from "./notifications";
import { hasSeenIntro, LandingOverlay } from "./LandingOverlay";
import { applyLayoutScene } from "../features/layouts/layout-scenes";
import {
  CANVAS_SIZE_PRESETS,
  canvasUsesSize,
  ratioLabel,
} from "../features/layouts/canvas-sizes";

type ImportIntent =
  | { type: "screenshot" }
  | { type: "background" }
  | { type: "logo" }
  | { type: "replace"; layerId: string };

type SaveState =
  "restoring" | "unsaved" | "saving" | "saved" | "unavailable" | "error";

/** The shortcut sheet is the only documentation of the shortcut router; keep both in one place. */
const SHORTCUT_ROWS = [
  { keys: "S", label: "Slide tool" },
  { keys: "M", label: "Mockup tool" },
  { keys: "T", label: "Text tool" },
  { keys: "A", label: "Animate audio" },
  { keys: "N", label: "New shot" },
  { keys: "⌘P", label: "Preview artboard" },
  { keys: "⇧P", label: "Performance mode" },
  { keys: "⇧/", label: "Shortcuts" },
  { keys: "Space", label: "Hold to pan" },
  { keys: "⌘Z", label: "Undo" },
  { keys: "⌘⇧Z", label: "Redo" },
  { keys: "⌘D", label: "Duplicate" },
  { keys: "Esc", label: "Back out" },
] as const;

const TEXT_PRESETS = [
  {
    id: "display",
    label: "Display",
    factor: 0.06,
    fontWeight: "bold" as const,
    lineHeight: 1.05,
    preview: 20,
  },
  {
    id: "title",
    label: "Title",
    factor: 0.04,
    fontWeight: "bold" as const,
    lineHeight: 1.1,
    preview: 17,
  },
  {
    id: "body",
    label: "Body",
    factor: 0.023,
    fontWeight: "normal" as const,
    lineHeight: 1.35,
    preview: 13,
  },
  {
    id: "caption",
    label: "Caption",
    factor: 0.015,
    fontWeight: "normal" as const,
    lineHeight: 1.4,
    preview: 11,
  },
] as const;

function layerNameFromFile(name: string, index: number): string {
  const cleanName = name.replace(/\.[^.]+$/, "").trim();
  return cleanName ? cleanName.slice(0, 72) : `Image ${index + 1}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function throwIfExportAborted(signal: AbortSignal): void {
  if (!signal.aborted) return;
  const error = new Error("Video export was cancelled.");
  error.name = "AbortError";
  throw error;
}

async function waitForScenePaint(signal: AbortSignal): Promise<void> {
  for (let frame = 0; frame < 2; frame += 1) {
    throwIfExportAborted(signal);
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
  }
  throwIfExportAborted(signal);
}

async function drawBlobToContext(
  blob: Blob,
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): Promise<void> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    try {
      context.drawImage(bitmap, 0, 0, width, height);
    } finally {
      bitmap.close();
    }
    return;
  }

  const url = URL.createObjectURL(blob);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error("A rendered animation frame could not be decoded."));
      image.src = url;
    });
    context.drawImage(image, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Typing must never trigger canvas shortcuts (G173). A keydown on a field, a text layer editor or any
 * contenteditable belongs to that field; everything else belongs to the shell.
 */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.closest("[data-typing]")) return true;
  return Boolean(
    target.closest(
      'input, textarea, select, [role="textbox"], [contenteditable="true"]',
    ),
  );
}

function getSaveStateLabel(state: SaveState): string {
  if (state === "restoring") return "RESTORING LOCAL PROJECT";
  if (state === "unsaved") return "UNSAVED CHANGES";
  if (state === "saving") return "SAVING LOCALLY";
  if (state === "saved") return "SAVED ON THIS DEVICE";
  if (state === "unavailable") return "LOCAL SAVE UNAVAILABLE";
  return "LOCAL SAVE ERROR";
}

export default function App() {
  const project = useProjectStore((state) => state.project);
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId);
  const zoom = useEditorStore((state) => state.zoom);
  const pan = useEditorStore((state) => state.pan);
  const assets = useEditorStore((state) => state.assets);
  const addAsset = useEditorStore((state) => state.addAsset);
  const selectLayer = useEditorStore((state) => state.selectLayer);
  const setZoom = useEditorStore((state) => state.setZoom);
  const setPan = useEditorStore((state) => state.setPan);
  const resetViewport = useEditorStore((state) => state.resetViewport);
  const pastCount = useHistoryStore((state) => state.past.length);
  const futureCount = useHistoryStore((state) => state.future.length);
  const [projects, setProjects] = useState<Project[]>([]);
  const [templates, setTemplates] = useState<ProjectTemplateSummary[]>([]);
  const [brandKits, setBrandKits] = useState<BrandKitSummary[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !hasSeenIntro());
  const [saveState, setSaveState] = useState<SaveState>("restoring");
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [importIntent, setImportIntent] = useState<ImportIntent>({
    type: "screenshot",
  });
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [projectOperationBusy, setProjectOperationBusy] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportProgress, setExportProgress] = useState<number | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [exportThumbnail, setExportThumbnail] = useState<string | null>(null);
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null);
  const zoomTriggerRef = useRef<HTMLButtonElement | null>(null);
  const tiltTriggerRef = useRef<HTMLButtonElement | null>(null);
  const timelineTime = useEditorStore((state) => state.timelineTime);
  const timelinePlaying = useEditorStore((state) => state.timelinePlaying);
  const audioAssetRef = useRef<ProjectAssetInput | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement>(null);
  const audioUrlRef = useRef<string | null>(null);
  const [paletteColors, setPaletteColors] = useState<string[]>([]);
  const [paletteSource, setPaletteSource] = useState<{
    layerId: string;
    assetId: string;
  } | null>(null);
  const [paletteBusy, setPaletteBusy] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const [sceneGroup, setSceneGroup] = useState<Konva.Group | null>(null);
  const [activeTab, setActiveTab] = useState<"slide" | "mockup" | "text" | "audio">(
    "mockup",
  );
  const [activeLayout, setActiveLayout] = useState<LayoutPresetId | null>(null);
  const [aspectMenuOpen, setAspectMenuOpen] = useState(false);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [tiltMenuOpen, setTiltMenuOpen] = useState(false);
  const [panelSheetOpen, setPanelSheetOpen] = useState(false);
  const [roomy, setRoomy] = useState(false);
  const [roomHintDismissed, setRoomHintDismissed] = useState(false);
  const [theme, setTheme] = useState<ThemePreference>(() => readThemePreference());
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">(() =>
    resolveTheme(readThemePreference()),
  );
  const [performanceMode, setPerformanceMode] = useState(() => {
    try {
      return (
        window.localStorage.getItem("screenwell.performance") ??
        window.localStorage.getItem("launch-studio.performance")
      ) === "true";
    } catch {
      return false;
    }
  });
  const [previewMode, setPreviewMode] = useState(false);
  // Screenshots land inside a device by default, like the reference; the inspector can switch it.
  const [defaultDevice, setDefaultDevice] = useState<DeviceId | "none">(() => {
    try {
      const stored =
        window.localStorage.getItem("screenwell.default-device") ??
        window.localStorage.getItem("launch-studio.default-device");
      // Stored choice wins; otherwise imports keep their plain media frame, matching the studio's
      // original behaviour. The inspector converts to a device in one step.
      if (stored === "none") return "none";
      return (stored as DeviceId | null) ?? "none";
    } catch {
      return "generic-browser";
    }
  });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aspectWidth, setAspectWidth] = useState(String(project.canvas.width));
  const [aspectHeight, setAspectHeight] = useState(
    String(project.canvas.height),
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const saveRevisionRef = useRef(0);
  const exportAbortRef = useRef<AbortController | null>(null);

  const enqueueSave = useCallback(
    (
      snapshot: Project,
      assetInputs: ReturnType<typeof toProjectAssetInputs>,
    ) => {
      const inputsWithAudio = audioAssetRef.current
        ? [...assetInputs, audioAssetRef.current]
        : assetInputs;
      const pending = saveQueueRef.current
        .catch(() => undefined)
        .then(() => localProjectRepository.saveProject(snapshot, inputsWithAudio));
      saveQueueRef.current = pending.then(
        () => undefined,
        () => undefined,
      );
      return pending;
    },
    [],
  );

  const refreshProjectList = async () => {
    const nextProjects = await localProjectRepository.listProjects();
    setProjects(nextProjects);
    return nextProjects;
  };

  const refreshTemplateList = async () => {
    const nextTemplates = await localProjectRepository.listTemplates();
    setTemplates(nextTemplates);
    return nextTemplates;
  };

  const refreshBrandKitList = async () => {
    const nextBrandKits = await localProjectRepository.listBrandKits();
    setBrandKits(nextBrandKits);
    return nextBrandKits;
  };

  const activateSavedProject = async (nextProject: Project) => {
    const restoredAssets = await restoreProjectAssets(
      nextProject.id,
      nextProject,
    );
    clearHistory();
    useProjectStore.getState().setProject(nextProject);
    useEditorStore.getState().replaceAssets(restoredAssets);
    selectLayer(null);
    resetViewport();
    const [savedProjects, savedTemplates, savedBrandKits] = await Promise.all([
      localProjectRepository.listProjects(),
      localProjectRepository.listTemplates(),
      localProjectRepository.listBrandKits(),
    ]);
    setProjects(savedProjects);
    setTemplates(savedTemplates);
    setBrandKits(savedBrandKits);
    setSaveState("saved");
    setImportError(null);
  };

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      try {
        let savedProjects = await localProjectRepository.listProjects();
        const [savedTemplates, savedBrandKits] = await Promise.all([
          localProjectRepository.listTemplates(),
          localProjectRepository.listBrandKits(),
        ]);
        if (savedProjects.length === 0) {
          const initialProject = useProjectStore.getState().project;
          await enqueueSave(initialProject, []);
          savedProjects = await localProjectRepository.listProjects();
        }
        const initialProject = savedProjects[0];
        if (!initialProject)
          throw new Error(
            "A local project could not be created in this browser.",
          );
        const restoredAssets = await restoreProjectAssets(
          initialProject.id,
          initialProject,
        );
        if (cancelled) {
          restoredAssets.forEach(disposeLocalAsset);
          return;
        }
        clearHistory();
        useProjectStore.getState().setProject(initialProject);
        useEditorStore.getState().replaceAssets(restoredAssets);
        setProjects(savedProjects);
        setTemplates(savedTemplates);
        setBrandKits(savedBrandKits);
        setSaveState("saved");
        setIsReady(true);
      } catch (error) {
        if (cancelled) return;
        const unavailable =
          error instanceof PersistenceError && error.code === "unavailable";
        setSaveState(unavailable ? "unavailable" : "error");
        setImportError(
          errorMessage(error, "The local project could not be restored."),
        );
        setIsReady(true);
      }
    };
    void restore();
    return () => {
      cancelled = true;
    };
  }, [enqueueSave]);

  useEffect(() => {
    if (!isReady) return;
    const snapshot = project;
    const assetInputs = toProjectAssetInputs(assets);
    const revision = ++saveRevisionRef.current;
    setSaveState("unsaved");
    const timeout = window.setTimeout(() => {
      setSaveState("saving");
      void enqueueSave(snapshot, assetInputs)
        .then(async () => {
          if (revision !== saveRevisionRef.current) return;
          const current = useProjectStore.getState().project;
          if (
            current.id !== snapshot.id ||
            current.updatedAt !== snapshot.updatedAt
          )
            return;
          await refreshProjectList();
          if (revision === saveRevisionRef.current) setSaveState("saved");
        })
        .catch((error: unknown) => {
          if (revision !== saveRevisionRef.current) return;
          setSaveState(
            error instanceof PersistenceError && error.code === "unavailable"
              ? "unavailable"
              : "error",
          );
          setImportError(
            errorMessage(
              error,
              "The project could not be saved locally. Export a portable copy to keep your work.",
            ),
          );
        });
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [assets, enqueueSave, isReady, project]);

  const saveCurrentProject = async () => {
    const currentProject = useProjectStore.getState().project;
    const currentAssets = toProjectAssetInputs(
      useEditorStore.getState().assets,
    );
    setSaveState("saving");
    await enqueueSave(currentProject, currentAssets);
    await refreshProjectList();
    setSaveState("saved");
  };

  const importFiles = useCallback(
    async (files: File[], intent: ImportIntent = { type: "screenshot" }) => {
      const mediaFiles = files.filter(
        (file) =>
          file.type.startsWith("image/") || file.type.startsWith("video/"),
      );
      const filesToProcess = mediaFiles.length > 0 ? mediaFiles : files;
      const requestedFiles =
        intent.type === "screenshot"
          ? filesToProcess
          : filesToProcess.slice(0, 1);
      setIsImporting(true);
      setImportError(null);

      for (const file of requestedFiles) {
        let asset: LocalMediaAsset | null = null;
        let assetStored = false;
        try {
          asset = file.type.startsWith("video/")
            ? await decodeVideoFile(file)
            : await decodeImageFile(
                file,
                intent.type === "background"
                  ? "background"
                  : intent.type === "logo"
                    ? "logo"
                    : "screenshot",
              );
          const current = useProjectStore.getState().project;

          if (asset.kind === "video") {
            if (intent.type !== "screenshot")
              throw new VideoImportError(
                "Videos can be added as clips, not used as backgrounds or device screens.",
              );
            if (current.layers.length >= 100)
              throw new VideoImportError(
                "This project has reached the 100-layer limit.",
              );
            const layer: VideoLayer = {
              id: createId("layer"),
              name: layerNameFromFile(asset.name, current.layers.length),
              type: "video",
              assetId: asset.id,
              width: asset.width,
              height: asset.height,
              duration: asset.duration,
              visible: true,
              locked: false,
              transform: getInitialImageTransform(
                current.canvas.width,
                current.canvas.height,
                asset.width,
                asset.height,
              ),
              shadow: {
                blur: 22,
                offsetX: 0,
                offsetY: 14,
                opacity: 0.16,
                color: "#273b45",
              },
            };
            const clipTimelineDuration = Math.max(
              0.25,
              Math.min(60, asset.duration),
            );
            const timeline = current.timeline
              ? {
                  ...current.timeline,
                  duration: Math.max(
                    current.timeline.duration,
                    clipTimelineDuration,
                  ),
                }
              : {
                  version: 1 as const,
                  duration: clipTimelineDuration,
                  frameRate: 30 as const,
                  tracks: [],
                };
            addAsset(asset);
            assetStored = true;
            commitProject({
              ...current,
              updatedAt: new Date().toISOString(),
              timeline,
              layers: [...current.layers, layer],
            });
            selectLayer(layer.id);
          } else if (intent.type === "screenshot" || intent.type === "logo") {
            if (current.layers.length >= 100)
              throw new ImageImportError(
                "This project has reached the 100-layer limit.",
              );
            const layer: Layer = {
              id: createId("layer"),
              name:
                intent.type === "logo"
                  ? "Brand logo"
                  : layerNameFromFile(asset.name, current.layers.length),
              type: "image",
              assetId: asset.id,
              visible: true,
              locked: false,
              transform: getInitialImageTransform(
                current.canvas.width,
                current.canvas.height,
                asset.width,
                asset.height,
              ),
              radius: 0,
              shadow: {
                blur: 22,
                offsetX: 0,
                offsetY: 14,
                opacity: 0.16,
                color: "#273b45",
              },
            };
            addAsset(asset);
            assetStored = true;
            const placed =
              defaultDevice === "none"
                ? layer
                : makeDeviceLayerFromImage(
                    layer as ImageLayer,
                    defaultDevice,
                    current,
                  );
            commitProject({
              ...current,
              updatedAt: new Date().toISOString(),
              layers: [...current.layers, placed],
            });
            selectLayer(placed.id);
          } else if (intent.type === "background") {
            addAsset(asset);
            assetStored = true;
            commitProject({
              ...current,
              updatedAt: new Date().toISOString(),
              canvas: {
                ...current.canvas,
                background: { type: "image", assetId: asset.id },
              },
            });
          } else {
            const targetLayer = current.layers.find(
              (layer) => layer.id === intent.layerId,
            );
            if (!targetLayer)
              throw new ImageImportError(
                "The selected layer no longer exists. Choose it again and retry.",
              );
            addAsset(asset);
            assetStored = true;
            commitProject({
              ...current,
              updatedAt: new Date().toISOString(),
              layers: current.layers.map((layer) => {
                if (layer.id !== intent.layerId) return layer;
                return layer.type === "device"
                  ? {
                      ...layer,
                      screen: { ...layer.screen, assetId: asset!.id },
                    }
                  : { ...layer, assetId: asset!.id };
              }),
            });
            selectLayer(targetLayer.id);
          }
        } catch (error) {
          if (asset && !assetStored) disposeLocalAsset(asset);
          if (asset && assetStored)
            useEditorStore.getState().removeAsset(asset.id);
          setImportError(
            errorMessage(error, "That image could not be imported."),
          );
        }
      }

      setIsImporting(false);
    },
    [addAsset, defaultDevice, selectLayer],
  );

  const addTextLayer = () => {
    const current = useProjectStore.getState().project;
    if (current.layers.length >= 100) {
      setImportError("This project has reached the 100-layer limit.");
      return;
    }
    const layer: Layer = {
      id: createId("layer"),
      name: "Headline",
      type: "text",
      visible: true,
      locked: false,
      transform: {
        x: current.canvas.width / 2,
        y: current.canvas.height / 2,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      },
      text: "Your headline",
      width: Math.min(900, Math.round(current.canvas.width * 0.76)),
      height: Math.min(240, Math.round(current.canvas.height * 0.34)),
      fontFamily: "Inter Variable",
      fontSize: Math.max(
        24,
        Math.min(96, Math.round(current.canvas.width * 0.07)),
      ),
      fontWeight: "bold",
      lineHeight: 1.15,
      align: "center",
      color: "#17252c",
    };
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: [...current.layers, layer],
    });
    selectLayer(layer.id);
    setImportError(null);
  };

  const applyTextPreset = (preset: (typeof TEXT_PRESETS)[number]) => {
    const current = useProjectStore.getState().project;
    const selected = useEditorStore.getState().selectedLayerId;
    const target = current.layers.find((layer) => layer.id === selected);
    if (!target || target.type !== "text") {
      setImportError("Select a text layer to apply a type preset.");
      return;
    }
    const fontSize = Math.max(
      12,
      Math.min(240, Math.round(current.canvas.width * preset.factor)),
    );
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) =>
        layer.id === target.id && layer.type === "text"
          ? {
              ...layer,
              fontSize,
              fontWeight: preset.fontWeight,
              lineHeight: preset.lineHeight,
            }
          : layer,
      ),
    });
    setImportError(null);
  };

  const addShapeLayer = (kind: ShapeLayer["kind"]) => {
    const current = useProjectStore.getState().project;
    if (current.layers.length >= 100) {
      setImportError("This project has reached the 100-layer limit.");
      return;
    }
    const shapeName = {
      rect: "Rectangle",
      ellipse: "Ellipse",
      line: "Line",
      arrow: "Arrow",
    }[kind];
    const layer: Layer = {
      id: createId("layer"),
      name: shapeName,
      type: "shape",
      visible: true,
      locked: false,
      transform: {
        x: current.canvas.width / 2,
        y: current.canvas.height / 2,
        scaleX: 1,
        scaleY: 1,
        rotation: 0,
      },
      kind,
      width:
        kind === "line" || kind === "arrow"
          ? Math.round(current.canvas.width * 0.36)
          : Math.round(current.canvas.width * 0.3),
      height:
        kind === "line"
          ? 2
          : kind === "arrow"
            ? Math.round(current.canvas.height * 0.18)
            : Math.round(current.canvas.height * 0.24),
      fill: kind === "line" || kind === "arrow" ? "transparent" : "#dbe8ff",
      stroke: "#4e74d8",
      strokeWidth: 4,
      opacity: 1,
      cornerRadius: 24,
    };
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: [...current.layers, layer],
    });
    selectLayer(layer.id);
    setImportError(null);
  };

  const deleteLayer = useCallback(
    (layerId: string) => {
      const current = useProjectStore.getState().project;
      commitProject({
        ...current,
        updatedAt: new Date().toISOString(),
        layers: current.layers.filter((layer) => layer.id !== layerId),
        ...(current.timeline
          ? {
              timeline: {
                ...current.timeline,
                tracks: current.timeline.tracks.filter(
                  (track) => track.layerId !== layerId,
                ),
              },
            }
          : {}),
      });
      if (useEditorStore.getState().selectedLayerId === layerId)
        selectLayer(null);
    },
    [selectLayer],
  );

  const replaceLayerAsDevice = (layerId: string, deviceId: DeviceId) => {
    const current = useProjectStore.getState().project;
    const layer = current.layers.find((item) => item.id === layerId);
    if (!layer || (layer.type !== "image" && layer.type !== "device")) return;
    const deviceLayer = makeDeviceLayerFromImage(layer, deviceId, current);
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((item) =>
        item.id === layerId ? deviceLayer : item,
      ),
    });
    selectLayer(layerId);
  };

  /**
   * A layout needs a screen. On an empty canvas the first import becomes that screen and the layout
   * applies around it, so "start with a layout" never dead-ends in a hint (G088, G089).
   */
  const applyLayout = async (
    presetId: LayoutPresetId,
    pendingFile?: File | null,
  ) => {
    let selectedId = useEditorStore.getState().selectedLayerId;
    if (!selectedId && pendingFile) {
      await importFiles([pendingFile], { type: "screenshot" });
      selectedId = useEditorStore.getState().selectedLayerId;
    }
    if (!selectedId) {
      openImagePicker({ type: "screenshot" });
      return;
    }
    const current = useProjectStore.getState().project;
    const sourceIndex = current.layers.findIndex(
      (layer) => layer.id === selectedId,
    );
    const next = applyLayoutScene(current, selectedId, presetId);
    if (next === current) return;
    if (next.layers.length > 100) {
      setImportError(
        "This layout would exceed the 100-layer project limit. Remove a few layers and try again.",
      );
      return;
    }
    try {
      commitProject(next);
      const firstLayer = next.layers[sourceIndex];
      selectLayer(firstLayer?.id ?? null);
      setActiveLayout(presetId);
      setImportError(null);
    } catch (error) {
      setImportError(errorMessage(error, "The layout could not be applied."));
    }
  };

  const moveLayer = (layerId: string, direction: -1 | 1) => {
    const current = useProjectStore.getState().project;
    const index = current.layers.findIndex((layer) => layer.id === layerId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= current.layers.length)
      return;
    const layers = [...current.layers];
    [layers[index], layers[nextIndex]] = [layers[nextIndex]!, layers[index]!];
    commitProject({ ...current, updatedAt: new Date().toISOString(), layers });
  };

  const toggleLayerVisibility = (layerId: string) => {
    const current = useProjectStore.getState().project;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) =>
        layer.id === layerId ? { ...layer, visible: !layer.visible } : layer,
      ),
    });
  };

  const openImagePicker = (intent: ImportIntent) => {
    setImportIntent(intent);
    fileInputRef.current?.click();
  };

  const extractPalette = async () => {
    const current = useProjectStore.getState().project;
    const selectedId = useEditorStore.getState().selectedLayerId;
    const selected = current.layers.find((layer) => layer.id === selectedId);
    const assetId =
      selected?.type === "device"
        ? selected.screen.assetId
        : selected?.type === "image"
          ? selected.assetId
          : undefined;
    const asset = assetId
      ? useEditorStore.getState().assets[assetId]
      : undefined;
    if (!selectedId || !asset) {
      setImportError("Select an image or device screen to extract its colors.");
      return;
    }
    setPaletteBusy(true);
    setPaletteColors([]);
    setPaletteSource(null);
    setImportError(null);
    try {
      const colors = await suggestPaletteFromImage(asset.image);
      if (colors.length === 0)
        throw new Error("No visible colors were found in that screen.");
      const latestProject = useProjectStore.getState().project;
      const latestSelectedId = useEditorStore.getState().selectedLayerId;
      const latestLayer = latestProject.layers.find(
        (layer) => layer.id === latestSelectedId,
      );
      const latestAssetId =
        latestLayer?.type === "device"
          ? latestLayer.screen.assetId
          : latestLayer?.type === "image"
            ? latestLayer.assetId
            : null;
      if (latestSelectedId !== selectedId || latestAssetId !== assetId) return;
      setPaletteColors(colors);
      setPaletteSource({ layerId: selectedId, assetId });
    } catch (error) {
      setImportError(
        errorMessage(error, "The screenshot palette could not be extracted."),
      );
    } finally {
      setPaletteBusy(false);
    }
  };

  const applyPaletteColor = (color: string) => {
    const current = useProjectStore.getState().project;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      canvas: { ...current.canvas, background: { type: "solid", color } },
    });
  };

  const applyPaletteGradient = () => {
    const current = useProjectStore.getState().project;
    const stops = paletteColors.slice(0, 6).map((color, index, colors) => ({
      offset: colors.length > 1 ? index / (colors.length - 1) : 0,
      color,
    }));
    if (stops.length < 2) return;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      canvas: {
        ...current.canvas,
        background: { type: "linear", angle: 45, stops },
      },
    });
  };

  const runProjectOperation = async (
    operation: () => Promise<void>,
  ): Promise<boolean> => {
    setProjectOperationBusy(true);
    setImportError(null);
    try {
      await operation();
      return true;
    } catch (error) {
      const unavailable =
        error instanceof PersistenceError && error.code === "unavailable";
      setSaveState(unavailable ? "unavailable" : "error");
      setImportError(
        errorMessage(
          error,
          "The local project operation could not be completed.",
        ),
      );
      return false;
    } finally {
      setProjectOperationBusy(false);
    }
  };

  const createProject = () =>
    runProjectOperation(async () => {
      await saveCurrentProject();
      const nextProject = createEmptyProject();
      await enqueueSave(nextProject, []);
      await activateSavedProject(nextProject);
      setProjectDialogOpen(false);
    });

  const openProject = (projectId: string) =>
    runProjectOperation(async () => {
      if (projectId === useProjectStore.getState().project.id) return;
      await saveCurrentProject();
      const nextProject = await localProjectRepository.loadProject(projectId);
      if (!nextProject)
        throw new Error(
          "That local project could not be found. Refresh the list and try again.",
        );
      await activateSavedProject(nextProject);
      setProjectDialogOpen(false);
    });

  const renameProject = (projectId: string, name: string) =>
    runProjectOperation(async () => {
      if (projectId === useProjectStore.getState().project.id)
        await saveCurrentProject();
      const renamed = await localProjectRepository.renameProject(
        projectId,
        name,
      );
      if (renamed.id === useProjectStore.getState().project.id)
        commitProject(renamed);
      await refreshProjectList();
    });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => resetViewport());
    return () => window.cancelAnimationFrame(frame);
  }, [resetViewport, roomy]);

  const deckSlides = (() => {
    if (!project.deckId) return [project];
    const members = projects
      .filter((item) => item.deckId === project.deckId)
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    return members.some((item) => item.id === project.id)
      ? members
      : [...members, project].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  })();

  const selectSlide = (slideId: string) => {
    if (slideId === project.id) return;
    const target = projects.find((item) => item.id === slideId);
    if (!target) return;
    void runProjectOperation(async () => {
      await saveCurrentProject();
      await activateSavedProject(target);
    });
  };

  const addSlide = () =>
    runProjectOperation(async () => {
      await saveCurrentProject();
      const current = useProjectStore.getState().project;
      const deckId = current.deckId ?? createId("deck");
      if (!current.deckId) {
        await enqueueSave({ ...current, deckId }, []);
      }
      const copy = await localProjectRepository.duplicateProject(current.id);
      const nextOrders = deckSlides.length + 1;
      const slide = await localProjectRepository.saveProject({
        ...copy,
        deckId,
        name: `${current.name.replace(/\s+\d+$/, "")} ${nextOrders}`.slice(0, 80),
      });
      await activateSavedProject(slide);
    });

  const duplicateProject = (projectId: string) =>
    runProjectOperation(async () => {
      if (projectId === useProjectStore.getState().project.id)
        await saveCurrentProject();
      const duplicate =
        await localProjectRepository.duplicateProject(projectId);
      await activateSavedProject(duplicate);
      setProjectDialogOpen(false);
    });

  const deleteProject = (projectId: string) =>
    runProjectOperation(async () => {
      const target = projects.find((item) => item.id === projectId);
      if (
        !window.confirm(
          `Delete “${target?.name ?? "this project"}” and its local media? This cannot be undone.`,
        )
      )
        return;
      const activeId = useProjectStore.getState().project.id;
      await localProjectRepository.deleteProject(projectId);
      let remaining = await refreshProjectList();
      if (activeId !== projectId) return;
      if (remaining.length === 0) {
        const nextProject = createEmptyProject();
        await enqueueSave(nextProject, []);
        remaining = await refreshProjectList();
        await activateSavedProject(nextProject);
      } else {
        const nextProject = await localProjectRepository.loadProject(
          remaining[0]!.id,
        );
        if (!nextProject)
          throw new Error("The next local project could not be opened.");
        await activateSavedProject(nextProject);
      }
    });

  const exportBundle = () =>
    runProjectOperation(async () => {
      const current = useProjectStore.getState().project;
      const currentAssets = toProjectAssetInputs(
        useEditorStore.getState().assets,
      );
      const bundle = await exportProjectBundle(current, currentAssets);
      downloadBlob(bundle, getProjectBundleFilename(current));
    });

  const importBundle = (file: File) =>
    runProjectOperation(async () => {
      await saveCurrentProject();
      const imported = await localProjectRepository.importProjectBundle(file);
      await activateSavedProject(imported);
      setProjectDialogOpen(false);
    });

  const saveTemplate = (name: string) =>
    runProjectOperation(async () => {
      const current = useProjectStore.getState().project;
      const currentAssets = toProjectAssetInputs(
        useEditorStore.getState().assets,
      );
      await localProjectRepository.saveTemplate(name, current, currentAssets);
      await refreshTemplateList();
    });

  const useTemplate = (templateId: string) =>
    runProjectOperation(async () => {
      await saveCurrentProject();
      const nextProject =
        await localProjectRepository.createProjectFromTemplate(templateId);
      await activateSavedProject(nextProject);
      setProjectDialogOpen(false);
    });

  const applyStarter = (templateId: string) =>
    runProjectOperation(async () => {
      const current = useProjectStore.getState().project;
      const selectedId = useEditorStore.getState().selectedLayerId;
      const application = applyStarterTemplate(current, selectedId, templateId);
      if (!application)
        throw new Error(
          "Select an unlocked image or device layer and make sure the project has room for this layout.",
        );
      commitProject(application.project);
      selectLayer(application.selectedLayerId);
    });

  const deleteTemplate = (templateId: string) =>
    runProjectOperation(async () => {
      const target = templates.find((template) => template.id === templateId);
      if (
        !window.confirm(
          `Delete “${target?.name ?? "this template"}” from your local library? This cannot be undone.`,
        )
      )
        return;
      await localProjectRepository.deleteTemplate(templateId);
      await refreshTemplateList();
    });

  const saveBrandKit = (name: string) =>
    runProjectOperation(async () => {
      const current = useProjectStore.getState().project;
      const currentAssets = useEditorStore.getState().assets;
      const logoLayer = current.layers.find(
        (layer): layer is ImageLayer =>
          layer.type === "image" &&
          currentAssets[layer.assetId]?.kind === "logo",
      );
      const candidateLogo = logoLayer
        ? currentAssets[logoLayer.assetId]
        : undefined;
      const logoAsset =
        candidateLogo?.kind === "logo" ? candidateLogo : undefined;
      const textLayer = current.layers.find((layer) => layer.type === "text");
      const colorShape = current.layers.find(
        (layer): layer is ShapeLayer =>
          layer.type === "shape" && layer.fill !== "transparent",
      );
      const background = current.canvas.background;
      const backgroundColor =
        background.type === "solid"
          ? background.color
          : background.type === "linear" || background.type === "radial"
            ? (background.stops[0]?.color ?? "#f6f8f6")
            : "#f6f8f6";
      const brandKit: BrandKit = BrandKitSchema.parse({
        formatVersion: 1,
        id: createId("brand"),
        name,
        createdAt: new Date().toISOString(),
        colors: {
          primary:
            colorShape?.fill !== undefined && colorShape.fill !== "transparent"
              ? colorShape.fill
              : "#3d70e8",
          secondary: colorShape?.stroke ?? "#2c58be",
          background: backgroundColor,
          foreground: textLayer?.color ?? "#17252c",
        },
        fontFamily: textLayer?.fontFamily ?? TEXT_FONT_FAMILIES[0],
        logoAsset: logoAsset
          ? {
              id: logoAsset.id,
              name: logoAsset.name,
              kind: "logo",
              mime: logoAsset.mime,
              width: logoAsset.width,
              height: logoAsset.height,
              blob: logoAsset.blob,
              createdAt: logoAsset.createdAt,
            }
          : null,
        logoPlacement:
          logoAsset && logoLayer
            ? {
                xRatio: Math.max(
                  0,
                  Math.min(1, logoLayer.transform.x / current.canvas.width),
                ),
                yRatio: Math.max(
                  0,
                  Math.min(1, logoLayer.transform.y / current.canvas.height),
                ),
                widthRatio: Math.max(
                  0.000001,
                  Math.min(
                    65_536,
                    (logoAsset.width * logoLayer.transform.scaleX) /
                      current.canvas.width,
                  ),
                ),
                heightRatio: Math.max(
                  0.000001,
                  Math.min(
                    65_536,
                    (logoAsset.height * logoLayer.transform.scaleY) /
                      current.canvas.height,
                  ),
                ),
                rotation: logoLayer.transform.rotation,
              }
            : null,
      });
      await localProjectRepository.saveBrandKit(brandKit);
      await refreshBrandKitList();
    });

  const useBrandKit = (brandKitId: string) =>
    runProjectOperation(async () => {
      await saveCurrentProject();
      const brandKit = await localProjectRepository.loadBrandKit(brandKitId);
      if (!brandKit)
        throw new Error(
          "That brand kit could not be found. Refresh the library and try again.",
        );
      const current = useProjectStore.getState().project;
      const existingLogoLayerId = brandKit.logoAsset
        ? current.layers.find(
            (layer) =>
              layer.type === "image" &&
              layer.assetId === brandKit.logoAsset?.id,
          )?.id
        : undefined;
      if (
        brandKit.logoAsset &&
        !existingLogoLayerId &&
        current.layers.length >= 100
      ) {
        throw new Error(
          "This project has reached the 100-layer limit. Remove a layer before applying a kit with a logo.",
        );
      }
      let logoAsset: LocalMediaAsset | null = null;
      if (brandKit.logoAsset) {
        const existing =
          useEditorStore.getState().assets[brandKit.logoAsset.id];
        if (existing && existing.kind !== "logo")
          throw new Error(
            "A different local asset already uses this brand logo ID.",
          );
        logoAsset =
          existing ?? (await restoreLocalImageAsset(brandKit.logoAsset));
        if (!existing) useEditorStore.getState().addAsset(logoAsset);
      }

      const placement = brandKit.logoPlacement ?? {
        xRatio: 0.88,
        yRatio: 0.12,
        widthRatio: 0.16,
        heightRatio: 0.08,
        rotation: 0,
      };
      const logoScaleX = logoAsset
        ? Math.max(
            0.02,
            Math.min(
              8,
              (current.canvas.width * placement.widthRatio) / logoAsset.width,
            ),
          )
        : 1;
      const logoScaleY = logoAsset
        ? Math.max(
            0.02,
            Math.min(
              8,
              (current.canvas.height * placement.heightRatio) /
                logoAsset.height,
            ),
          )
        : 1;
      let logoLayerId: string | null = null;
      const layers: Layer[] = current.layers.map((layer) => {
        if (layer.type === "text") {
          return {
            ...layer,
            color: brandKit.colors.foreground,
            fontFamily: brandKit.fontFamily,
          };
        }
        if (layer.type === "shape") {
          return {
            ...layer,
            fill:
              layer.fill === "transparent"
                ? "transparent"
                : brandKit.colors.primary,
            stroke: brandKit.colors.secondary,
          };
        }
        if (
          layer.type === "image" &&
          brandKit.logoAsset &&
          layer.assetId === brandKit.logoAsset.id &&
          logoAsset
        ) {
          logoLayerId = layer.id;
          return {
            ...layer,
            name: "Brand logo",
            transform: {
              x: placement.xRatio * current.canvas.width,
              y: placement.yRatio * current.canvas.height,
              scaleX: logoScaleX,
              scaleY: logoScaleY,
              rotation: placement.rotation,
            },
          };
        }
        return layer;
      });
      if (logoAsset && brandKit.logoAsset && !logoLayerId) {
        const newLogoLayer: Layer = {
          id: createId("layer"),
          name: "Brand logo",
          type: "image",
          assetId: brandKit.logoAsset.id,
          visible: true,
          locked: false,
          transform: {
            x: placement.xRatio * current.canvas.width,
            y: placement.yRatio * current.canvas.height,
            scaleX: logoScaleX,
            scaleY: logoScaleY,
            rotation: placement.rotation,
          },
          radius: 0,
          shadow: {
            blur: 0,
            offsetX: 0,
            offsetY: 0,
            opacity: 0,
            color: "#000000",
          },
        };
        layers.push(newLogoLayer);
        logoLayerId = newLogoLayer.id;
      }

      commitProject({
        ...current,
        updatedAt: new Date().toISOString(),
        canvas: {
          ...current.canvas,
          background: { type: "solid", color: brandKit.colors.background },
        },
        layers,
      });
      selectLayer(logoLayerId ?? useEditorStore.getState().selectedLayerId);
      setProjectDialogOpen(false);
    });

  const deleteBrandKit = (brandKitId: string) =>
    runProjectOperation(async () => {
      const target = brandKits.find((kit) => kit.id === brandKitId);
      if (
        !window.confirm(
          `Delete “${target?.name ?? "this brand kit"}” from your local library? This cannot be undone.`,
        )
      )
        return;
      await localProjectRepository.deleteBrandKit(brandKitId);
      await refreshBrandKitList();
    });

  const onSceneGroup = useCallback(
    (group: Konva.Group | null) => setSceneGroup(group),
    [],
  );

  useEffect(() => {
    if (!exportDialogOpen || !sceneGroup) {
      setExportThumbnail(null);
      return;
    }
    let cancelled = false;
    let objectUrl: string | null = null;
    const current = useProjectStore.getState().project;
    const width = 168;
    const height = Math.max(1, Math.round((width * current.canvas.height) / current.canvas.width));
    void exportStaticImage(sceneGroup, {
      sourceWidth: current.canvas.width,
      sourceHeight: current.canvas.height,
      width,
      height,
      format: "png",
      quality: 1,
    })
      .then((result) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(result.blob);
        setExportThumbnail(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setExportThumbnail(null);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [exportDialogOpen, sceneGroup]);

  const importAudio = async (file: File) => {
    setImportError(null);
    try {
      const decoded = await decodeAudioFile(file);
      const assetId = createId("asset");
      const current = useProjectStore.getState().project;
      audioAssetRef.current = {
        id: assetId,
        kind: "audio",
        mime: decoded.mime,
        width: 1,
        height: 1,
        blob: file,
      };
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = decoded.url;
      decoded.element.volume = current.audio?.volume ?? 1;
      setAudioElement(decoded.element);
      commitProject({
        ...current,
        updatedAt: new Date().toISOString(),
        audio: {
          assetId,
          name: file.name.replace(/\.[^.]+$/, "") || "Audio",
          duration: decoded.duration,
          offset: 0,
          volume: current.audio?.volume ?? 1,
        },
      });
    } catch (error) {
      setImportError(errorMessage(error, "That audio file could not be imported."));
    }
  };

  const removeAudio = () => {
    const current = useProjectStore.getState().project;
    audioAssetRef.current = null;
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    audioUrlRef.current = null;
    setAudioElement(null);
    commitProject({ ...current, updatedAt: new Date().toISOString(), audio: undefined });
  };

  const updateAudio = (changes: Partial<NonNullable<Project["audio"]>>) => {
    const current = useProjectStore.getState().project;
    if (!current.audio) return;
    const next = { ...current.audio, ...changes };
    if (audioElement && changes.volume !== undefined) audioElement.volume = next.volume;
    commitProject({ ...current, updatedAt: new Date().toISOString(), audio: next });
  };

  useEffect(() => {
    if (!project.audio) {
      setAudioElement(null);
      return;
    }
    if (audioElement) return;
    let cancelled = false;
    void localProjectRepository
      .listAssets(project.id)
      .then((assets) => {
        if (cancelled) return;
        const stored = assets.find((asset) => asset.id === project.audio?.assetId);
        if (!stored) return;
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
        const url = URL.createObjectURL(stored.blob);
        audioUrlRef.current = url;
        const element = new Audio(url);
        element.preload = "auto";
        element.volume = project.audio?.volume ?? 1;
        setAudioElement(element);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [audioElement, project.audio, project.id]);

  useEffect(() => {
    if (!audioElement || !project.audio) return;
    const offset = project.audio.offset;
    const target = Math.max(0, timelineTime - offset);
    if (Math.abs(audioElement.currentTime - target) > 0.25) {
      audioElement.currentTime = Math.min(target, project.audio.duration || target);
    }
    audioElement.volume = project.audio.volume;
    if (timelinePlaying) {
      void audioElement.play().catch(() => undefined);
    } else {
      audioElement.pause();
    }
  }, [audioElement, project.audio, timelinePlaying, timelineTime]);

  const copyImage = async (request: ExportRequest) => {
    if (!sceneGroup) {
      setExportError(
        "The artboard is not ready to render yet. Try again in a moment.",
      );
      return;
    }
    if (
      typeof navigator === "undefined" ||
      !navigator.clipboard ||
      typeof ClipboardItem === "undefined"
    ) {
      setExportError(
        "This browser cannot copy images to the clipboard. Download instead.",
      );
      return;
    }
    setExportBusy(true);
    setExportError(null);
    setExportNotice(null);
    try {
      const current = useProjectStore.getState().project;
      const result = await exportStaticImage(sceneGroup, {
        sourceWidth: current.canvas.width,
        sourceHeight: current.canvas.height,
        width: request.width,
        height: request.height,
        format: "png",
        quality: 1,
        watermark: request.watermark ?? null,
      });
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": result.blob }),
      ]);
      setExportNotice(
        `${result.width} × ${result.height} PNG copied to the clipboard.`,
      );
      setExportDialogOpen(false);
    } catch {
      setExportError("The image could not be copied. Download it instead.");
    } finally {
      setExportBusy(false);
    }
  };

  const exportImage = async (request: ExportRequest) => {
    if (!sceneGroup) {
      setExportError(
        "The artboard is not ready to render yet. Try again in a moment.",
      );
      return;
    }
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportBusy(true);
    setExportProgress(null);
    setExportError(null);
    setExportNotice(null);
    try {
      const current = useProjectStore.getState().project;
      const result = await exportStaticImage(sceneGroup, {
        sourceWidth: current.canvas.width,
        sourceHeight: current.canvas.height,
        width: request.width,
        height: request.height,
        format: request.format,
        quality: request.quality,
        watermark: request.watermark ?? null,
        signal: controller.signal,
      });
      const extension = result.format === "jpeg" ? "jpg" : result.format;
      const filename = `${current.name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") || "screenwell-visual"}-${result.width}x${result.height}.${extension}`;
      downloadBlob(result.blob, filename);
      setExportNotice(
        result.usedFallback
          ? `This browser could not encode ${request.format.toUpperCase()}; a PNG copy was downloaded instead.`
          : `${result.width} × ${result.height} ${result.format.toUpperCase()} downloaded.`,
      );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setExportNotice("Export cancelled. No file was saved.");
      } else {
        setExportError(
          errorMessage(
            error,
            "The image could not be exported. Try a smaller output size.",
          ),
        );
      }
    } finally {
      if (exportAbortRef.current === controller) exportAbortRef.current = null;
      setExportBusy(false);
    }
  };

  const exportVideo = async (request: ExportVideoRequest) => {
    if (!sceneGroup) {
      setExportError(
        "The artboard is not ready to render yet. Try again in a moment.",
      );
      return;
    }
    const current = useProjectStore.getState().project;
    const timeline = current.timeline;
    const hasVideoLayer = current.layers.some(
      (layer) => layer.type === "video",
    );
    const hasAudio = Boolean(current.audio);
    if (!hasAudio && (!timeline || (!timeline.tracks.length && !hasVideoLayer))) {
      setExportError(
        "Add a video clip, audio track, or animated layer before exporting a video.",
      );
      return;
    }

    const editor = useEditorStore.getState();
    const previousTime = editor.timelineTime;
    const wasPlaying = editor.timelinePlaying;
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportBusy(true);
    setExportProgress(0);
    setExportError(null);
    setExportNotice(null);
    editor.setTimelinePlaying(false);

    try {
      let audioTrack: { buffer: AudioBuffer; offset: number; volume: number } | undefined;
      if (current.audio && request.format !== "gif") {
        try {
          const stored = await localProjectRepository.listAssets(current.id);
          const asset = stored.find((item) => item.id === current.audio?.assetId);
          if (asset) {
            const context = new AudioContext();
            const buffer = await context.decodeAudioData(await asset.blob.arrayBuffer());
            audioTrack = {
              buffer,
              offset: current.audio.offset,
              volume: current.audio.volume,
            };
            void context.close();
          }
        } catch {
          audioTrack = undefined;
        }
      }

      const result = await exportTimelineVideo({
        width: request.width,
        height: request.height,
        duration:
          request.format === "gif"
            ? request.gifDuration
            : (timeline?.duration ?? 5),
        frameRate: timeline?.frameRate ?? 30,
        format: request.format,
        ...(audioTrack ? { audio: audioTrack } : {}),
        gifFrameRate: request.gifFrameRate,
        gifColorCount: request.gifColorCount,
        signal: controller.signal,
        onProgress: setExportProgress,
        renderFrame: async (time, canvas, context) => {
          useEditorStore.getState().setTimelineTime(time);
          await Promise.all(
            current.layers.flatMap((layer) => {
              if (layer.type !== "video") return [];
              const asset = useEditorStore.getState().assets[layer.assetId];
              return asset?.kind === "video"
                ? [seekVideoFrame(asset.video, time, controller.signal)]
                : [];
            }),
          );
          sceneGroup.getLayer()?.batchDraw();
          await waitForScenePaint(controller.signal);
          const frame = await exportStaticImage(sceneGroup, {
            sourceWidth: current.canvas.width,
            sourceHeight: current.canvas.height,
            width: request.width,
            height: request.height,
            format: "png",
            quality: 1,
            signal: controller.signal,
          });
          throwIfExportAborted(controller.signal);
          await drawBlobToContext(
            frame.blob,
            context,
            canvas.width,
            canvas.height,
          );
          throwIfExportAborted(controller.signal);
        },
      });
      const projectName =
        current.name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") ||
        "screenwell-visual";
      downloadBlob(
        result.blob,
        `${projectName}-${result.width}x${result.height}.${result.format}`,
      );
      setExportNotice(
        `${result.width} × ${result.height} ${result.format.toUpperCase()} ${result.format === "gif" ? "animation" : "video"} downloaded.`,
      );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setExportNotice("Export cancelled. No file was saved.");
      } else {
        setExportError(
          errorMessage(
            error,
            "The video could not be exported. Try a smaller output size or another format.",
          ),
        );
      }
    } finally {
      useEditorStore.getState().setTimelineTime(previousTime);
      useEditorStore.getState().setTimelinePlaying(wasPlaying);
      if (exportAbortRef.current === controller) exportAbortRef.current = null;
      setExportBusy(false);
    }
  };

  const exportBatch = async (request: ExportBatchRequest) => {
    if (!sceneGroup) {
      setExportError(
        "The artboard is not ready to render yet. Try again in a moment.",
      );
      return;
    }
    const current = useProjectStore.getState().project;
    const targetLayer = current.layers.find(
      (layer) => layer.id === selectedLayerId,
    );
    if (!targetLayer || targetLayer.type !== "image") {
      setExportError(
        "Select an image layer to use as the batch screenshot target.",
      );
      return;
    }

    const currentAssets = useEditorStore.getState().assets;
    if (getBatchImageSources(current, currentAssets).length < 2) {
      setExportError("Add at least two screenshot layers to generate a batch.");
      return;
    }
    const controller = new AbortController();
    exportAbortRef.current = controller;
    setExportBusy(true);
    setExportProgress(0);
    setExportError(null);
    setExportNotice(null);

    try {
      const result = await exportBatchImageZip(
        sceneGroup,
        current,
        currentAssets,
        targetLayer.id,
        {
          width: request.width,
          height: request.height,
          format: request.format,
          quality: request.quality,
          watermark: request.watermark ?? null,
          signal: controller.signal,
          onProgress: setExportProgress,
        },
      );
      const projectName =
        current.name.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "") ||
        "screenwell-visual";
      downloadBlob(result.blob, `${projectName}-${result.count}-images.zip`);
      setExportNotice(
        `${result.count} ${result.format.toUpperCase()} images downloaded as ZIP.`,
      );
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        setExportNotice("Export cancelled. No file was saved.");
      } else {
        setExportError(
          errorMessage(
            error,
            "The batch could not be rendered. Reduce its size and try again.",
          ),
        );
      }
    } finally {
      if (exportAbortRef.current === controller) exportAbortRef.current = null;
      setExportBusy(false);
    }
  };

  const cancelExport = () => {
    exportAbortRef.current?.abort();
    setExportNotice("Cancelling export…");
  };

  useEffect(() => {
    if (
      selectedLayerId &&
      !project.layers.some((layer) => layer.id === selectedLayerId)
    )
      selectLayer(null);
  }, [project.layers, selectLayer, selectedLayerId]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.matches(
          'input, textarea, select, button, [contenteditable="true"]',
        )
      )
        return;
      const files = Array.from(event.clipboardData?.items ?? [])
        .filter(
          (item) => item.kind === "file" && item.type.startsWith("image/"),
        )
        .map((item) => item.getAsFile())
        .filter((file): file is File => file !== null);
      if (files.length) {
        event.preventDefault();
        void importFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [importFiles]);

  useEffect(
    () => () => {
      Object.values(useEditorStore.getState().assets).forEach(
        disposeLocalAsset,
      );
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Typing anywhere (text layers, search fields, inspectors) belongs to the field, not the shell.
      if (isTypingTarget(event.target)) return;

      const key = event.key.toLowerCase();
      const command = event.metaKey || event.ctrlKey;
      // A dialog owns the keyboard while it is open; only Escape reaches the shell.
      if (
        (settingsOpen || projectDialogOpen || exportDialogOpen) &&
        event.key !== "Escape"
      )
        return;

      if (command) {
        if (key === "z") {
          event.preventDefault();
          if (event.shiftKey) redoProject();
          else undoProject();
          return;
        }
        if (key === "y") {
          event.preventDefault();
          redoProject();
          return;
        }
        if (key === "d") {
          const current = useProjectStore.getState().project;
          const selected = useEditorStore.getState().selectedLayerId;
          const layer = current.layers.find((item) => item.id === selected);
          if (!layer) return;
          event.preventDefault();
          if (current.layers.length >= 100) {
            notify("This project has reached the 100-layer limit.", "error");
            return;
          }
          const copy = {
            ...layer,
            id: createId("layer"),
            name: `${layer.name} copy`.slice(0, 80),
            transform: {
              ...layer.transform,
              x: layer.transform.x + 24,
              y: layer.transform.y + 24,
            },
          } as Layer;
          commitProject({
            ...current,
            updatedAt: new Date().toISOString(),
            layers: [...current.layers, copy],
          });
          selectLayer(copy.id);
          return;
        }
        // ⌘/Ctrl+P previews the artboard the way a viewer sees it.
        if (key === "p") {
          event.preventDefault();
          setPreviewMode((value) => !value);
          return;
        }
        return;
      }

      if (event.key === "Escape") {
        // Escape always backs out one step: an open menu or sheet first, then any preview, then the selection.
        if (activeTransientMenu()) {
          closeTransientMenus();
          return;
        }
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (previewMode) {
          setPreviewMode(false);
          return;
        }
        if (panelSheetOpen) {
          setPanelSheetOpen(false);
          return;
        }
        selectLayer(null);
        return;
      }

      if (event.key === "?" || (key === "/" && event.shiftKey)) {
        event.preventDefault();
        setShortcutsOpen((open) => !open);
        return;
      }
      if (key === "s" || key === "m" || key === "t") {
        event.preventDefault();
        setTimelineOpen(false);
        setActiveTab(key === "s" ? "slide" : key === "m" ? "mockup" : "text");
        return;
      }
      if (key === "a") {
        event.preventDefault();
        setActiveTab("audio");
        return;
      }
      if (key === "n") {
        event.preventDefault();
        void createProject();
        return;
      }
      if (key === "delete" || key === "backspace") {
        const selected = useEditorStore.getState().selectedLayerId;
        const layer = useProjectStore
          .getState()
          .project.layers.find((item) => item.id === selected);
        // Only idle shapes disappear from the canvas; typed text is never destroyed by muscle memory.
        if (selected && layer?.type !== "text") {
          event.preventDefault();
          deleteLayer(selected);
        }
        return;
      }
      if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key) &&
        !event.repeat
      ) {
        const current = useProjectStore.getState().project;
        const selected = useEditorStore.getState().selectedLayerId;
        const layer = current.layers.find((item) => item.id === selected);
        if (!layer || layer.locked) return;
        event.preventDefault();
        const distance = event.shiftKey ? 10 : 1;
        const delta =
          key === "arrowleft"
            ? { x: -distance }
            : key === "arrowright"
              ? { x: distance }
              : key === "arrowup"
                ? { y: -distance }
                : { y: distance };
        commitProject(updateLayerTransform(current, layer.id, delta));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteLayer, exportDialogOpen, panelSheetOpen, previewMode, projectDialogOpen, selectLayer, settingsOpen, shortcutsOpen, timelineOpen]);

  const layers = project.layers;
  const selectedLayer = layers.find((layer) => layer.id === selectedLayerId);
  const selectedSourceAssetId =
    selectedLayer?.type === "device"
      ? selectedLayer.screen.assetId
      : selectedLayer?.type === "image"
        ? selectedLayer.assetId
        : null;
  const visiblePaletteColors =
    paletteSource !== null &&
    paletteSource.layerId === selectedLayer?.id &&
    paletteSource.assetId === selectedSourceAssetId
      ? paletteColors
      : [];

  useEffect(() => {
    applyThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    const resolved = resolveTheme(theme);
    setResolvedTheme(resolved);
    if (theme !== "auto" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setResolvedTheme(query.matches ? "dark" : "light");
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "screenwell.performance",
        String(performanceMode),
      );
      window.localStorage.setItem(
        "screenwell.default-device",
        defaultDevice,
      );
    } catch {
      // A private window may refuse storage; the choices still apply this session.
    }
  }, [performanceMode, defaultDevice]);

  useEffect(() => {
    setPaletteColors([]);
    setPaletteSource(null);
  }, [selectedLayer?.id, selectedSourceAssetId]);

  const aspectRatioLabel = ratioLabel(project.canvas.width, project.canvas.height);

  const applyAspectSize = (width: number, height: number) => {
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
      commitProject(
        updateCanvasSize(useProjectStore.getState().project, width, height),
      );
      resetViewport();
      setImportError(null);
      setAspectMenuOpen(false);
    } catch (error) {
      setImportError(errorMessage(error, "Canvas size could not be updated."));
    }
  };

  const selectedDeviceLayer =
    selectedLayer?.type === "device" ? selectedLayer : undefined;
  const stageDevice3D =
    selectedDeviceLayer?.render3d ?? DEFAULT_DEVICE_3D_SETTINGS;
  const tiltActive = selectedDeviceLayer?.renderMode === "3d";

  useEffect(() => {
    if (!zoomMenuOpen && !tiltMenuOpen && !aspectMenuOpen) return;
    const closeMenus = () => {
      setZoomMenuOpen(false);
      setTiltMenuOpen(false);
      setAspectMenuOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(".zoom-control, .tilt-control, .aspect-control")
      )
        return;
      closeMenus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [zoomMenuOpen, tiltMenuOpen, aspectMenuOpen]);

  // Escape lets a selection go, so the inspector returns to the shot-level view without hunting
  // for a close control.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isReady || introOpen) return;
      if (settingsOpen || projectDialogOpen || exportDialogOpen) return;
      if (!useEditorStore.getState().selectedLayerId) return;
      if (activeTransientMenu()) return;
      event.preventDefault();
      setShortcutsOpen(false);
      setPreviewMode(false);
      setTimelineOpen(false);
      useEditorStore.getState().selectLayer(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exportDialogOpen, introOpen, isReady, projectDialogOpen, settingsOpen]);

  const openTiltMenu = () => {
    if (tiltMenuOpen) {
      setTiltMenuOpen(false);
      return;
    }
    setZoomMenuOpen(false);
    setAspectMenuOpen(false);
    const current = useProjectStore.getState().project;
    const selectedId = useEditorStore.getState().selectedLayerId;
    const target = current.layers.find((layer) => layer.id === selectedId);
    // The menu always opens and explains itself inside, so Tilt is never a dead control.
    if (!target || target.type !== "device") {
      setImportError(null);
      setTiltMenuOpen(true);
      return;
    }
    if (target.renderMode !== "3d") {
      commitProject({
        ...current,
        updatedAt: new Date().toISOString(),
        layers: current.layers.map((layer) =>
          layer.id === target.id && layer.type === "device"
            ? {
                ...layer,
                renderMode: "3d",
                render3d: layer.render3d ?? DEFAULT_DEVICE_3D_SETTINGS,
              }
            : layer,
        ),
      });
    }
    setTiltMenuOpen(true);
  };

  const setDeviceTilt = (key: "rotationX" | "rotationY", value: number) => {
    const current = useProjectStore.getState().project;
    const selectedId = useEditorStore.getState().selectedLayerId;
    const target = current.layers.find((layer) => layer.id === selectedId);
    if (!target || target.type !== "device") return;
    commitProject({
      ...current,
      updatedAt: new Date().toISOString(),
      layers: current.layers.map((layer) =>
        layer.id === target.id && layer.type === "device"
          ? {
              ...layer,
              renderMode: "3d",
              render3d: {
                ...(layer.render3d ?? DEFAULT_DEVICE_3D_SETTINGS),
                [key]: value,
              },
            }
          : layer,
      ),
    });
  };

  return (
    <div
      className={`app-shell${isDraggingFile ? " is-file-hovering" : ""}${introOpen && isReady ? " is-intro-open" : ""}${timelineOpen ? " is-timeline-open" : ""}${roomy ? " is-roomy" : ""}`}
      onDragEnter={(event) => {
        if (Array.from(event.dataTransfer.types).includes("Files"))
          setIsDraggingFile(true);
      }}
      onDragOver={(event) => {
        if (Array.from(event.dataTransfer.types).includes("Files"))
          event.preventDefault();
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setIsDraggingFile(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDraggingFile(false);
        void importFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
        multiple
        aria-label="Select a media file"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          if (files.length) void importFiles(files, importIntent);
          event.currentTarget.value = "";
        }}
      />
      <header className="topbar">
        <div className="topbar-cluster">
          <button
            className="pill pill-soft app-menu-button"
            type="button"
            disabled={!isReady}
            onClick={() => setProjectDialogOpen(true)}
            aria-label={`Manage project: ${project.name}`}
          >
            <Icon name="chevron" size={13} className="save-pill-back" />
            <span className="save-pill-label">
              {saveState === "saved" && project.layers.length > 0
                ? "Saved"
                : saveState === "saving"
                  ? "Saving"
                  : saveState === "unsaved" || saveState === "saved"
                    ? "Not saved"
                    : saveState === "restoring"
                      ? "Opening"
                      : saveState === "unavailable"
                        ? "Local save off"
                        : "Save error"}
            </span>
            {(saveState !== "saved" || project.layers.length === 0) && (
              <span className="save-pill-dot" aria-hidden="true" />
            )}
          </button>
          <button
            className="pill pill-primary navbar-new-shot-button"
            type="button"
            disabled={!isReady}
            onClick={() => void createProject()}
          >
            <Icon name="plus" size={16} /> New shot
          </button>
          <button
            className="pill mobile-panel-button"
            type="button"
            aria-expanded={panelSheetOpen}
            onClick={() => setPanelSheetOpen((open) => !open)}
          >
            Controls
          </button>
        </div>
        <div className="topbar-tools">
          <div className="tool-cluster" aria-label="Edit history">
            <button
              className="pill-icon"
              type="button"
              aria-label="Undo"
              title="Undo (⌘Z)"
              disabled={!pastCount}
              onClick={undoProject}
            >
              <Icon name="undo" />
            </button>
            <button
              className="pill-icon"
              type="button"
              aria-label="Redo"
              title="Redo (⌘⇧Z)"
              disabled={!futureCount}
              onClick={redoProject}
            >
              <Icon name="redo" />
            </button>
          </div>
          <div className="topbar-command-cluster" role="group" aria-label="Workspace">
            <button
              className="pill-icon"
              type="button"
              aria-label="Keyboard shortcuts"
              aria-haspopup="dialog"
              aria-expanded={shortcutsOpen}
              aria-controls="shortcuts-menu"
              title="Shortcuts (⇧/)"
              onClick={() => setShortcutsOpen((open) => !open)}
            >
              <Icon name="command" size={16} />
            </button>
            <button
              className="pill-icon"
              type="button"
              aria-label="Performance mode"
              aria-pressed={performanceMode}
              title="Performance mode (⇧P)"
              onClick={() => setPerformanceMode((value) => !value)}
            >
              <Icon name="bolt" size={16} />
            </button>
            <button
              className="pill-icon"
              type="button"
              aria-label="Preview artboard"
              aria-pressed={previewMode}
              title="Preview (⌘P)"
              onClick={() => setPreviewMode((value) => !value)}
            >
              <Icon name="eye" size={16} />
            </button>
            <button
              className="pill-icon"
              type="button"
              aria-label="Settings"
              title="Settings"
              onClick={() => setSettingsOpen(true)}
            >
              <Icon name="sliders" size={16} />
            </button>
            <button
              className="pill-icon"
              type="button"
              aria-label={`Theme: ${theme}`}
              title={`Theme: ${theme}`}
              onClick={() =>
                setTheme((current) =>
                  current === "auto"
                    ? resolvedTheme === "dark"
                      ? "light"
                      : "dark"
                    : current === "dark"
                      ? "light"
                      : "dark",
                )
              }
            >
              <Icon name={resolvedTheme === "dark" ? "sun" : "moon"} size={16} />
            </button>
            <button
              className="pill-icon projects-button"
              type="button"
              aria-label="Projects"
              title="Projects"
              disabled={!isReady}
              onClick={() => setProjectDialogOpen(true)}
            >
              <Icon name="grid" size={17} />
            </button>
          </div>
          <button
            className="pill-icon mobile-export-button"
            type="button"
            aria-label="Export"
            title="Export"
            onClick={() => {
              setExportError(null);
              setExportNotice(null);
              setExportProgress(null);
              setExportDialogOpen(true);
            }}
          >
            <Icon name="upload" size={16} />
          </button>
        </div>
        {shortcutsOpen && (
          <div
            className="shortcuts-menu"
            id="shortcuts-menu"
            role="dialog"
            aria-label="Keyboard shortcuts"
          >
            <div className="shortcuts-menu-grid">
              {SHORTCUT_ROWS.map((row) => (
                <p key={row.keys} className="shortcut-row">
                  <kbd>{row.keys}</kbd>
                  <span>{row.label}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="workspace" id="workspace">
        <aside
          className={`editor-panel${panelSheetOpen ? " is-sheet-open" : ""}`}
          aria-label="Editor controls"
        >
          <div className="widget-tabs" role="tablist" aria-label="Editor mode">
            <button
              className={`widget-tab${activeTab === "slide" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "slide"}
              onClick={() => setActiveTab("slide")}
            >
              <span className="widget-tab-icon" aria-hidden="true">
                <Icon name="slide" size={22} />
              </span>
              <span className="widget-tab-label">Slide</span>
            </button>
            <button
              className={`widget-tab${activeTab === "mockup" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "mockup"}
              onClick={() => setActiveTab("mockup")}
            >
              <span className="widget-tab-icon" aria-hidden="true">
                <Icon name="mockup" size={22} />
              </span>
              <span className="widget-tab-label">Mockup</span>
            </button>
            <button
              className={`widget-tab${activeTab === "text" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "text"}
              onClick={() => setActiveTab("text")}
            >
              <span
                className="widget-tab-icon widget-tab-aa"
                aria-hidden="true"
              >
                Aa
              </span>
              <span className="widget-tab-label">Text</span>
            </button>
            <button
              className={`widget-tab${activeTab === "audio" ? " is-active" : ""}`}
              type="button"
              role="tab"
              aria-selected={activeTab === "audio"}
              onClick={() => setActiveTab("audio")}
            >
              <span className="widget-tab-icon" aria-hidden="true">
                <Icon name="music" size={20} />
              </span>
              <span className="widget-tab-label">Audio</span>
            </button>
          </div>
          <div className="panel-scroll">
            {(activeTab === "mockup" || activeTab === "slide") && (
              <SetupPanel
                importing={isImporting}
                onBrowse={() => openImagePicker({ type: "screenshot" })}
                onAddLogo={() => openImagePicker({ type: "logo" })}
                onApplyLayout={applyLayout}
                // A combo needs the screenshot itself, not necessarily a selected layer.
                canApplyLayout={
                  selectedLayer?.type === "image" ||
                  selectedLayer?.type === "device" ||
                  project.layers.some((layer) => layer.type === "image")
                }
                onFocusInspector={() =>
                  document
                    .querySelector<HTMLElement>(".layer-inspector-section")
                    ?.scrollIntoView({ block: "start" })
                }
                onApplyDevice={(deviceId) => {
                  if (selectedLayer?.type === "image" || selectedLayer?.type === "device") {
                    replaceLayerAsDevice(selectedLayer.id, deviceId);
                  }
                }}
              />
            )}
            {activeTab === "text" && (
              <section className="text-panel" aria-labelledby="text-heading">
                <div className="text-panel-mark" aria-hidden="true">Aa</div>
                <h2 id="text-heading">Text</h2>
                <p className="text-panel-note">Type and style words</p>
                <button
                  className="text-panel-add"
                  type="button"
                  onClick={addTextLayer}
                  aria-label="Add text layer"
                >
                  <Icon name="plus" size={13} /> Add
                </button>
                <div className="type-preset-grid" aria-label="Type presets">
                  {TEXT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      className="type-preset"
                      type="button"
                      onClick={() => applyTextPreset(preset)}
                      title={`${preset.label} preset`}
                    >
                      <span
                        style={{
                          fontSize: preset.preview,
                          fontWeight: preset.fontWeight === "bold" ? 700 : 400,
                        }}
                      >
                        Aa
                      </span>
                      <small>{preset.label}</small>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {activeTab === "audio" && (
              <section className="audio-panel" aria-labelledby="audio-heading">
                <input
                  ref={audioFileInputRef}
                  className="visually-hidden"
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp4,audio/webm,audio/ogg"
                  aria-label="Select an audio file"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    if (file) void importAudio(file);
                    event.currentTarget.value = "";
                  }}
                />
                <h2 id="audio-heading">Audio</h2>
                {project.audio ? (
                  <>
                    <div className="audio-track">
                      <span className="audio-track-mark" aria-hidden="true">
                        <Icon name="music" size={15} />
                      </span>
                      <span className="audio-track-copy">
                        <strong>{project.audio.name}</strong>
                        <small>{project.audio.duration.toFixed(1)}s</small>
                      </span>
                      <button
                        className="setup-section-icon"
                        type="button"
                        aria-label="Remove audio"
                        onClick={removeAudio}
                      >
                        <Icon name="trash" size={14} />
                      </button>
                    </div>
                    <label className="audio-volume">
                      <span>Volume</span>
                      <input
                        aria-label="Audio volume"
                        type="range"
                        min="0"
                        max="1"
                        step="0.01"
                        value={project.audio.volume}
                        onChange={(event) =>
                          updateAudio({ volume: Number(event.currentTarget.value) })
                        }
                      />
                    </label>
                  </>
                ) : (
                  <button
                    className="audio-add"
                    type="button"
                    aria-label="Add audio"
                    onClick={() => audioFileInputRef.current?.click()}
                  >
                    <Icon name="plus" size={14} /> Add audio
                  </button>
                )}
              </section>
            )}
            {activeTab === "mockup" && (
              <ImportPanel
                layers={layers}
                selectedLayerId={selectedLayerId}
                onSelect={selectLayer}
                onMoveLayer={moveLayer}
                onToggleVisibility={toggleLayerVisibility}
                onAddText={addTextLayer}
                onAddShape={addShapeLayer}
              />
            )}

            {activeTab !== "audio" && (
              <CanvasInspector
                project={project}
                selectedLayer={selectedLayer}
                onDeleteLayer={deleteLayer}
                onReplaceLayer={(layerId) =>
                  openImagePicker({ type: "replace", layerId })
                }
                onConvertLayer={replaceLayerAsDevice}
                onAddBackgroundImage={() =>
                  openImagePicker({ type: "background" })
                }
                canExtractPalette={
                  selectedLayer?.type === "image" ||
                  selectedLayer?.type === "device"
                }
                paletteBusy={paletteBusy}
                paletteColors={visiblePaletteColors}
                onSuggestPalette={() => void extractPalette()}
                onApplyPaletteColor={applyPaletteColor}
                onApplyPaletteGradient={applyPaletteGradient}
                onError={setImportError}
              />
            )}
          </div>
        </aside>

        <section
          className={`stage-column${previewMode ? " is-preview" : ""}`}
          aria-label="Editor workspace"
        >
          <div className="stage-main">
            <div className="stage-surface">
              <EditorCanvas
                project={project}
                zoom={zoom}
                pan={pan}
                onPanChange={setPan}
                onSceneGroup={onSceneGroup}
                performance={performanceMode}
              />
              {layers.length === 0 && (
                <div
                  className="empty-artwork"
                  style={{
                    aspectRatio: `${project.canvas.width} / ${project.canvas.height}`,
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label="Open media picker"
                  onClick={() => openImagePicker({ type: "screenshot" })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      openImagePicker({ type: "screenshot" });
                    }
                  }}
                >
                  <h2 className="visually-hidden">
                    Start with a product screen.
                  </h2>
                  <span className="empty-artwork-mark" aria-hidden="true">
                    <svg viewBox="0 0 64 56" fill="none">
                      <rect x="4" y="10" width="30" height="28" rx="8" fill="#c9c9c9" />
                      <rect x="26" y="4" width="30" height="28" rx="8" fill="#dedede" />
                      <rect x="34" y="20" width="24" height="24" rx="8" fill="#e9e9e9" />
                      <circle cx="32" cy="36" r="15" fill="#0d0d0d" />
                      <path d="M32 29v14M25 36h14" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                  </span>
                  <span className="empty-artwork-title">Drop or Paste</span>
                  <span className="empty-artwork-copy">Images &amp; Videos</span>
                </div>
              )}
              {isDraggingFile && (
                <div className="drop-overlay" aria-hidden="true">
                  <span className="drop-overlay-icon">
                    <Icon name="upload" size={22} />
                  </span>
                  <strong>Drop to bring it into the studio</strong>
                  <span>PNG · JPG · WEBP · MP4 · WEBM</span>
                </div>
              )}
              <button
                className="stage-preview-button"
                type="button"
                aria-label="Preview export"
                title="Preview export"
                onClick={() => {
                  setExportError(null);
                  setExportNotice(null);
                  setExportProgress(null);
                  setExportDialogOpen(true);
                }}
              >
                <Icon name="cursor" size={16} />
              </button>
            </div>

            {!roomy && !roomHintDismissed && (
              <div className="room-card">
                <button
                  className="room-card-main"
                  type="button"
                  aria-label="Hide panels for more room"
                  onClick={() => setRoomy(true)}
                >
                  More room?
                </button>
                <button
                  className="room-card-close"
                  type="button"
                  aria-label="Dismiss more room hint"
                  onClick={() => setRoomHintDismissed(true)}
                >
                  <Icon name="close" size={12} />
                </button>
              </div>
            )}
            {roomy && (
              <button
                className="room-restore"
                type="button"
                aria-label="Show panels"
                onClick={() => setRoomy(false)}
              >
                <Icon name="expand" size={14} />
              </button>
            )}

            <div className={`canvas-toolbar${timelineOpen ? " is-raised" : ""}`} aria-label="Canvas controls">
              {timelineOpen && <TimelineTransport />}
              <div className="aspect-control">
                <button
                  className="toolbar-button aspect-button"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={aspectMenuOpen}
                  onClick={() => {
                    setAspectWidth(String(project.canvas.width));
                    setAspectHeight(String(project.canvas.height));
                    setAspectMenuOpen((open) => !open);
                  }}
                >
                  <span className="toolbar-ratio-icon" aria-hidden="true">
                    <span
                      style={{
                        aspectRatio: `${project.canvas.width} / ${project.canvas.height}`,
                      }}
                    />
                  </span>
                  {aspectRatioLabel}
                </button>
                {aspectMenuOpen && (
                  <div
                    className="aspect-menu"
                    role="dialog"
                    aria-label="Canvas size"
                  >
                    <div className="aspect-menu-head">
                      <input
                        aria-label="Width"
                        type="number"
                        min="1"
                        max={MAX_CANVAS_DIMENSION}
                        value={aspectWidth}
                        onChange={(event) =>
                          setAspectWidth(event.currentTarget.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter")
                            applyAspectSize(
                              Number(aspectWidth),
                              Number(aspectHeight),
                            );
                        }}
                      />
                      <span aria-hidden="true">×</span>
                      <input
                        aria-label="Height"
                        type="number"
                        min="1"
                        max={MAX_CANVAS_DIMENSION}
                        value={aspectHeight}
                        onChange={(event) =>
                          setAspectHeight(event.currentTarget.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === "Enter")
                            applyAspectSize(
                              Number(aspectWidth),
                              Number(aspectHeight),
                            );
                        }}
                      />
                      <button
                        className="aspect-swap"
                        type="button"
                        aria-label="Swap orientation"
                        onClick={() => {
                          const next = { width: aspectHeight, height: aspectWidth };
                          setAspectWidth(next.width);
                          setAspectHeight(next.height);
                          applyAspectSize(Number(next.width), Number(next.height));
                        }}
                      >
                        <Icon name="arrow" size={14} />
                      </button>
                    </div>
                    <div className="aspect-preset-grid">
                      {CANVAS_SIZE_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          className={`aspect-preset${canvasUsesSize(project.canvas, preset) ? " is-active" : ""}`}
                          type="button"
                          onClick={() =>
                            applyAspectSize(preset.width, preset.height)
                          }
                        >
                          <span
                            className="aspect-preset-shape"
                            style={{
                              aspectRatio: `${preset.width} / ${preset.height}`,
                            }}
                            aria-hidden="true"
                          />
                          <span className="aspect-preset-label">{preset.label}</span>
                          <span className="aspect-preset-size">
                            {preset.width} × {preset.height}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <span className="toolbar-divider" />
              <button
                className="toolbar-frame"
                type="button"
                aria-label="Border style"
                title="Border style"
                onClick={() =>
                  document
                    .querySelector<HTMLElement>(".setup-border-grid")
                    ?.scrollIntoView({ block: "center" })
                }
              >
                <span className="toolbar-frame-inner">
                  <span className="toolbar-frame-mark" />
                </span>
              </button>
              <span className="toolbar-divider" />
              <button
                className="toolbar-add"
                type="button"
                aria-label="Add media"
                onClick={() => openImagePicker({ type: "screenshot" })}
              >
                <Icon name="plus" size={17} />
              </button>
              <span className="toolbar-divider" />
              <button
                className={`toolbar-button animate-button${timelineOpen ? " is-active" : ""}`}
                type="button"
                aria-expanded={timelineOpen}
                aria-controls="animation-timeline-dock"
                aria-label="Animate"
                onClick={() => setTimelineOpen((open) => !open)}
              >
                {timelineOpen ? <Icon name="more" size={16} /> : <><Icon name="diamonds" size={16} /> Animate</>}
              </button>
            </div>
            <div className="canvas-status">
              <span className="status-square" />
              <span className="save-caption" aria-live="polite">
                {getSaveStateLabel(saveState)}
              </span>
              <span className="status-separator">/</span>
              <span>
                {layers.length} {layers.length === 1 ? "layer" : "layers"}
              </span>
            </div>
          </div>
          <p className="canvas-help">
            <kbd>SPACE</kbd> + drag to pan <span>·</span> Select a layer to move
            or resize it; use the inspector to crop and style
          </p>
          {importError && (
            <div className="error-toast" role="alert">
              <span className="error-mark">!</span>
              <span>{importError}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setImportError(null)}
              >
                <Icon name="close" size={15} />
              </button>
            </div>
          )}
        </section>

        <StageRail
          project={project}
          zoom={zoom}
          activeLayout={activeLayout}
          baseLayoutOnly={timelineOpen}
          canApplyLayout={
            selectedLayer?.type === "image" || selectedLayer?.type === "device"
          }
          onApplyLayout={applyLayout}
          onOpenProjects={() => setProjectDialogOpen(true)}
          onOpenExport={() => {
            setExportError(null);
            setExportNotice(null);
            setExportProgress(null);
            setExportDialogOpen(true);
          }}
          onResetViewport={resetViewport}
          showExport={!panelSheetOpen}
          showTools={!panelSheetOpen}
          slides={deckSlides}
          activeSlideId={project.id}
          onSelectSlide={selectSlide}
          onNewShot={() => void addSlide()}
          onOpenZoom={() => setZoomMenuOpen((open) => !open)}
          zoomMenuOpen={zoomMenuOpen}
          tools={
            <>
              <div className="rail-tool-group">
                <div className="zoom-control">
                  <button
                    ref={zoomTriggerRef}
                    className="pill rail-tool-pill is-zoom"
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={zoomMenuOpen}
                    onClick={() => {
                      setTiltMenuOpen(false);
                      setZoomMenuOpen((open) => !open);
                    }}
                  >
                    <Icon name="zoomIn" size={18} /> Zoom
                  </button>
                  <FloatingMenu
                    anchor={zoomTriggerRef.current}
                    open={zoomMenuOpen}
                    className="zoom-menu"
                    role="menu"
                    label="Zoom level"
                  >
                      {[0.5, 0.75, 1, 1.25, 1.5].map((level) => (
                        <button
                          key={level}
                          className={
                            Math.abs(zoom - level) < 0.001 ? "is-active" : ""
                          }
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setZoom(level);
                            setZoomMenuOpen(false);
                          }}
                        >
                          {Math.round(level * 100)}%
                        </button>
                      ))}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          resetViewport();
                          setZoomMenuOpen(false);
                        }}
                      >
                        Fit
                      </button>
                  </FloatingMenu>
                </div>
                <div className="tilt-control">
                  <button
                    ref={tiltTriggerRef}
                    className={`pill rail-tool-pill is-plain${tiltMenuOpen ? " is-active" : ""}`}
                    type="button"
                    aria-haspopup="true"
                    aria-expanded={tiltMenuOpen}
                    aria-pressed={tiltActive}
                    onClick={openTiltMenu}
                  >
                    <Icon name="tilt" size={17} /> Tilt
                  </button>
                  <FloatingMenu
                    anchor={tiltTriggerRef.current}
                    open={tiltMenuOpen}
                    className="tilt-menu"
                    role="group"
                    label="Tilt controls"
                  >
                      <div className="tilt-menu-title">Tilt</div>
                      {selectedDeviceLayer ? (
                        <>
                          <label className="tilt-field">
                            <span>
                              Tilt X{" "}
                              <b>{Math.round(stageDevice3D.rotationX)}°</b>
                            </span>
                            <input
                              aria-label="Stage tilt X"
                              type="range"
                              min="-55"
                              max="55"
                              step="1"
                              value={stageDevice3D.rotationX}
                              onChange={(event) =>
                                setDeviceTilt(
                                  "rotationX",
                                  Number(event.currentTarget.value),
                                )
                              }
                            />
                          </label>
                          <label className="tilt-field">
                            <span>
                              Tilt Y{" "}
                              <b>{Math.round(stageDevice3D.rotationY)}°</b>
                            </span>
                            <input
                              aria-label="Stage tilt Y"
                              type="range"
                              min="-55"
                              max="55"
                              step="1"
                              value={stageDevice3D.rotationY}
                              onChange={(event) =>
                                setDeviceTilt(
                                  "rotationY",
                                  Number(event.currentTarget.value),
                                )
                              }
                            />
                          </label>
                        </>
                      ) : (
                        <p className="panel-hint">
                          Select a device layer to tilt it.
                        </p>
                      )}
                  </FloatingMenu>
                </div>
              </div>
              <button
                className="rail-tool-more"
                type="button"
                aria-label="Stage settings"
                onClick={() =>
                  document
                    .querySelector<HTMLElement>(".background-section")
                    ?.scrollIntoView({ block: "start" })
                }
              >
                <Icon name="sliders" size={17} />
              </button>
            </>
          }
        />
      </main>
      {timelineOpen && (
        <MotionTimeline
          project={project}
          selectedLayer={selectedLayer}
          onClose={() => setTimelineOpen(false)}
        />
      )}

      {!isReady && (
        <div className="restore-overlay" role="status">
          <span className="restore-indicator" />
          Opening your local project…
        </div>
      )}

      {isReady && introOpen && (
        <LandingOverlay onStart={() => setIntroOpen(false)} />
      )}
      <NotificationHost />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        performanceMode={performanceMode}
        onPerformanceChange={setPerformanceMode}
        defaultDevice={defaultDevice}
        onDefaultDeviceChange={setDefaultDevice}
      />

      <ProjectManagerDialog
        open={projectDialogOpen}
        cloudExtraAsset={audioAssetRef.current}
        theme={theme}
        onCloudImport={async (cloudProject, cloudAssets) => {
          await localProjectRepository.saveProject(cloudProject, cloudAssets);
          await activateSavedProject(cloudProject);
          setProjectDialogOpen(false);
        }}
        onThemeChange={(next) => {
          setTheme(next);
          applyThemePreference(next);
        }}
        projects={
          projects.some((item) => item.id === project.id)
            ? projects
            : [project, ...projects]
        }
        templates={templates}
        brandKits={brandKits}
        activeProjectId={project.id}
        busy={projectOperationBusy}
        error={projectDialogOpen ? importError : null}
        onClose={() => setProjectDialogOpen(false)}
        onCreate={createProject}
        onOpen={openProject}
        onRename={renameProject}
        onDuplicate={duplicateProject}
        onDelete={deleteProject}
        onExportBundle={exportBundle}
        onImportBundle={importBundle}
        onSaveTemplate={saveTemplate}
        onUseTemplate={useTemplate}
        onApplyStarterTemplate={applyStarter}
        canApplyStarterTemplate={Boolean(
          selectedLayer &&
          !selectedLayer.locked &&
          (selectedLayer.type === "image" || selectedLayer.type === "device"),
        )}
        onDeleteTemplate={deleteTemplate}
        onSaveBrandKit={saveBrandKit}
        onUseBrandKit={useBrandKit}
        onDeleteBrandKit={deleteBrandKit}
      />

      <ExportDialog
        open={exportDialogOpen}
        canvasWidth={project.canvas.width}
        canvasHeight={project.canvas.height}
        canExportVideo={Boolean(
          project.audio ||
            (project.timeline &&
              (project.timeline.tracks.length ||
                project.layers.some((layer) => layer.type === "video"))),
        )}
        timelineDuration={project.timeline?.duration ?? 5}
        timelineFrameRate={project.timeline?.frameRate ?? 30}
        canExportBatch={Boolean(
          selectedLayer?.type === "image" &&
          getBatchImageSources(project, assets).length > 1,
        )}
        busy={exportBusy}
        error={exportError}
        notice={exportNotice}
        progress={exportProgress}
        thumbnail={exportThumbnail}
        onClose={() => setExportDialogOpen(false)}
        onCancel={cancelExport}
        onExport={(request) => void exportImage(request)}
        onCopy={(request) => void copyImage(request)}
        onExportVideo={(request) => void exportVideo(request)}
        onExportBatch={(request) => void exportBatch(request)}
      />
    </div>
  );
}
