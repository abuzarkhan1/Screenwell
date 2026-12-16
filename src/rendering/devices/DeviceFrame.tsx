import { Circle, Group, Image as KonvaImage, Line, Rect, Text } from 'react-konva'
import { DEFAULT_CROP, getCoverCropRect, getFitRect } from './crop-geometry'
import type { NormalizedCrop } from './crop-geometry'
import { DEVICE_REGISTRY } from './device-registry'
import type { DeviceDefinition, DeviceFrameStyle, DeviceId, DeviceShadow } from './device-registry'
import type { BrowserChrome, DeviceFinish } from '../../schemas/project'
import type { WatchBandStyle } from '../../schemas/project'

export interface DeviceFrameProps {
  deviceId: DeviceId
  image: HTMLImageElement | null
  style?: DeviceFrameStyle
  crop?: NormalizedCrop
  shadow?: DeviceShadow
  finish?: DeviceFinish
  watchBand?: WatchBandStyle
  /** Device only, no screen: the bezel, buttons and shell with a neutral display (G118). */
  displayOnly?: boolean
  /** Browser chrome variant, theme, address and UI scale (G115). */
  chrome?: BrowserChrome
  /** Cover crops cannot be stretched inside a projected frame, so fit and centre instead. */
  projected?: boolean
}

interface FramePalette {
  shell: string
  frameStroke: string
  screen: string
  chrome: string
  inset: string
  detail: string
  subtle: string
}

/**
 * Device finishes map to shell materials; the screen keeps its own palette so a burgundy phone
 * still reads as a phone (G114). `default` preserves today's light frame colours.
 */
const FINISH_SHELLS: Partial<Record<DeviceFinish, { shell: string; frameStroke: string; chrome: string; subtle: string; inset: string; screen: string }>> = {
  black: { shell: '#1c1d1f', frameStroke: '#0a0b0c', chrome: '#26282b', subtle: '#3a3d40', inset: '#141516', screen: '#0d0e0f' },
  silver: { shell: '#d9dadc', frameStroke: '#a7a9ad', chrome: '#cfd1d4', subtle: '#b9bbbf', inset: '#e6e7e9', screen: '#f7f8f9' },
  burgundy: { shell: '#5a1f2b', frameStroke: '#3a121b', chrome: '#672431', subtle: '#7d3442', inset: '#4b1a24', screen: '#f6eef0' },
  glacier: { shell: '#dfeef3', frameStroke: '#a8c4ce', chrome: '#d2e5eb', subtle: '#bcd5dd', inset: '#eaf4f7', screen: '#f9fcfd' },
  gold: { shell: '#dcc79b', frameStroke: '#b09a6c', chrome: '#d3bd90', subtle: '#bfa878', inset: '#e9dcc0', screen: '#fbf8f0' },
}

type ChromeTheme = 'light' | 'dark' | 'graphite'
const CHROME_THEMES: Record<ChromeTheme, { shell: string; chrome: string; inset: string; detail: string; subtle: string }> = {
  light: { shell: '#f6f7f8', chrome: '#eceef0', inset: '#ffffff', detail: '#6b7378', subtle: '#c9ced2' },
  dark: { shell: '#222528', chrome: '#2b2f33', inset: '#34393e', detail: '#a9b1b7', subtle: '#4a5056' },
  graphite: { shell: '#e9f2f6', chrome: '#dcebf2', inset: '#f4fafc', detail: '#5d7783', subtle: '#c3d8e1' },
}

function withFinish(palette: FramePalette, finish?: DeviceFinish): FramePalette {
  if (!finish || finish === 'default') return palette
  const shell = FINISH_SHELLS[finish]
  return shell ? { ...palette, ...shell } : palette
}

