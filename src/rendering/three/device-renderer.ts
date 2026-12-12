import * as THREE from 'three'
import type { DeviceDefinition, DeviceFrameStyle, DeviceId, DeviceShadow } from '../devices/device-registry'
import type { NormalizedCrop } from '../devices/crop-geometry'
import { getCoverCropRect } from '../devices/crop-geometry'

export interface Device3DSettings {
  rotationX: number
  rotationY: number
  perspective: number
  lighting: number
}

export interface ThreeDeviceRenderOptions {
  deviceId: DeviceId
  orientation: 'portrait' | 'landscape'
  style: DeviceFrameStyle
  image: HTMLImageElement
  crop: NormalizedCrop
  settings: Device3DSettings
  shadow: DeviceShadow
}

interface DevicePalette {
  shell: string
  edge: string
  glass: string
  chrome: string
  detail: string
}

function paletteFor(style: DeviceFrameStyle): DevicePalette {
  if (style === 'dark' || style === 'inset-dark' || style === 'glass-dark') {
    return { shell: '#222a2e', edge: '#111719', glass: '#05090b', chrome: '#303a3e', detail: '#829196' }
  }
  if (style === 'liquid-glass') {
    return { shell: '#c5dce1', edge: '#7998a0', glass: '#182125', chrome: '#dce9ec', detail: '#66828b' }
  }
  if (style === 'glass-light') {
    return { shell: '#dce7e9', edge: '#9db1b5', glass: '#192124', chrome: '#e7eff0', detail: '#748a8d' }
  }
  if (style === 'inset-light') {
    return { shell: '#dce3df', edge: '#aebbb5', glass: '#1a2225', chrome: '#d4ddd8', detail: '#718079' }
  }
  if (style === 'outline' || style === 'border') {
    return { shell: '#687a7d', edge: '#32464b', glass: '#11191c', chrome: '#b8c5c2', detail: '#526568' }
  }
  return { shell: '#dce2e0', edge: '#aab8b4', glass: '#172023', chrome: '#e6ece9', detail: '#75827f' }
}

function roundedRectangle(
  width: number,
  height: number,
  radius: number,
  centerX = 0,
  centerY = 0,
  clockwise = false,
): THREE.Shape {
  const halfWidth = width / 2
  const halfHeight = height / 2
  const r = Math.max(0, Math.min(radius, halfWidth, halfHeight))
  const shape = new THREE.Shape()
  if (clockwise) {
    shape.moveTo(centerX - halfWidth + r, centerY - halfHeight)
    shape.quadraticCurveTo(centerX - halfWidth, centerY - halfHeight, centerX - halfWidth, centerY - halfHeight + r)
    shape.lineTo(centerX - halfWidth, centerY + halfHeight - r)
    shape.quadraticCurveTo(centerX - halfWidth, centerY + halfHeight, centerX - halfWidth + r, centerY + halfHeight)
    shape.lineTo(centerX + halfWidth - r, centerY + halfHeight)
    shape.quadraticCurveTo(centerX + halfWidth, centerY + halfHeight, centerX + halfWidth, centerY + halfHeight - r)
    shape.lineTo(centerX + halfWidth, centerY - halfHeight + r)
    shape.quadraticCurveTo(centerX + halfWidth, centerY - halfHeight, centerX + halfWidth - r, centerY - halfHeight)
  } else {
    shape.moveTo(centerX - halfWidth + r, centerY - halfHeight)
    shape.lineTo(centerX + halfWidth - r, centerY - halfHeight)
    shape.quadraticCurveTo(centerX + halfWidth, centerY - halfHeight, centerX + halfWidth, centerY - halfHeight + r)
    shape.lineTo(centerX + halfWidth, centerY + halfHeight - r)
    shape.quadraticCurveTo(centerX + halfWidth, centerY + halfHeight, centerX + halfWidth - r, centerY + halfHeight)
    shape.lineTo(centerX - halfWidth + r, centerY + halfHeight)
    shape.quadraticCurveTo(centerX - halfWidth, centerY + halfHeight, centerX - halfWidth, centerY + halfHeight - r)
    shape.lineTo(centerX - halfWidth, centerY - halfHeight + r)
    shape.quadraticCurveTo(centerX - halfWidth, centerY - halfHeight, centerX - halfWidth + r, centerY - halfHeight)
  }
  return shape
}

