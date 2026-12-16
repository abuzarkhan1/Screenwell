import type { CanvasBackground } from '../../schemas/project'

export interface BackgroundCollectionItem {
  id: string
  name: string
  category: 'Glass' | 'Desktop' | 'Abstract' | 'Earth' | 'Cosmic' | 'Mystic' | 'Radiant'
  background: CanvasBackground
}

export const SOLID_BACKGROUND_SWATCHES = ['#ffffff', '#e9eff3', '#dce7f5', '#222a35', '#111827', '#ef7e5d', '#d8a854', '#779a7b'] as const

/**
 * Curated local background collections grouped like the reference gallery without network fetches
 * or third-party assets (G102, G104).
 */
export const BACKGROUND_COLLECTIONS: readonly BackgroundCollectionItem[] = [
  {
    id: 'glass-frost',
    name: 'Frosted Pane',
    category: 'Glass',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#e6f0ff' },
        { offset: 0.5, color: '#f3f7fb' },
        { offset: 1, color: '#d7e3f4' },
      ],
    },
  },
  {
    id: 'glass-aqua',
    name: 'Aero Prism',
    category: 'Glass',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#cdebf5' },
        { offset: 0.55, color: '#e8f1fb' },
        { offset: 1, color: '#c4d7f7' },
      ],
    },
  },
  {
    id: 'desktop-sequoia',
    name: 'Horizon Sierra',
    category: 'Desktop',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#1b3554' },
        { offset: 0.55, color: '#456f92' },
        { offset: 1, color: '#d99b72' },
      ],
    },
  },
  {
    id: 'desktop-graphite',
    name: 'Studio Slate',
    category: 'Desktop',
    background: {
      type: 'linear',
      angle: 150,
      stops: [
        { offset: 0, color: '#272c34' },
        { offset: 0.5, color: '#39414d' },
        { offset: 1, color: '#16191e' },
      ],
    },
  },
  {
    id: 'abstract-sunset',
    name: 'Warm Silk',
    category: 'Abstract',
    background: {
      type: 'radial',
      centerX: 0.25,
      centerY: 0.2,
      radius: 1.15,
      stops: [
        { offset: 0, color: '#ffb580' },
        { offset: 0.5, color: '#f5677f' },
        { offset: 1, color: '#5f37b8' },
      ],
    },
  },
  {
    id: 'abstract-lime',
    name: 'Spring Twist',
    category: 'Abstract',
    background: {
      type: 'linear',
      angle: 120,
      stops: [
        { offset: 0, color: '#a5f0c5' },
        { offset: 0.5, color: '#5ec9e6' },
        { offset: 1, color: '#4568dc' },
      ],
    },
  },
  {
    id: 'earth-terracotta',
    name: 'Canyon Clay',
    category: 'Earth',
    background: {
      type: 'linear',
      angle: 140,
      stops: [
        { offset: 0, color: '#e6b89c' },
        { offset: 0.55, color: '#c47b5c' },
        { offset: 1, color: '#5c3b2e' },
      ],
    },
  },
  {
    id: 'earth-moss',
    name: 'Alpine Pine',
    category: 'Earth',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#b7c9b5' },
        { offset: 0.5, color: '#527360' },
        { offset: 1, color: '#24362d' },
      ],
    },
  },
  {
    id: 'cosmic-nebula',
    name: 'Deep Nebula',
    category: 'Cosmic',
    background: {
      type: 'radial',
      centerX: 0.72,
      centerY: 0.28,
      radius: 1.1,
      stops: [
        { offset: 0, color: '#a855f7' },
        { offset: 0.55, color: '#3b1d72' },
        { offset: 1, color: '#090919' },
      ],
    },
  },
  {
    id: 'cosmic-aurora',
    name: 'Polar Orbit',
    category: 'Cosmic',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#0f2027' },
        { offset: 0.5, color: '#203a43' },
        { offset: 1, color: '#2c7744' },
      ],
    },
  },
  {
    id: 'mystic-velvet',
    name: 'Obsidian Plum',
    category: 'Mystic',
    background: {
      type: 'linear',
      angle: 145,
      stops: [
        { offset: 0, color: '#432371' },
        { offset: 0.5, color: '#9c4267' },
        { offset: 1, color: '#faae7b' },
      ],
    },
  },
  {
    id: 'mystic-indigo',
    name: 'Midnight Iris',
    category: 'Mystic',
    background: {
      type: 'radial',
      centerX: 0.3,
      centerY: 0.7,
      radius: 1.05,
      stops: [
        { offset: 0, color: '#6366f1' },
        { offset: 0.55, color: '#312e81' },
        { offset: 1, color: '#14112e' },
      ],
    },
  },
  {
    id: 'radiant-flare',
    name: 'Solar Flare',
    category: 'Radiant',
    background: {
      type: 'linear',
      angle: 135,
      stops: [
        { offset: 0, color: '#ff9a3c' },
        { offset: 0.45, color: '#ff3d68' },
        { offset: 1, color: '#7a2efd' },
      ],
    },
  },
  {
    id: 'radiant-halo',
    name: 'Citrus Glow',
    category: 'Radiant',
    background: {
      type: 'radial',
      centerX: 0.5,
      centerY: 0.45,
      radius: 0.95,
      stops: [
        { offset: 0, color: '#fef08a' },
        { offset: 0.5, color: '#fb7185' },
        { offset: 1, color: '#6d28d9' },
      ],
    },
  },
]

export const BACKGROUND_COLLECTION_CATEGORIES = [
  'Glass',
  'Desktop',
  'Abstract',
  'Earth',
  'Cosmic',
  'Mystic',
  'Radiant',
] as const