function getPalette(style: DeviceFrameStyle): FramePalette {
  /* G059 — a real metal material: brushed shell, cool screen, its own stroke. Not "dark + silver". */
  if (style === 'metal') {
    return {
      shell: '#c9ccd0',
      frameStroke: '#8f949a',
      screen: '#1b1e21',
      chrome: '#d5d8dc',
      inset: '#e3e5e8',
      detail: '#6f757b',
      subtle: '#a7acb2',
    }
  }

  if (style === 'outline') {
    return {
      shell: 'rgba(0,0,0,0)',
      frameStroke: '#485756',
      screen: '#f8faf9',
      chrome: 'rgba(0,0,0,0)',
      inset: 'rgba(0,0,0,0)',
      detail: '#485756',
      subtle: '#758382',
    }
  }

  if (style === 'glass-dark') {
    return {
      shell: '#303c43',
      frameStroke: '#18242a',
      screen: '#101719',
      chrome: '#39464c',
      inset: '#222d32',
      detail: '#a9b8bc',
      subtle: '#68777c',
    }
  }

  if (style === 'dark' || style === 'inset-dark') {
    return {
      shell: style === 'inset-dark' ? '#1d272c' : '#252d30',
      frameStroke: '#11191b',
      screen: '#101719',
      chrome: '#30393c',
      inset: style === 'inset-dark' ? '#101719' : '#20292c',
      detail: '#8c999a',
      subtle: '#596668',
    }
  }

  if (style === 'glass-light' || style === 'liquid-glass') {
    return {
      shell: style === 'liquid-glass' ? '#d7e5e9' : '#e8f0f2',
      frameStroke: style === 'liquid-glass' ? '#92adb6' : '#a9bdc3',
      screen: '#f8fbfc',
      chrome: style === 'liquid-glass' ? '#d8e7eb' : '#e3edf0',
      inset: '#f1f6f7',
      detail: '#69848c',
      subtle: style === 'liquid-glass' ? '#b2c9ce' : '#c5d5d9',
    }
  }

  if (style === 'inset-light') {
    return {
      shell: '#e2e8e5',
      frameStroke: '#b9c4bf',
      screen: '#f8faf9',
      chrome: '#dce3df',
      inset: '#cfd9d4',
      detail: '#647570',
      subtle: '#bdc9c4',
    }
  }

  if (style === 'border') {
    return {
      shell: '#f5f7f6',
      frameStroke: '#34454b',
      screen: '#fbfcfb',
      chrome: '#e8edeb',
      inset: '#f0f3f2',
      detail: '#56686d',
      subtle: '#bdc9c5',
    }
  }

  if (style === 'bezel') {
    return {
      shell: '#17191b',
      frameStroke: '#050607',
      screen: '#f8faf9',
      chrome: '#24272a',
      inset: '#0d0e10',
      detail: '#747a80',
      subtle: '#33373b',
    }
  }

  return {
    shell: '#edf1ef',
    frameStroke: '#b8c2c0',
    screen: '#f8faf9',
    chrome: '#e5eae8',
    inset: '#f5f7f6',
    detail: '#73817f',
    subtle: '#c4cecb',
  }
}

function getFrameStrokeWidth(style: DeviceFrameStyle): number {
  /* G060 — bezel and border are different treatments: a bezel is a thick chassis edge, a border a thin rule. */
  if (style === 'outline') return 3
  if (style === 'bezel') return 4
  if (style === 'border') return 1.5
  if (style === 'metal') return 2
  return 1.5
}