function extrudedRoundedRectangle(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevel: number,
  centerX = 0,
  centerY = 0,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(roundedRectangle(width, height, radius, centerX, centerY), {
    depth,
    bevelEnabled: bevel > 0,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments: 8,
  })
  geometry.translate(0, 0, -depth / 2)
  geometry.computeVertexNormals()
  return geometry
}

function pixelPoint(device: DeviceDefinition, x: number, y: number): THREE.Vector3 {
  return new THREE.Vector3(x - device.width / 2, device.height / 2 - y, 0)
}

function createBox(
  parent: THREE.Object3D,
  dimensions: [number, number, number],
  position: THREE.Vector3,
  material: THREE.Material,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...dimensions), material)
  mesh.position.copy(position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function createScreenCanvas(image: HTMLImageElement, device: DeviceDefinition, crop: NormalizedCrop): HTMLCanvasElement {
  const screen = device.screen
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(screen.width))
  canvas.height = Math.max(1, Math.round(screen.height))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('The browser could not create a 2D context for the device screen.')

  const sourceCrop = getCoverCropRect(image.naturalWidth, image.naturalHeight, canvas.width, canvas.height, crop)
  if (!sourceCrop) throw new Error('The selected screen image is not ready to render.')

  context.save()
  context.beginPath()
  context.roundRect(0, 0, canvas.width, canvas.height, Math.min(screen.radius, canvas.width / 2, canvas.height / 2))
  context.clip()
  context.fillStyle = '#111719'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(
    image,
    sourceCrop.x,
    sourceCrop.y,
    sourceCrop.width,
    sourceCrop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
  context.restore()
  return canvas
}

function addDeviceDetails(
  root: THREE.Group,
  device: DeviceDefinition,
  palette: DevicePalette,
  screenMaterial: THREE.MeshPhysicalMaterial,
): void {
  const detailMaterial = new THREE.MeshStandardMaterial({ color: palette.detail, metalness: 0.55, roughness: 0.38 })
  const glassMaterial = new THREE.MeshPhysicalMaterial({ color: palette.glass, roughness: 0.22, metalness: 0.08, clearcoat: 0.8 })
  const chromeMaterial = new THREE.MeshStandardMaterial({ color: palette.chrome, metalness: 0.58, roughness: 0.32 })
  const frontZ = 20
  const { screen } = device
  const screenCenter = pixelPoint(device, screen.x + screen.width / 2, screen.y + screen.height / 2)
  const backing = new THREE.Mesh(
    extrudedRoundedRectangle(screen.width + 10, screen.height + 10, screen.radius + 5, 3, 1.2),
    glassMaterial,
  )
  backing.position.set(screenCenter.x, screenCenter.y, frontZ - 1)
  backing.castShadow = false
  root.add(backing)

  const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(screen.width, screen.height), screenMaterial)
  screenPlane.position.set(screenCenter.x, screenCenter.y, frontZ + 4)
  screenPlane.castShadow = false
  screenPlane.receiveShadow = false
  root.add(screenPlane)

  if (device.category === 'phone') {
    if (device.design === 'classic') {
      const speaker = new THREE.Mesh(new THREE.PlaneGeometry(device.width * 0.16, 5), detailMaterial)
      speaker.position.copy(pixelPoint(device, device.width / 2, screen.y * 0.46))
      speaker.position.z = frontZ + 5
      root.add(speaker)
      const home = new THREE.Mesh(new THREE.TorusGeometry(device.width * 0.035, 1.8, 8, 32), chromeMaterial)
      home.position.copy(pixelPoint(device, device.width / 2, screen.y + screen.height + (device.height - screen.y - screen.height) * 0.5))
      home.position.z = frontZ + 4
      root.add(home)
    } else {
      const islandWidth = device.width * (device.design === 'notched' ? 0.32 : 0.17)
      const islandHeight = device.design === 'notched' ? 15 : 11
      const islandShape = roundedRectangle(islandWidth, islandHeight, islandHeight / 2)
      const island = new THREE.Mesh(new THREE.ShapeGeometry(islandShape), glassMaterial)
      island.position.copy(pixelPoint(device, device.width / 2, screen.y + islandHeight * 0.7))
      island.position.z = frontZ + 5.5
      root.add(island)
      if (device.design === 'notched') {
        const camera = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), detailMaterial)
        camera.position.copy(pixelPoint(device, device.width * 0.61, screen.y + islandHeight * 0.7))
        camera.position.z = frontZ + 6
        root.add(camera)
      }
    }

    const sideButtonWidth = Math.max(5, device.width * 0.014)
    createBox(root, [sideButtonWidth, device.height * 0.085, 8], pixelPoint(device, device.width - 1, device.height * 0.26).setZ(1), detailMaterial)
    createBox(root, [sideButtonWidth, device.height * 0.055, 8], pixelPoint(device, device.width - 1, device.height * 0.37).setZ(1), detailMaterial)
    createBox(root, [sideButtonWidth * 0.7, device.height * 0.07, 8], pixelPoint(device, 1, device.height * 0.3).setZ(1), detailMaterial)
  } else if (device.category === 'tablet') {
    const camera = new THREE.Mesh(new THREE.SphereGeometry(device.design === 'thin' ? 2.5 : 3.5, 16, 12), glassMaterial)
    camera.position.copy(pixelPoint(device, device.width / 2, Math.max(10, screen.y * 0.5)))
    camera.position.z = frontZ + 5
    root.add(camera)
    if (device.design === 'classic') {
      const home = new THREE.Mesh(new THREE.TorusGeometry(device.width * 0.022, 2, 8, 28), chromeMaterial)
      home.position.copy(pixelPoint(device, device.width / 2, screen.y + screen.height + (device.height - screen.y - screen.height) * 0.5))
      home.position.z = frontZ + 4
      root.add(home)
    }
  } else if (device.category === 'browser') {
    const headerHeight = screen.y
    const header = new THREE.Mesh(new THREE.PlaneGeometry(device.width - 4, headerHeight), new THREE.MeshStandardMaterial({ color: palette.chrome, roughness: 0.46 }))
    header.position.copy(pixelPoint(device, device.width / 2, headerHeight / 2))
    header.position.z = frontZ + 0.6
    root.add(header)
    for (let index = 0; index < 3; index += 1) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshStandardMaterial({ color: ['#df887c', '#e4bd70', '#80b48e'][index] }))
      dot.position.copy(pixelPoint(device, device.width * (0.022 + index * 0.014), device.design === 'compact' ? headerHeight / 2 : 28))
      dot.position.z = frontZ + 1.2
      root.add(dot)
    }
    const addressWidth = device.width * (device.design === 'compact' ? 0.76 : device.design === 'developer' ? 0.72 : 0.8)
    const addressHeight = device.design === 'compact' ? headerHeight * 0.6 : device.design === 'developer' ? 25 : headerHeight * 0.29
    const addressY = device.design === 'compact' ? headerHeight / 2 : device.design === 'developer' ? 20 : headerHeight * 0.755
    const address = new THREE.Mesh(new THREE.PlaneGeometry(addressWidth, addressHeight), new THREE.MeshStandardMaterial({ color: '#f8faf9', roughness: 0.75 }))
    address.position.copy(pixelPoint(device, device.width * (device.design === 'compact' ? 0.5 : 0.5), addressY))
    address.position.z = frontZ + 1.2
    root.add(address)
  } else if (device.category === 'laptop') {
    const baseTop = device.body.y + device.body.height
    const deckHeight = Math.max(1, device.height - baseTop)
    const base = new THREE.Mesh(extrudedRoundedRectangle(device.width * 0.99, deckHeight * 0.82, Math.min(14, deckHeight * 0.12), 16, Math.min(2.4, deckHeight * 0.04)), chromeMaterial)
    base.position.copy(pixelPoint(device, device.width / 2, baseTop + deckHeight * 0.51))
    base.castShadow = true
    base.receiveShadow = true
    root.add(base)
    const trackpad = new THREE.Mesh(new THREE.PlaneGeometry(device.width * (device.design === 'workstation' ? 0.16 : 0.11), Math.max(5, deckHeight * 0.07)), detailMaterial)
    trackpad.position.copy(pixelPoint(device, device.width / 2, baseTop + deckHeight * 0.52))
    trackpad.position.z = 11
    root.add(trackpad)
  } else if (device.category === 'desktop') {
    const standSpace = Math.max(1, device.height - device.body.y - device.body.height)
    const displayBottom = device.body.y + device.body.height
    const neckCenter = pixelPoint(device, device.width / 2, displayBottom + standSpace * 0.35)
    createBox(root, [device.width * 0.2, standSpace * 0.58, Math.max(24, standSpace * 0.22)], neckCenter.setZ(-2), chromeMaterial)
    const foot = new THREE.Mesh(extrudedRoundedRectangle(device.width * 0.39, standSpace * 0.22, standSpace * 0.1, Math.max(16, standSpace * 0.12), Math.max(2, standSpace * 0.02)), chromeMaterial)
    foot.position.copy(pixelPoint(device, device.width / 2, device.height - standSpace * 0.13))
    foot.position.z = -4
    foot.castShadow = true
    root.add(foot)
  } else if (device.category === 'watch') {
    const strapWidth = device.width * (device.design === 'rugged' ? 0.52 : 0.43)
    const strapHeight = Math.max(1, device.body.y + device.body.height * 0.12)
    const strap = new THREE.Mesh(extrudedRoundedRectangle(strapWidth, strapHeight, strapWidth * 0.18, 12, 2), chromeMaterial)
    strap.position.copy(pixelPoint(device, device.width / 2, strapHeight / 2))
    strap.position.z = -4
    strap.castShadow = true
    root.add(strap)
    const lowerHeight = Math.max(1, device.height - (device.body.y + device.body.height * 0.88))
    const lowerStrap = new THREE.Mesh(extrudedRoundedRectangle(strapWidth, lowerHeight, strapWidth * 0.18, 12, 2), chromeMaterial)
    lowerStrap.position.copy(pixelPoint(device, device.width / 2, device.height - lowerHeight / 2))
    lowerStrap.position.z = -4
    lowerStrap.castShadow = true
    root.add(lowerStrap)
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(device.width * 0.027, device.width * 0.027, 13, 18), chromeMaterial)
    crown.rotation.z = Math.PI / 2
    crown.position.copy(pixelPoint(device, device.width - device.width * 0.018, device.body.y + device.body.height * 0.46))
    crown.position.z = 1
    root.add(crown)
  }

  void detailMaterial
}

