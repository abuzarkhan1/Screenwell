import { DEVICE_IDS, type DeviceFrameStyle } from '../../schemas/project'

export type { DeviceFrameStyle }
export type DeviceId = typeof DEVICE_IDS[number]
export type DeviceCategory = 'phone' | 'tablet' | 'browser' | 'laptop' | 'desktop' | 'watch'
export type DeviceDesign = 'modern' | 'slim' | 'notched' | 'classic' | 'compact' | 'rugged' | 'thin' | 'wide' | 'developer' | 'workstation' | 'studio'

export interface DeviceScreenRectangle {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

export interface DeviceBodyRectangle {
  x: number
  y: number
  width: number
  height: number
  radius: number
}

export interface DeviceShadow {
  blur: number
  offsetX: number
  offsetY: number
  opacity: number
  color: string
}

export interface DeviceDefinition {
  id: DeviceId
  name: string
  category: DeviceCategory
  design: DeviceDesign
  width: number
  height: number
  body: DeviceBodyRectangle
  screen: DeviceScreenRectangle
  defaultShadow: DeviceShadow
  artwork: 'react-konva-vector'
}

const sharedShadow: DeviceShadow = {
  blur: 28,
  offsetX: 0,
  offsetY: 18,
  opacity: 0.18,
  color: '#182322',
}

function device(
  id: DeviceId,
  name: string,
  category: DeviceCategory,
  design: DeviceDesign,
  width: number,
  height: number,
  body: DeviceBodyRectangle,
  screen: DeviceScreenRectangle,
): DeviceDefinition {
  return { id, name, category, design, width, height, body, screen, defaultShadow: sharedShadow, artwork: 'react-konva-vector' }
}

export const DEVICE_REGISTRY: Readonly<Record<DeviceId, DeviceDefinition>> = {
  'generic-phone': device('generic-phone', 'Generic phone', 'phone', 'modern', 390, 844,
    { x: 0, y: 0, width: 390, height: 844, radius: 58 },
    { x: 17, y: 28, width: 356, height: 788, radius: 39 }),
  'slim-phone': device('slim-phone', 'Slim phone', 'phone', 'slim', 430, 900,
    { x: 0, y: 0, width: 430, height: 900, radius: 56 },
    { x: 13, y: 22, width: 404, height: 856, radius: 34 }),
  'notched-phone': device('notched-phone', 'Notched phone', 'phone', 'notched', 402, 874,
    { x: 0, y: 0, width: 402, height: 874, radius: 58 },
    { x: 12, y: 15, width: 378, height: 844, radius: 42 }),
  'classic-phone': device('classic-phone', 'Classic phone', 'phone', 'classic', 390, 844,
    { x: 0, y: 0, width: 390, height: 844, radius: 51 },
    { x: 24, y: 50, width: 342, height: 724, radius: 20 }),
  'compact-phone': device('compact-phone', 'Compact phone', 'phone', 'compact', 360, 780,
    { x: 0, y: 0, width: 360, height: 780, radius: 52 },
    { x: 16, y: 22, width: 328, height: 736, radius: 36 }),
  'rugged-phone': device('rugged-phone', 'Rugged phone', 'phone', 'rugged', 430, 900,
    { x: 0, y: 0, width: 430, height: 900, radius: 62 },
    { x: 24, y: 34, width: 382, height: 832, radius: 34 }),

  'android-phone': device('android-phone', 'Android phone', 'phone', 'notched', 412, 915,
    { x: 0, y: 0, width: 412, height: 915, radius: 44 },
    { x: 10, y: 10, width: 392, height: 895, radius: 36 }),

  'generic-tablet': device('generic-tablet', 'Generic tablet', 'tablet', 'modern', 920, 1220,
    { x: 0, y: 0, width: 920, height: 1220, radius: 78 },
    { x: 26, y: 36, width: 868, height: 1148, radius: 34 }),
  'thin-tablet': device('thin-tablet', 'Thin-bezel tablet', 'tablet', 'thin', 1100, 1400,
    { x: 0, y: 0, width: 1100, height: 1400, radius: 74 },
    { x: 22, y: 28, width: 1056, height: 1344, radius: 42 }),
  'classic-tablet': device('classic-tablet', 'Classic tablet', 'tablet', 'classic', 1000, 1320,
    { x: 0, y: 0, width: 1000, height: 1320, radius: 62 },
    { x: 46, y: 62, width: 908, height: 1100, radius: 24 }),
  'wide-tablet': device('wide-tablet', 'Wide tablet', 'tablet', 'wide', 1280, 980,
    { x: 0, y: 0, width: 1280, height: 980, radius: 72 },
    { x: 28, y: 28, width: 1224, height: 924, radius: 38 }),
  'ipad-pro': device('ipad-pro', 'iPad Pro', 'tablet', 'thin', 1024, 1366,
    { x: 0, y: 0, width: 1024, height: 1366, radius: 44 },
    { x: 16, y: 16, width: 992, height: 1334, radius: 30 }),

  'generic-browser': device('generic-browser', 'Generic browser window', 'browser', 'modern', 1280, 820,
    { x: 0, y: 0, width: 1280, height: 820, radius: 22 },
    { x: 16, y: 94, width: 1248, height: 710, radius: 10 }),
  'compact-browser': device('compact-browser', 'Compact browser', 'browser', 'compact', 1280, 760,
    { x: 0, y: 0, width: 1280, height: 760, radius: 20 },
    { x: 16, y: 78, width: 1248, height: 666, radius: 10 }),
  'developer-browser': device('developer-browser', 'Developer browser', 'browser', 'developer', 1440, 900,
    { x: 0, y: 0, width: 1440, height: 900, radius: 22 },
    { x: 18, y: 136, width: 1404, height: 746, radius: 10 }),

  'generic-laptop': device('generic-laptop', 'Generic laptop', 'laptop', 'modern', 1280, 860,
    { x: 0, y: 0, width: 1280, height: 758, radius: 30 },
    { x: 24, y: 24, width: 1232, height: 712, radius: 16 }),
  'thin-laptop': device('thin-laptop', 'Thin laptop', 'laptop', 'thin', 1440, 960,
    { x: 0, y: 0, width: 1440, height: 866, radius: 25 },
    { x: 16, y: 18, width: 1408, height: 826, radius: 12 }),
  'workstation-laptop': device('workstation-laptop', 'Workstation laptop', 'laptop', 'workstation', 1400, 1000,
    { x: 0, y: 0, width: 1400, height: 890, radius: 34 },
    { x: 42, y: 38, width: 1316, height: 824, radius: 20 }),

  'generic-desktop': device('generic-desktop', 'Generic desktop monitor', 'desktop', 'modern', 1600, 1120,
    { x: 0, y: 0, width: 1600, height: 932, radius: 26 },
    { x: 36, y: 36, width: 1528, height: 860, radius: 18 }),
  'studio-display': device('studio-display', 'Studio display', 'desktop', 'studio', 1700, 1200,
    { x: 0, y: 0, width: 1700, height: 1018, radius: 28 },
    { x: 24, y: 22, width: 1652, height: 960, radius: 18 }),
  'classic-monitor': device('classic-monitor', 'Classic monitor', 'desktop', 'classic', 1440, 1180,
    { x: 0, y: 0, width: 1440, height: 980, radius: 42 },
    { x: 76, y: 58, width: 1288, height: 820, radius: 24 }),

  'generic-watch': device('generic-watch', 'Smart watch', 'watch', 'modern', 360, 500,
    { x: 16, y: 72, width: 328, height: 356, radius: 108 },
    { x: 34, y: 84, width: 292, height: 332, radius: 90 }),
  'rugged-watch': device('rugged-watch', 'Rugged watch', 'watch', 'rugged', 400, 540,
    { x: 14, y: 82, width: 372, height: 376, radius: 92 },
    { x: 42, y: 94, width: 316, height: 352, radius: 74 }),
}