function ScreenContent({
  device,
  image,
  crop,
  palette,
  style,
  fit = false,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  fit?: boolean
}) {
  const screen = device.screen
  const drawableImage = image && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0 ? image : null
  const sourceCrop = drawableImage
    ? getCoverCropRect(drawableImage.naturalWidth, drawableImage.naturalHeight, screen.width, screen.height, crop)
    : null
  // In a projected frame the cover rect cannot stretch uniformly, so fit and centre instead.
  const fitted = fit && drawableImage
    ? getFitRect(drawableImage.naturalWidth, drawableImage.naturalHeight, screen.width, screen.height)
    : null
  const radius = Math.min(screen.radius, screen.width / 2, screen.height / 2)
  const inset = style === 'inset-light' || style === 'inset-dark'
  const glass = style === 'glass-light' || style === 'glass-dark' || style === 'liquid-glass'

  return (
    <>
      {inset && (
        <Rect
          x={screen.x - 8}
          y={screen.y - 8}
          width={screen.width + 16}
          height={screen.height + 16}
          cornerRadius={radius + 8}
          fill={palette.inset}
          stroke={palette.detail}
          strokeWidth={1}
          listening={false}
        />
      )}
      <Group
        clipFunc={(context) => {
          context.beginPath()
          context.roundRect(screen.x, screen.y, screen.width, screen.height, radius)
        }}
      >
        <Rect x={screen.x} y={screen.y} width={screen.width} height={screen.height} fill={palette.screen} />
        {drawableImage && (fitted ? (
          <KonvaImage
            image={drawableImage}
            x={screen.x + fitted.x}
            y={screen.y + fitted.y}
            width={fitted.width}
            height={fitted.height}
          />
        ) : sourceCrop ? (
          <KonvaImage
            image={drawableImage}
            x={screen.x}
            y={screen.y}
            width={screen.width}
            height={screen.height}
            crop={sourceCrop}
          />
        ) : null)}
        {glass && (
          <Rect
            x={screen.x}
            y={screen.y}
            width={screen.width}
            height={screen.height}
            cornerRadius={radius}
            fillLinearGradientStartPoint={{ x: 0, y: 0 }}
            fillLinearGradientEndPoint={{ x: screen.width, y: screen.height }}
            fillLinearGradientColorStops={[0, 'rgba(255,255,255,0.17)', 0.28, 'rgba(255,255,255,0.045)', 0.72, 'rgba(255,255,255,0)', 1, 'rgba(255,255,255,0.035)']}
            opacity={style === 'liquid-glass' ? 0.86 : 0.64}
            listening={false}
            perfectDrawEnabled={false}
          />
        )}
      </Group>
    </>
  )
}

function FrameShadow({ shadow }: { shadow: DeviceShadow }) {
  return {
    shadowColor: shadow.color,
    shadowBlur: shadow.blur,
    shadowOffsetX: shadow.offsetX,
    shadowOffsetY: shadow.offsetY,
    shadowOpacity: shadow.opacity,
  }
}

function PhoneFrame({
  device,
  image,
  crop,
  palette,
  style,
  shadow,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  shadow: DeviceShadow
  projected?: boolean
}) {
  const strokeWidth = getFrameStrokeWidth(style)
  const { body, screen } = device
  const transparent = style === 'outline' ? 'rgba(0,0,0,0)' : palette.subtle
  const buttonWidth = Math.max(4, device.width * 0.014)
  const phoneRadius = Math.min(body.radius, device.width / 2, device.height / 2)

  return (
    <>
      <Rect
        x={body.x}
        y={body.y}
        width={body.width}
        height={body.height}
        cornerRadius={phoneRadius}
        fill={palette.shell}
        stroke={palette.frameStroke}
        strokeWidth={strokeWidth}
        {...FrameShadow({ shadow })}
      />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      {device.design === 'classic' ? (
        <>
          <Rect x={device.width * 0.42} y={screen.y * 0.34} width={device.width * 0.16} height={5} cornerRadius={3} fill={transparent} stroke={palette.detail} strokeWidth={style === 'outline' ? 1 : 0} />
          <Circle x={device.width * 0.62} y={screen.y * 0.43} radius={3.5} fill={transparent} stroke={palette.detail} strokeWidth={style === 'outline' ? 1 : 0} />
          <Circle x={device.width / 2} y={body.y + body.height - device.height * 0.045} radius={device.width * 0.035} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.chrome} stroke={palette.detail} strokeWidth={style === 'outline' ? 1.5 : 1} />
        </>
      ) : device.design === 'notched' ? (
        <>
          <Rect x={device.width * 0.34} y={screen.y + 1} width={device.width * 0.32} height={Math.max(14, screen.height * 0.022)} cornerRadius={10} fill="#151b1d" />
          <Circle x={device.width * 0.61} y={screen.y + 8} radius={2} fill="#58666a" />
        </>
      ) : (
        <>
          <Rect x={device.width * 0.41} y={Math.max(6, (screen.y - 5) / 2)} width={device.width * 0.16} height={5} cornerRadius={3} fill={transparent} stroke={palette.detail} strokeWidth={style === 'outline' ? 1 : 0} />
          <Circle x={device.width * 0.63} y={Math.max(8, (screen.y - 3) / 2)} radius={3} fill={transparent} stroke={palette.detail} strokeWidth={style === 'outline' ? 1 : 0} />
        </>
      )}
      {device.design === 'rugged' && (
        <Rect x={device.width * 0.018} y={device.height * 0.012} width={device.width * 0.964} height={device.height * 0.976} cornerRadius={phoneRadius * 0.92} fill="rgba(0,0,0,0)" stroke={palette.detail} strokeWidth={2} opacity={0.72} />
      )}
      <Rect x={device.width - buttonWidth * 1.8} y={device.height * 0.22} width={buttonWidth} height={device.height * 0.085} cornerRadius={buttonWidth / 2} fill={palette.subtle} stroke={style === 'outline' ? palette.frameStroke : undefined} strokeWidth={style === 'outline' ? 1 : 0} />
      <Rect x={device.width - buttonWidth * 1.8} y={device.height * 0.34} width={buttonWidth} height={device.height * 0.055} cornerRadius={buttonWidth / 2} fill={palette.subtle} stroke={style === 'outline' ? palette.frameStroke : undefined} strokeWidth={style === 'outline' ? 1 : 0} />
      <Rect x={device.width * 0.006} y={device.height * 0.29} width={buttonWidth * 0.72} height={device.height * 0.07} cornerRadius={buttonWidth / 2} fill={palette.subtle} opacity={device.design === 'rugged' ? 1 : 0.72} />
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={phoneRadius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
    </>
  )
}