export class ThreeDeviceRenderer {
  private static sharedRenderer: THREE.WebGLRenderer | null = null
  private static activeInstances = 0

  readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly device: DeviceDefinition
  private readonly root: THREE.Group
  private readonly shellMaterial: THREE.MeshPhysicalMaterial
  private readonly screenMaterial: THREE.MeshPhysicalMaterial
  private readonly screenPlaceholder: HTMLCanvasElement
  private readonly screenTexture: THREE.CanvasTexture
  private readonly shadowPlane: THREE.Mesh
  private readonly keyLight: THREE.DirectionalLight
  private lastImage: HTMLImageElement | null = null
  private lastCrop: NormalizedCrop | null = null
  private disposed = false
  onContextLost: (() => void) | null = null
  private readonly contextLostHandler = (event: Event) => {
    event.preventDefault()
    this.onContextLost?.()
  }

  constructor(canvas: HTMLCanvasElement, device: DeviceDefinition, width: number, height: number) {
    this.canvas = canvas
    this.canvas.width = width
    this.canvas.height = height
    this.device = device
    this.renderer = ThreeDeviceRenderer.getSharedRenderer()
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler)
    this.renderer.setSize(width, height, false)

    this.scene = new THREE.Scene()
    this.scene.background = null
    this.camera = new THREE.PerspectiveCamera(31, width / height, 0.1, Math.max(width, height) * 12)
    this.camera.position.set(0, 0, Math.max(width, height) * 1.9)
    this.camera.lookAt(0, 0, 0)

