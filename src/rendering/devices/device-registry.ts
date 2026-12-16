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

export interface DeviceScreenResolution {
  width: number
  height: number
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
  /** Native screenshot dimensions, separate from the frame's renderer coordinates. */
  screenResolution?: DeviceScreenResolution
  /** Keep legacy saved device IDs usable without showing obsolete profiles in the picker. */
  catalogVisible?: boolean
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
  screenResolution: DeviceScreenResolution = { width, height },
  catalogVisible = true,
): DeviceDefinition {
  return { id, name, category, design, width, height, body, screen, screenResolution, catalogVisible, defaultShadow: sharedShadow, artwork: 'react-konva-vector' }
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
  'phone-6-9': device('phone-6-9', '6.9-inch phone', 'phone', 'modern', 440, 956,
    { x: 0, y: 0, width: 440, height: 956, radius: 62 },
    { x: 14, y: 18, width: 412, height: 920, radius: 44 }, { width: 1320, height: 2868 }),
  'phone-6-5': device('phone-6-5', '6.5-inch phone', 'phone', 'slim', 420, 910,
    { x: 0, y: 0, width: 420, height: 910, radius: 58 },
    { x: 13, y: 18, width: 394, height: 874, radius: 40 }, { width: 1260, height: 2730 }),
  'phone-6-3': device('phone-6-3', '6.3-inch phone', 'phone', 'compact', 402, 874,
    { x: 0, y: 0, width: 402, height: 874, radius: 56 },
    { x: 13, y: 17, width: 376, height: 840, radius: 38 }, { width: 1206, height: 2622 }),
  'duo-foldable': device('duo-foldable', 'Duo foldable', 'phone', 'wide', 800, 1760,
    { x: 0, y: 0, width: 800, height: 1760, radius: 64 },
    { x: 18, y: 20, width: 764, height: 1720, radius: 46 }, { width: 2208, height: 4840 }),

  'generic-tablet': device('generic-tablet', 'iPad Pro 11 (M5)', 'tablet', 'thin', 1668, 2420,
    { x: 0, y: 0, width: 1668, height: 2420, radius: 78 },
    { x: 30, y: 36, width: 1608, height: 2348, radius: 34 }, { width: 1668, height: 2420 }),
  'thin-tablet': device('thin-tablet', 'iPad Air 11 (M4)', 'tablet', 'thin', 1640, 2360,
    { x: 0, y: 0, width: 1640, height: 2360, radius: 74 },
    { x: 24, y: 30, width: 1592, height: 2300, radius: 42 }, { width: 1640, height: 2360 }),
  'classic-tablet': device('classic-tablet', 'iPad Pro 13 (M5)', 'tablet', 'thin', 2064, 2752,
    { x: 0, y: 0, width: 2064, height: 2752, radius: 62 },
    { x: 40, y: 42, width: 1984, height: 2668, radius: 24 }, { width: 2064, height: 2752 }),
  'wide-tablet': device('wide-tablet', 'Wide tablet', 'tablet', 'wide', 1280, 980,
    { x: 0, y: 0, width: 1280, height: 980, radius: 72 },
    { x: 28, y: 28, width: 1224, height: 924, radius: 38 }, undefined, false),
  'ipad-pro': device('ipad-pro', 'iPad Pro 12.9 (M2)', 'tablet', 'thin', 2048, 2732,
    { x: 0, y: 0, width: 2048, height: 2732, radius: 54 },
    { x: 38, y: 38, width: 1972, height: 2656, radius: 30 }, { width: 2048, height: 2732 }, false),
  'tablet-air-13': device('tablet-air-13', 'iPad Air 13 (M4)', 'tablet', 'thin', 2048, 2732,
    { x: 0, y: 0, width: 2048, height: 2732, radius: 54 },
    { x: 38, y: 38, width: 1972, height: 2656, radius: 30 }, { width: 2048, height: 2732 }),
  'tablet-mini': device('tablet-mini', 'iPad mini', 'tablet', 'compact', 1488, 2266,
    { x: 0, y: 0, width: 1488, height: 2266, radius: 40 },
    { x: 24, y: 24, width: 1440, height: 2218, radius: 26 }, { width: 1488, height: 2266 }),

  'generic-browser': device('generic-browser', 'Generic browser window', 'browser', 'modern', 1280, 820,
    { x: 0, y: 0, width: 1280, height: 820, radius: 22 },
    { x: 16, y: 94, width: 1248, height: 710, radius: 10 }),
  'compact-browser': device('compact-browser', 'Compact browser', 'browser', 'compact', 1280, 760,
    { x: 0, y: 0, width: 1280, height: 760, radius: 20 },
    { x: 16, y: 78, width: 1248, height: 666, radius: 10 }),
  'developer-browser': device('developer-browser', 'Developer browser', 'browser', 'developer', 1440, 900,
    { x: 0, y: 0, width: 1440, height: 900, radius: 22 },
    { x: 18, y: 136, width: 1404, height: 746, radius: 10 }),

  'generic-laptop': device('generic-laptop', 'MacBook Pro 14 (M4)', 'laptop', 'modern', 1512, 1020,
    { x: 0, y: 0, width: 1512, height: 910, radius: 28 },
    { x: 18, y: 20, width: 1476, height: 874, radius: 14 }, { width: 3024, height: 1964 }),
  'thin-laptop': device('thin-laptop', 'MacBook Pro 16 (M4)', 'laptop', 'thin', 1728, 1160,
    { x: 0, y: 0, width: 1728, height: 1044, radius: 30 },
    { x: 22, y: 24, width: 1684, height: 1000, radius: 16 }, { width: 3456, height: 2234 }),
  'workstation-laptop': device('workstation-laptop', 'MacBook Air 13 (M3)', 'laptop', 'modern', 1280, 864,
    { x: 0, y: 0, width: 1280, height: 766, radius: 24 },
    { x: 20, y: 20, width: 1240, height: 726, radius: 12 }, { width: 2560, height: 1664 }),
  'laptop-pro-14': device('laptop-pro-14', 'MacBook Pro 14 (M5)', 'laptop', 'thin', 1512, 1020,
    { x: 0, y: 0, width: 1512, height: 910, radius: 28 },
    { x: 18, y: 20, width: 1476, height: 874, radius: 14 }, { width: 3024, height: 1964 }),
  'laptop-pro-16': device('laptop-pro-16', 'MacBook Pro 16 (M5)', 'laptop', 'workstation', 1728, 1160,
    { x: 0, y: 0, width: 1728, height: 1044, radius: 30 },
    { x: 22, y: 24, width: 1684, height: 1000, radius: 16 }, { width: 3456, height: 2234 }),
  'laptop-air-13': device('laptop-air-13', 'MacBook Air 13 (M4)', 'laptop', 'modern', 1280, 864,
    { x: 0, y: 0, width: 1280, height: 766, radius: 24 },
    { x: 20, y: 20, width: 1240, height: 726, radius: 12 }, { width: 2560, height: 1664 }),
  'laptop-air-15': device('laptop-air-15', 'MacBook Air 15 (M4)', 'laptop', 'slim', 1440, 968,
    { x: 0, y: 0, width: 1440, height: 868, radius: 26 },
    { x: 20, y: 22, width: 1400, height: 828, radius: 14 }, { width: 2880, height: 1864 }),

  'generic-desktop': device('generic-desktop', 'Generic desktop monitor', 'desktop', 'modern', 6016, 3384,
    { x: 0, y: 0, width: 1600, height: 932, radius: 26 },
    { x: 36, y: 36, width: 1528, height: 860, radius: 18 }, undefined, false),
  'studio-display': device('studio-display', 'Studio Display', 'desktop', 'studio', 1700, 1150,
    { x: 0, y: 0, width: 1700, height: 956, radius: 28 },
    { x: 24, y: 22, width: 1652, height: 912, radius: 18 }, { width: 5120, height: 2880 }),
  'classic-monitor': device('classic-monitor', 'Classic monitor', 'desktop', 'classic', 1440, 1180,
    { x: 0, y: 0, width: 1440, height: 980, radius: 42 },
    { x: 76, y: 58, width: 1288, height: 820, radius: 24 }, undefined, false),
  'imac-24': device('imac-24', 'iMac 24 (M4)', 'desktop', 'modern', 2240, 1500,
    { x: 0, y: 0, width: 2240, height: 1400, radius: 24 },
    { x: 28, y: 28, width: 2184, height: 1228, radius: 12 }, { width: 4480, height: 2520 }),
  'pro-display-xdr': device('pro-display-xdr', 'Pro Display XDR', 'desktop', 'studio', 1800, 1240,
    { x: 0, y: 0, width: 1800, height: 1052, radius: 20 },
    { x: 20, y: 20, width: 1760, height: 990, radius: 10 }, { width: 6016, height: 3384 }),

  'generic-watch': device('generic-watch', 'Apple Watch Ultra', 'watch', 'rugged', 410, 502,
    { x: 16, y: 72, width: 328, height: 356, radius: 108 },
    { x: 34, y: 84, width: 292, height: 332, radius: 90 }, { width: 410, height: 502 }),
  'rugged-watch': device('rugged-watch', 'Rugged watch', 'watch', 'rugged', 400, 540,
    { x: 14, y: 82, width: 372, height: 376, radius: 92 },
    { x: 42, y: 94, width: 316, height: 352, radius: 74 }, undefined, false),
  'watch-42mm': device('watch-42mm', 'Apple Watch Series 10 42mm', 'watch', 'slim', 374, 446,
    { x: 14, y: 58, width: 346, height: 330, radius: 88 },
    { x: 32, y: 72, width: 310, height: 302, radius: 74 }, { width: 374, height: 446 }),
  'watch-46mm': device('watch-46mm', 'Apple Watch Series 10 46mm', 'watch', 'modern', 416, 496,
    { x: 16, y: 62, width: 384, height: 372, radius: 96 },
    { x: 34, y: 76, width: 348, height: 344, radius: 84 }, { width: 416, height: 496 }),
}