function BrowserChromeBar({
  device,
  chrome,
  headerHeight,
  radius,
  palette,
  outline,
  outlineWidth,
}: {
  device: DeviceDefinition
  chrome: BrowserChrome
  headerHeight: number
  radius: number
  palette: FramePalette
  outline?: string
  outlineWidth: number
}) {
  const theme = CHROME_THEMES[chrome.theme ?? 'light']
  const variant = chrome.variant ?? 'auto'
  const scale = chrome.uiScale ?? 1
  const bar = { ...palette, chrome: theme.chrome, inset: theme.inset, detail: theme.detail, subtle: theme.subtle }
  const address = chrome.address?.trim()
  const desktop = variant === 'chrome' || variant === 'arc' || (variant === 'auto' && device.design === 'modern')
  const minimal = variant === 'minimal'

  const addressField = (x: number, y: number, width: number, height: number, r: number) => (
    <>
      <Rect x={x} y={y} width={width} height={height} cornerRadius={r} fill={bar.inset} stroke={outline} strokeWidth={outlineWidth} />
      {address && (
        <Text
          x={x + height * 0.5}
          y={y + height / 2}
          text={address}
          fontSize={Math.max(8, height * 0.42)}
          fontFamily="Inter Variable, system-ui, sans-serif"
          fill={bar.detail}
          verticalAlign="middle"
          listening={false}
        />
      )}
    </>
  )

  if (minimal) {
    return (
      <>
        <Rect width={device.width} height={headerHeight} cornerRadius={[radius, radius, 0, 0]} fill={bar.chrome} />
        {addressField(device.width * 0.2, headerHeight * 0.28, device.width * 0.6, headerHeight * 0.44, headerHeight * 0.22)}
      </>
    )
  }

  if (variant === 'arc') {
    return (
      <>
        <Rect width={device.width} height={headerHeight} cornerRadius={[radius, radius, 0, 0]} fill={bar.chrome} />
        <Rect x={device.width * 0.06} y={headerHeight * 0.22} width={device.width * 0.14} height={headerHeight * 0.56} cornerRadius={headerHeight * 0.28} fill={bar.chrome} opacity={0.6} />
        {addressField(device.width * 0.24, headerHeight * 0.22, device.width * 0.56, headerHeight * 0.56, headerHeight * 0.28)}
        <Circle x={device.width * 0.86} y={headerHeight / 2} radius={Math.max(4, headerHeight * 0.08)} fill={bar.detail} />
        <Circle x={device.width * 0.9} y={headerHeight / 2} radius={Math.max(4, headerHeight * 0.08)} fill={bar.subtle} />
      </>
    )
  }

  if (desktop) {
    return (
      <>
        <Rect width={device.width} height={headerHeight} cornerRadius={[radius, radius, 0, 0]} fill={bar.chrome} />
        {[0, 1, 2].map((item) => (
          <Circle
            key={item}
            x={device.width * 0.018 + item * Math.max(12, headerHeight * 0.18) * scale}
            y={headerHeight / 2}
            radius={Math.max(4, headerHeight * 0.075) * scale}
            fill={bar.subtle}
            stroke={outline}
            strokeWidth={outlineWidth}
          />
        ))}
        {addressField(device.width * 0.14, headerHeight * 0.22, device.width * 0.72, headerHeight * 0.56, headerHeight * 0.28)}
        <Circle x={device.width * 0.93} y={headerHeight / 2} radius={Math.max(4, headerHeight * 0.08) * scale} fill={bar.detail} />
        <Line points={[0, headerHeight, device.width, headerHeight]} stroke={bar.detail} strokeWidth={1} opacity={0.18} />
      </>
    )
  }

  return (
    <>
      <Rect width={device.width} height={headerHeight} cornerRadius={[radius, radius, 0, 0]} fill={bar.chrome} />
      {[0, 1, 2].map((item) => (
        <Circle key={item} x={device.width * (0.022 + item * 0.014 * scale)} y={headerHeight * 0.3} radius={5 * scale} fill={item === 0 ? bar.subtle : bar.subtle} stroke={outline} strokeWidth={outlineWidth} />
      ))}
      <Rect x={device.width * 0.065} y={headerHeight * 0.13} width={device.width * 0.15} height={headerHeight * 0.34} cornerRadius={8} fill={bar.inset} stroke={outline} strokeWidth={outlineWidth} />
      {[0, 1, 2].map((item) => (
        <Rect key={item} x={device.width * (0.024 + item * 0.027 * scale)} y={headerHeight * 0.66} width={device.width * 0.018} height={headerHeight * 0.22} cornerRadius={headerHeight * 0.11} fill={bar.inset} />
      ))}
      {addressField(device.width * 0.1, headerHeight * 0.61, device.width * 0.8, headerHeight * 0.29, 14)}
      <Circle x={device.width * 0.94} y={headerHeight * 0.75} radius={5} fill={bar.inset} />
    </>
  )
}