    this.root = new THREE.Group()
    this.scene.add(this.root)
    this.shellMaterial = new THREE.MeshPhysicalMaterial({ color: '#dce2e0', metalness: 0.78, roughness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.22 })
    this.screenPlaceholder = document.createElement('canvas')
    this.screenPlaceholder.width = 2
    this.screenPlaceholder.height = 2
    this.screenTexture = new THREE.CanvasTexture(this.screenPlaceholder)
    this.screenTexture.colorSpace = THREE.SRGBColorSpace
    this.screenTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
    this.screenMaterial = new THREE.MeshPhysicalMaterial({ map: this.screenTexture, roughness: 0.31, metalness: 0, clearcoat: 0.14, transparent: true, alphaTest: 0.02, depthWrite: false })

    const bodyBounds = device.body
    const bodyCenter = pixelPoint(device, bodyBounds.x + bodyBounds.width / 2, bodyBounds.y + bodyBounds.height / 2)
    const screenCenter = pixelPoint(device, device.screen.x + device.screen.width / 2, device.screen.y + device.screen.height / 2)
    const shell = roundedRectangle(bodyBounds.width, bodyBounds.height, bodyBounds.radius, bodyCenter.x, bodyCenter.y)
    shell.holes.push(roundedRectangle(device.screen.width + 4, device.screen.height + 4, device.screen.radius + 2, screenCenter.x, screenCenter.y, true))
    const shellGeometry = new THREE.ExtrudeGeometry(shell, {
      depth: 20,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 2.8,
      bevelThickness: 2.8,
      curveSegments: 8,
    })
    shellGeometry.translate(0, 0, -10)
    shellGeometry.computeVertexNormals()
    const body = new THREE.Mesh(shellGeometry, this.shellMaterial)
    body.castShadow = true
    body.receiveShadow = true
    this.root.add(body)

