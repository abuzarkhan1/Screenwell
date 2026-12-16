import { create } from 'zustand'
import type { LocalMediaAsset } from '../features/import/image-import'
import { disposeLocalAsset } from '../features/import/image-import'

export type ThreeDRendererStatus = 'unknown' | 'checking' | 'ready' | 'unavailable'

interface EditorState {
  assets: Record<string, LocalMediaAsset>
  threeDRendererStatus: ThreeDRendererStatus
  timelineTime: number
  timelinePlaying: boolean
  selectedLayerId: string | null
  zoom: number
  pan: { x: number; y: number }
  addAsset: (asset: LocalMediaAsset) => void
  replaceAssets: (assets: LocalMediaAsset[]) => void
  removeAsset: (assetId: string) => void
  selectLayer: (layerId: string | null) => void
  setZoom: (zoom: number) => void
  setPan: (pan: { x: number; y: number }) => void
  resetViewport: () => void
  setThreeDRendererStatus: (status: Exclude<ThreeDRendererStatus, 'unknown'>) => void
  setTimelineTime: (time: number) => void
  setTimelinePlaying: (playing: boolean) => void
  clearEditor: () => void
}

export const useEditorStore = create<EditorState>((set, get) => ({
  assets: {},
  threeDRendererStatus: 'unknown',
  timelineTime: 0,
  timelinePlaying: false,
  selectedLayerId: null,
  zoom: 1,
  pan: { x: 0, y: 0 },
  addAsset: (asset) => set((state) => ({ assets: { ...state.assets, [asset.id]: asset } })),
  replaceAssets: (assets) => {
    Object.values(get().assets).forEach(disposeLocalAsset)
    set({
      assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
      selectedLayerId: null,
      zoom: 1,
      pan: { x: 0, y: 0 },
      timelineTime: 0,
      timelinePlaying: false,
    })
  },
  removeAsset: (assetId) => {
    const asset = get().assets[assetId]
    if (asset) disposeLocalAsset(asset)
    set((state) => {
      const assets = { ...state.assets }
      delete assets[assetId]
      return { assets }
    })
  },
  selectLayer: (selectedLayerId) => set({ selectedLayerId }),
  setZoom: (zoom) => set({ zoom: Math.min(3, Math.max(0.5, zoom)) }),
  setPan: (pan) => set({ pan }),
  resetViewport: () => set({ zoom: 1, pan: { x: 0, y: 0 } }),
  setThreeDRendererStatus: (threeDRendererStatus) => set({ threeDRendererStatus }),
  setTimelineTime: (timelineTime) => set({ timelineTime: Math.max(0, Math.min(600, timelineTime)) }),
  setTimelinePlaying: (timelinePlaying) => set({ timelinePlaying }),
  clearEditor: () => {
    Object.values(get().assets).forEach(disposeLocalAsset)
    set({ assets: {}, selectedLayerId: null, zoom: 1, pan: { x: 0, y: 0 }, timelineTime: 0, timelinePlaying: false })
  },
}))