function BrowserFrame({
  device,
  image,
  crop,
  palette,
  style,
  shadow,
  chrome,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  shadow: DeviceShadow
  chrome?: BrowserChrome
  projected?: boolean
}) {
  const strokeWidth = getFrameStrokeWidth(style)
  const { body, screen } = device
  const headerHeight = screen.y
  const radius = Math.min(body.radius, body.width * 0.04, body.height * 0.08)
  const outline = style === 'outline' ? palette.frameStroke : undefined
  const outlineWidth = style === 'outline' ? 1 : 0
  const themeChrome = chrome ? CHROME_THEMES[chrome.theme ?? 'light'] : null

  return (
    <>
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={radius} fill={themeChrome?.shell ?? palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} {...FrameShadow({ shadow })} />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      {chrome ? (
        <BrowserChromeBar device={device} chrome={chrome} headerHeight={headerHeight} radius={radius} palette={palette} outline={outline} outlineWidth={outlineWidth} />
      ) : (
        <LegacyBrowserChrome device={device} palette={palette} headerHeight={headerHeight} radius={radius} outline={outline} outlineWidth={outlineWidth} />
      )}
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={radius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
    </>
  )
}

function LegacyBrowserChrome({
  device,
  palette,
  headerHeight,
  radius,
  outline,
  outlineWidth,
}: {
  device: DeviceDefinition
  palette: FramePalette
  headerHeight: number
  radius: number
  outline?: string
  outlineWidth: number
}) {
  const { screen } = device
  return (
    <>
      <Rect width={device.width} height={headerHeight} cornerRadius={[radius, radius, 0, 0]} fill={palette.chrome} />
      <Rect x={0} y={headerHeight - 2} width={device.width} height={2} fill={palette.frameStroke} opacity={0.35} />
      {device.design === 'compact' ? (
        <>
          {[0, 1, 2].map((item) => <Circle key={item} x={device.width * (0.035 + item * 0.018)} y={headerHeight / 2} radius={5} fill={item === 0 ? palette.detail : palette.subtle} />)}
          <Rect x={device.width * 0.12} y={headerHeight * 0.2} width={device.width * 0.76} height={headerHeight * 0.6} cornerRadius={headerHeight * 0.18} fill={palette.inset} stroke={outline} strokeWidth={outlineWidth} />
          <Circle x={device.width * 0.94} y={headerHeight / 2} radius={5} fill={palette.detail} />
        </>
      ) : device.design === 'developer' ? (
        <>
          {[0, 1, 2].map((item) => <Circle key={item} x={device.width * (0.025 + item * 0.015)} y={20} radius={4.5} fill={item === 0 ? palette.detail : palette.subtle} />)}
          <Rect x={device.width * 0.1} y={8} width={device.width * 0.72} height={25} cornerRadius={7} fill={palette.inset} stroke={outline} strokeWidth={outlineWidth} />
          <Line points={[0, 43, device.width, 43]} stroke={palette.frameStroke} opacity={0.22} />
          {[0, 1, 2, 3].map((item) => <Rect key={item} x={device.width * (0.03 + item * 0.12)} y={52} width={device.width * 0.1} height={20} cornerRadius={5} fill={palette.inset} />)}
          <Rect x={device.width * 0.02} y={84} width={device.width * 0.96} height={screen.y - 94} cornerRadius={7} fill={palette.chrome} stroke={outline} strokeWidth={outlineWidth} />
        </>
      ) : (
        <>
          {[0, 1, 2].map((item) => <Circle key={item} x={device.width * (0.022 + item * 0.014)} y={headerHeight * 0.3} radius={5} fill={item === 0 ? palette.detail : palette.subtle} />)}
          <Rect x={device.width * 0.065} y={headerHeight * 0.13} width={device.width * 0.15} height={headerHeight * 0.34} cornerRadius={8} fill={palette.inset} stroke={outline} strokeWidth={outlineWidth} />
          {[0, 1, 2].map((item) => <Rect key={item} x={device.width * (0.024 + item * 0.027)} y={headerHeight * 0.66} width={device.width * 0.018} height={headerHeight * 0.22} cornerRadius={headerHeight * 0.11} fill={palette.inset} />)}
          <Rect x={device.width * 0.1} y={headerHeight * 0.61} width={device.width * 0.8} height={headerHeight * 0.29} cornerRadius={14} fill={palette.inset} stroke={outline} strokeWidth={outlineWidth} />
          <Circle x={device.width * 0.94} y={headerHeight * 0.75} radius={5} fill={palette.inset} />
        </>
      )}
    </>
  )
}

function LaptopFrame({
  device,
  image,
  crop,
  palette,
  style,
  shadow,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  shadow: DeviceShadow
  projected?: boolean
}) {
  const strokeWidth = getFrameStrokeWidth(style)
  const { body } = device
  const baseTop = body.y + body.height
  const baseHeight = Math.max(1, device.height - baseTop)
  const points = [0, baseTop, device.width, baseTop, device.width * 0.93, device.height, device.width * 0.07, device.height]
  const trackpadWidth = device.width * (device.design === 'workstation' ? 0.16 : 0.11)
  const trackpadHeight = Math.max(5, baseHeight * 0.07)

  return (
    <>
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={body.radius} fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} {...FrameShadow({ shadow })} />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={body.radius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Line points={points} closed fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} lineJoin="round" />
      <Line points={[1, baseTop, device.width - 1, baseTop]} stroke={palette.detail} strokeWidth={Math.max(1.5, baseHeight * 0.02)} />
      <Rect x={(device.width - trackpadWidth) / 2} y={baseTop + baseHeight * 0.45} width={trackpadWidth} height={trackpadHeight} cornerRadius={trackpadHeight / 2} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.subtle} stroke={style === 'outline' ? palette.detail : undefined} strokeWidth={style === 'outline' ? 1.5 : 0} />
      {device.design === 'workstation' && [0, 1, 2].map((item) => <Circle key={item} x={device.width * (0.37 + item * 0.02)} y={baseTop + baseHeight * 0.15} radius={2} fill={palette.detail} />)}
    </>
  )
}

