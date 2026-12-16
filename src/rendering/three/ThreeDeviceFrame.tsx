import { useEffect, useMemo, useRef, useState } from 'react'
import { Group, Image as KonvaImage } from 'react-konva'
import type Konva from 'konva'
import { DEFAULT_DEVICE_3D_SETTINGS, type Device3DSettings, type DeviceLayer } from '../../schemas/project'
import { DeviceFrame, DEVICE_REGISTRY } from '../devices'
import type { DeviceId } from '../devices'
import { ThreeDeviceRenderer } from './device-renderer'

export type ThreeDRendererStatus = 'checking' | 'ready' | 'unavailable'

interface ThreeDeviceFrameProps {
  layer: DeviceLayer
  camera?: Partial<Device3DSettings>
  image: HTMLImageElement
  width: number
  height: number
  onStatusChange: (status: ThreeDRendererStatus) => void
}


export function ThreeDeviceFrame({ layer, camera, image, width, height, onStatusChange }: ThreeDeviceFrameProps) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [rendererVersion, setRendererVersion] = useState(0)
  const rendererRef = useRef<ThreeDeviceRenderer | null>(null)
  const imageRef = useRef<Konva.Image>(null)
  const device = DEVICE_REGISTRY[layer.deviceId as DeviceId]
  const settings = useMemo(() => ({ ...DEFAULT_DEVICE_3D_SETTINGS, ...layer.render3d, ...camera }), [camera, layer.render3d])

  useEffect(() => {
    onStatusChange('checking')
    const output = document.createElement('canvas')
    let renderer: ThreeDeviceRenderer
    try {
      renderer = new ThreeDeviceRenderer(output, device, width, height)
      renderer.onContextLost = () => {
        renderer.dispose()
        if (rendererRef.current === renderer) rendererRef.current = null
        setCanvas(null)
        onStatusChange('unavailable')
      }
      rendererRef.current = renderer
      setCanvas(output)
      setRendererVersion((version) => version + 1)
    } catch {
      rendererRef.current = null
      setCanvas(null)
      onStatusChange('unavailable')
      return
    }

    return () => {
      renderer.dispose()
      if (rendererRef.current === renderer) rendererRef.current = null
    }
  }, [device, height, onStatusChange, width])

  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return
    try {
      renderer.update({
        deviceId: layer.deviceId as DeviceId,
        orientation: layer.orientation,
        style: layer.style,
        image,
        crop: layer.screen.crop,
        settings,
        shadow: layer.shadow,
      })
      imageRef.current?.getLayer()?.batchDraw()
      onStatusChange('ready')
    } catch {
      renderer.dispose()
      if (rendererRef.current === renderer) rendererRef.current = null
      setCanvas(null)
      onStatusChange('unavailable')
    }
  }, [camera, image, layer.deviceId, layer.orientation, layer.screen.crop, layer.shadow, layer.style, onStatusChange, rendererVersion, settings])

  if (!canvas) {
    const landscape = (device.category === 'phone' || device.category === 'tablet') && layer.orientation === 'landscape'
    return (
      <Group x={landscape ? device.height : 0} rotation={landscape ? 90 : 0}>
        <DeviceFrame
          deviceId={layer.deviceId}
          image={image}
          style={layer.style}
          watchBand={layer.watchBand}
          crop={layer.screen.crop}
          shadow={layer.shadow}
        />
      </Group>
    )
  }

  return (
    <KonvaImage
      ref={imageRef}
      key={rendererVersion}
      image={canvas}
      x={0}
      y={0}
      width={width}
      height={height}
      listening={true}
      perfectDrawEnabled={false}
    />
  )
}