    const palette = paletteFor('light')
    addDeviceDetails(this.root, device, palette, this.screenMaterial)
    this.recolorDetails(palette)

    this.scene.add(new THREE.HemisphereLight('#f4f8ff', '#667078', 1.55))
    const fillLight = new THREE.DirectionalLight('#dce8ff', 1.15)
    fillLight.position.set(-device.width * 0.55, device.height * 0.72, Math.max(device.width, device.height) * 0.92)
    this.scene.add(fillLight)
    this.keyLight = new THREE.DirectionalLight('#ffffff', 2.15)
    this.keyLight.position.set(device.width * 0.72, device.height * 0.88, Math.max(device.width, device.height) * 1.15)
    this.keyLight.castShadow = true
    this.keyLight.shadow.mapSize.set(1536, 1536)
    this.keyLight.shadow.camera.left = -device.width
    this.keyLight.shadow.camera.right = device.width
    this.keyLight.shadow.camera.top = device.height
    this.keyLight.shadow.camera.bottom = -device.height
    this.keyLight.shadow.bias = -0.00018
    this.keyLight.shadow.radius = 5
    this.scene.add(this.keyLight)

    this.shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(device.width * 2.4, device.height * 2.4),
      new THREE.ShadowMaterial({ color: '#11191d', opacity: 0.2 }),
    )
    this.shadowPlane.position.z = -15
    this.shadowPlane.receiveShadow = true
    this.scene.add(this.shadowPlane)
    ThreeDeviceRenderer.activeInstances += 1
  }

  private recolorDetails(palette: DevicePalette): void {
    this.shellMaterial.color.set(palette.shell)
    this.shellMaterial.needsUpdate = true
    this.root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || object.material === this.screenMaterial || object.material === this.shellMaterial) return
      const material = object.material
      if (Array.isArray(material) || !('color' in material)) return
      const colorMaterial = material as THREE.MeshStandardMaterial
      if (colorMaterial.color.getHexString() === new THREE.Color('#e6ece9').getHexString()) colorMaterial.color.set(palette.chrome)
    })
  }

  private static getSharedRenderer(): THREE.WebGLRenderer {
    if (this.sharedRenderer) return this.sharedRenderer
    const canvas = document.createElement('canvas')
    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    })
    renderer.setPixelRatio(1)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping
    renderer.setClearColor(0x000000, 0)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.sharedRenderer = renderer
    return renderer
  }

  update(options: ThreeDeviceRenderOptions): void {
    if (this.disposed) throw new Error('This 3D device renderer has been disposed.')
    if (this.renderer.getContext().isContextLost()) throw new Error('The browser lost the shared WebGL context.')
    const image = options.image
    if (!image.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
      throw new Error('The selected screen image is not ready to render.')
    }

    const palette = paletteFor(options.style)
    this.recolorDetails(palette)
    const cropChanged = !this.lastCrop
      || this.lastCrop.x !== options.crop.x
      || this.lastCrop.y !== options.crop.y
      || this.lastCrop.zoom !== options.crop.zoom
    if (this.lastImage !== image || cropChanged) {
      const nextCanvas = createScreenCanvas(image, this.device, options.crop)
      const nextTexture = new THREE.CanvasTexture(nextCanvas)
      nextTexture.colorSpace = THREE.SRGBColorSpace
      nextTexture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
      nextTexture.needsUpdate = true
      const previousTexture = this.screenMaterial.map
      this.screenMaterial.map = nextTexture
      this.screenMaterial.needsUpdate = true
      previousTexture?.dispose()
      this.lastImage = image
      this.lastCrop = { ...options.crop }
    }

    const landscape = (this.device.category === 'phone' || this.device.category === 'tablet') && options.orientation === 'landscape'
    this.root.rotation.set(
      THREE.MathUtils.degToRad(options.settings.rotationX),
      THREE.MathUtils.degToRad(options.settings.rotationY),
      landscape ? Math.PI / 2 : 0,
    )
    const perspective = THREE.MathUtils.clamp(options.settings.perspective, 0.72, 1.7)
    const fieldOfView = THREE.MathUtils.degToRad(this.camera.fov)
    const distance = Math.max(this.device.width, this.device.height) / (2 * Math.tan(fieldOfView / 2)) * 1.16 * perspective
    this.camera.position.set(0, 0, distance)
    this.camera.aspect = this.canvas.width / this.canvas.height
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(this.canvas.width, this.canvas.height, false)

    const intensity = THREE.MathUtils.clamp(options.settings.lighting, 0.25, 2.5)
    this.keyLight.intensity = 2.15 * intensity
    this.keyLight.shadow.radius = THREE.MathUtils.clamp(options.shadow.blur / 14, 0, 8)
    this.shadowPlane.position.x = options.shadow.offsetX
    this.shadowPlane.position.y = -options.shadow.offsetY
    const shadowMaterial = this.shadowPlane.material as THREE.ShadowMaterial
    shadowMaterial.color.set(options.shadow.color)
    shadowMaterial.opacity = options.shadow.opacity
    this.renderer.render(this.scene, this.camera)
    const context = this.canvas.getContext('2d')
    if (!context) throw new Error('The browser could not create a canvas for the 3D preview.')
    context.clearRect(0, 0, this.canvas.width, this.canvas.height)
    context.drawImage(this.renderer.domElement, 0, 0, this.canvas.width, this.canvas.height)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler)
    this.scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      for (const material of materials) {
        if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose()
        material.dispose()
      }
    })
    this.screenTexture.dispose()
    ThreeDeviceRenderer.activeInstances = Math.max(0, ThreeDeviceRenderer.activeInstances - 1)
    if (ThreeDeviceRenderer.activeInstances === 0) {
      this.renderer.dispose()
      this.renderer.forceContextLoss()
      ThreeDeviceRenderer.sharedRenderer = null
    }
  }
}