function TabletFrame({
  device,
  image,
  crop,
  palette,
  style,
  shadow,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  shadow: DeviceShadow
  projected?: boolean
}) {
  const strokeWidth = getFrameStrokeWidth(style)
  const { body, screen } = device
  const radius = Math.min(body.radius, body.width / 2, body.height / 2)
  const bottomControlY = body.y + body.height - Math.min(30, body.height * 0.04)

  return (
    <>
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={radius} fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} {...FrameShadow({ shadow })} />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      <Circle x={device.width / 2} y={Math.max(body.y + 12, screen.y * 0.5)} radius={device.design === 'thin' ? 2.5 : 3.5} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.detail} stroke={palette.detail} strokeWidth={style === 'outline' ? 1.5 : 0} />
      {device.design === 'classic' ? (
        <>
          <Circle x={device.width / 2} y={bottomControlY} radius={device.width * 0.022} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.chrome} stroke={palette.detail} strokeWidth={style === 'outline' ? 1.5 : 1} />
          <Rect x={device.width * 0.46} y={screen.y * 0.38} width={device.width * 0.08} height={4} cornerRadius={2} fill={palette.detail} />
        </>
      ) : device.design === 'modern' ? (
        <Circle x={device.width / 2} y={bottomControlY} radius={4} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.subtle} stroke={palette.detail} strokeWidth={style === 'outline' ? 1.2 : 0} />
      ) : null}
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={radius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
    </>
  )
}

function DesktopFrame({
  device,
  image,
  crop,
  palette,
  style,
  shadow,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  shadow: DeviceShadow
  projected?: boolean
}) {
  const strokeWidth = getFrameStrokeWidth(style)
  const { body, screen } = device
  const displayBottom = body.y + body.height
  const standHeight = Math.max(1, device.height - displayBottom)
  const neckTop = displayBottom
  const neckBottom = device.height - standHeight * 0.31
  const stand = [device.width * 0.42, neckTop, device.width * 0.58, neckTop, device.width * 0.64, neckBottom, device.width * 0.36, neckBottom]
  const base = [device.width * 0.32, neckBottom, device.width * 0.68, neckBottom, device.width * 0.72, device.height - standHeight * 0.06, device.width * 0.28, device.height - standHeight * 0.06]

  return (
    <>
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={body.radius} fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} {...FrameShadow({ shadow })} />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      <Circle x={device.width / 2} y={Math.max(10, screen.y * 0.5)} radius={device.design === 'studio' ? 3 : 4} fill={style === 'outline' ? 'rgba(0,0,0,0)' : palette.detail} stroke={palette.detail} strokeWidth={style === 'outline' ? 1.5 : 0} />
      {device.design === 'classic' && <><Rect x={device.width * 0.38} y={screen.y + screen.height + standHeight * 0.08} width={device.width * 0.24} height={5} cornerRadius={3} fill={palette.detail} /><Circle x={device.width * 0.68} y={screen.y + screen.height + standHeight * 0.1} radius={3} fill={palette.detail} /></>}
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={body.radius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Line points={stand} closed fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} lineJoin="round" />
      <Line points={base} closed fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} lineJoin="round" />
      <Line points={[device.width * 0.29, device.height - standHeight * 0.045, device.width * 0.71, device.height - standHeight * 0.045]} stroke={palette.detail} strokeWidth={2} />
    </>
  )
}

function WatchFrame({
  device,
  image,
  crop,
  palette,
  style,
  watchBand,
  shadow,
  projected,
}: {
  device: DeviceDefinition
  image: HTMLImageElement | null
  crop: NormalizedCrop
  palette: FramePalette
  style: DeviceFrameStyle
  watchBand?: WatchBandStyle
  shadow: DeviceShadow
  projected?: boolean
}) {
  const { body } = device
  const strokeWidth = getFrameStrokeWidth(style)
  const strapWidth = device.width * (device.design === 'rugged' ? 0.52 : 0.43)
  const strapX = (device.width - strapWidth) / 2
  const strapTop = body.y + body.height * 0.12
  const strapBottom = body.y + body.height * 0.88
  const caseRadius = Math.min(body.radius, body.width / 2, body.height / 2)
  const crownWidth = device.width * 0.055
  const bandStyle = watchBand ?? 'sport'
  const bandColor = bandStyle === 'leather'
    ? '#704938'
    : bandStyle === 'steel'
      ? '#aeb4ba'
      : bandStyle === 'woven'
        ? '#8d969d'
        : '#30343a'

  return (
    <>
      <Rect x={strapX} y={0} width={strapWidth} height={strapTop + 3} cornerRadius={[strapWidth * 0.18, strapWidth * 0.18, 4, 4]} fill={bandColor} stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Rect x={strapX} y={strapBottom - 3} width={strapWidth} height={device.height - strapBottom + 3} cornerRadius={[4, 4, strapWidth * 0.18, strapWidth * 0.18]} fill={bandColor} stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Line points={[strapX + strapWidth * 0.2, strapTop * 0.48, strapX + strapWidth * 0.8, strapTop * 0.48]} stroke={palette.detail} strokeWidth={2} opacity={0.55} />
      {bandStyle === 'woven' && Array.from({ length: 7 }).map((_, index) => (
        <Line key={`band-weave-${index}`} points={[strapX + strapWidth * (0.2 + index * 0.1), 0, strapX + strapWidth * (0.2 + index * 0.1), device.height]} stroke="rgba(255,255,255,0.28)" strokeWidth={Math.max(1, strapWidth * 0.012)} listening={false} />
      ))}
      {bandStyle === 'steel' && Array.from({ length: 5 }).map((_, index) => (
        <Line key={`band-link-${index}`} points={[strapX, (index + 1) * strapTop * 0.13, strapX + strapWidth, (index + 1) * strapTop * 0.13]} stroke="rgba(35,40,45,0.28)" strokeWidth={Math.max(1, strapWidth * 0.018)} listening={false} />
      ))}
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={caseRadius} fill={palette.shell} stroke={palette.frameStroke} strokeWidth={strokeWidth} {...FrameShadow({ shadow })} />
      <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      {device.design === 'rugged' && <Rect x={body.x + 8} y={body.y + 8} width={body.width - 16} height={body.height - 16} cornerRadius={caseRadius * 0.9} fill="rgba(0,0,0,0)" stroke={palette.detail} strokeWidth={2} />}
      <Rect x={device.width - crownWidth * 0.4} y={body.y + body.height * 0.36} width={crownWidth} height={body.height * 0.17} cornerRadius={crownWidth / 2} fill={palette.subtle} stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Circle x={device.width - crownWidth * 0.1} y={body.y + body.height * 0.62} radius={crownWidth * 0.55} fill={palette.subtle} stroke={palette.frameStroke} strokeWidth={strokeWidth} />
      <Rect x={body.x} y={body.y} width={body.width} height={body.height} cornerRadius={caseRadius} fill="rgba(0,0,0,0)" stroke={palette.frameStroke} strokeWidth={strokeWidth} />
    </>
  )
}

export function DeviceFrame({ deviceId, image, style = 'light', crop = DEFAULT_CROP, shadow, finish, watchBand, displayOnly, chrome, projected }: DeviceFrameProps) {
  const device = DEVICE_REGISTRY[deviceId]
  const palette = withFinish(getPalette(style), finish)
  const resolvedShadow = shadow ?? device.defaultShadow
  const shared = { device, image, crop, palette, style, shadow: resolvedShadow, fit: projected, watchBand }

  if (displayOnly) {
    const { screen } = device
    const radius = Math.min(screen.radius, screen.width / 2, screen.height / 2)
    return (
      <Group>
        <Rect
          x={screen.x}
          y={screen.y}
          width={screen.width}
          height={screen.height}
          cornerRadius={radius}
          fill={palette.screen}
          {...FrameShadow({ shadow: resolvedShadow })}
        />
        <ScreenContent device={device} image={image} crop={crop} palette={palette} style={style} fit={projected} />
      </Group>
    )
  }

  return (
    <Group>
      {device.category === 'phone' && <PhoneFrame {...shared} />}
      {device.category === 'tablet' && <TabletFrame {...shared} />}
      {device.category === 'browser' && <BrowserFrame {...shared} chrome={chrome} />}
      {device.category === 'laptop' && <LaptopFrame {...shared} />}
      {device.category === 'desktop' && <DesktopFrame {...shared} />}
      {device.category === 'watch' && <WatchFrame {...shared} />}
    </Group>
  )
}
