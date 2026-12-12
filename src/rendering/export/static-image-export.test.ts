import { afterEach, describe, expect, it, vi } from 'vitest'

const fakeKonva = vi.hoisted(() => {
  type Attributes = Record<string, unknown>

  function snapshot(node: FakeNode): Record<string, unknown> {
    return {
      className: node.className,
      attrs: { ...node.attrs },
      children: node.children.map(snapshot),
    }
  }

  class FakeNode {
    className: string
    attrs: Attributes
    children: FakeNode[] = []
    parent: FakeNode | null = null
    destroyed = false

    constructor(className: string, attrs: Attributes = {}) {
      this.className = className
      this.attrs = { ...attrs }
    }

    getClassName(): string {
      return this.className
    }

    name(): string {
      return typeof this.attrs.name === 'string' ? this.attrs.name : ''
    }

    setAttr(name: string, value: unknown): this {
      this.attrs[name] = value
      return this
    }

    getChildren(): FakeNode[] {
      return this.children
    }

    add(child: FakeNode): this {
      child.parent = this
      this.children.push(child)
      return this
    }

    remove(child: FakeNode): void {
      this.children = this.children.filter((current) => current !== child)
      child.parent = null
    }

    cloneChildrenInto(clone: FakeNode): void {
      for (const child of this.children) clone.add(child.clone())
    }

    clone(attrs: Attributes = {}): FakeNode {
      const clone = new FakeNode(this.className, { ...this.attrs, ...attrs })
      this.cloneChildrenInto(clone)
      return clone
    }

    destroy(): this {
      for (const child of [...this.children]) child.destroy()
      this.parent?.remove(this)
      this.destroyed = true
      return this
    }
  }

  class FakeGroup extends FakeNode {
    constructor(attrs: Attributes = {}) {
      super('Group', attrs)
    }

    clone(attrs: Attributes = {}): FakeGroup {
      const clone = new FakeGroup({ ...this.attrs, ...attrs })
      this.cloneChildrenInto(clone)
      return clone
    }
  }

  class FakeTransformer extends FakeGroup {
    constructor(attrs: Attributes = {}) {
      super(attrs)
      this.className = 'Transformer'
    }

    clone(attrs: Attributes = {}): FakeTransformer {
      const clone = new FakeTransformer({ ...this.attrs, ...attrs })
      this.cloneChildrenInto(clone)
      return clone
    }
  }

  class FakeRect extends FakeNode {
    constructor(attrs: Attributes = {}) {
      super('Rect', attrs)
    }

    clone(attrs: Attributes = {}): FakeRect {
      const clone = new FakeRect({ ...this.attrs, ...attrs })
      this.cloneChildrenInto(clone)
      return clone
    }
  }

  class FakeLayer extends FakeGroup {
    constructor(attrs: Attributes = {}) {
      super(attrs)
      this.className = 'Layer'
    }
  }

  const state: {
    stages: FakeStage[]
    containers: Array<{ replaceChildren: ReturnType<typeof vi.fn> }>
    canvas: { width: number; height: number; toBlob: HTMLCanvasElement['toBlob'] } | null
    pixelRatio: number | undefined
    renderedNodes: Array<Record<string, unknown>>
    encodedMimeType: string | undefined
    encodedQuality: number | undefined
  } = {
    stages: [],
    containers: [],
    canvas: null,
    pixelRatio: undefined,
    renderedNodes: [],
    encodedMimeType: undefined,
    encodedQuality: undefined,
  }

  class FakeStage extends FakeNode {
    width: number
    height: number
    container: HTMLDivElement

    constructor(config: { width: number; height: number; container: HTMLDivElement }) {
      super('Stage')
      this.width = config.width
      this.height = config.height
      this.container = config.container
      state.stages.push(this)
    }

    toCanvas(config: { pixelRatio: number }): HTMLCanvasElement {
      state.pixelRatio = config.pixelRatio
      state.renderedNodes = this.children.flatMap((layer) => layer.children.map(snapshot))
      if (!state.canvas) throw new Error('No fake export canvas configured.')
      state.canvas.width = this.width
      state.canvas.height = this.height
      return state.canvas as HTMLCanvasElement
    }
  }

  return { FakeGroup, FakeLayer, FakeRect, FakeStage, FakeTransformer, state }
})

vi.mock('konva', () => ({
  default: {
    Group: fakeKonva.FakeGroup,
    Layer: fakeKonva.FakeLayer,
    Rect: fakeKonva.FakeRect,
    Stage: fakeKonva.FakeStage,
  },
}))

import { exportStaticImage } from './static-image-export'

function prepareCanvas(encodedMimeType: string) {
  const canvas = {
    width: 0,
    height: 0,
    toBlob: (callback: BlobCallback, mimeType?: string, quality?: number) => {
      fakeKonva.state.encodedMimeType = mimeType
      fakeKonva.state.encodedQuality = quality
      callback(new Blob(['encoded'], { type: encodedMimeType }))
    },
  }
  fakeKonva.state.canvas = canvas
  return canvas
}

function prepareDocument() {
  const documentMock = {
    createElement: vi.fn(() => {
      const container = { replaceChildren: vi.fn() }
      fakeKonva.state.containers.push(container)
      return container
    }),
  }
  vi.stubGlobal('document', documentMock)
  return documentMock
}

function createScene() {
  const background = new fakeKonva.FakeRect({
    name: 'artboard-background',
    strokeEnabled: true,
    shadowEnabled: true,
  })
  const selection = new fakeKonva.FakeTransformer({ name: 'selection-transformer' })
  const content = new fakeKonva.FakeRect({ name: 'artwork' })
  const scene = new fakeKonva.FakeGroup().add(background).add(selection).add(content)
  return { scene, background, selection, content }
}

afterEach(() => {
  vi.unstubAllGlobals()
  fakeKonva.state.stages = []
  fakeKonva.state.containers = []
  fakeKonva.state.canvas = null
  fakeKonva.state.pixelRatio = undefined
  fakeKonva.state.renderedNodes = []
  fakeKonva.state.encodedMimeType = undefined
  fakeKonva.state.encodedQuality = undefined
})

describe('exportStaticImage', () => {
  it('renders at the requested size, strips editor chrome, flattens JPEG, and cleans up', async () => {
    prepareDocument()
    prepareCanvas('image/jpeg')
    const { scene, background } = createScene()

    const result = await exportStaticImage(scene as never, {
      sourceWidth: 100,
      sourceHeight: 50,
      width: 200,
      height: 100,
      format: 'jpeg',
      quality: 0.8,
    })

    expect(result).toMatchObject({
      width: 200,
      height: 100,
      requestedFormat: 'jpeg',
      format: 'jpeg',
      mimeType: 'image/jpeg',
      usedFallback: false,
    })
    expect(fakeKonva.state.pixelRatio).toBe(1)
    expect(fakeKonva.state.encodedMimeType).toBe('image/jpeg')
    expect(fakeKonva.state.encodedQuality).toBe(0.8)

    const [whiteBackground, clonedScene] = fakeKonva.state.renderedNodes as Array<{
      className: string
      attrs: Record<string, unknown>
      children: Array<{ className: string; attrs: Record<string, unknown> }>
    }>
    expect(whiteBackground.attrs).toMatchObject({ fill: '#ffffff', width: 200, height: 100 })
    expect(clonedScene.attrs).toMatchObject({ x: 0, y: 0, scaleX: 2, scaleY: 2 })
    expect(clonedScene.children.some((child) => child.className === 'Transformer')).toBe(false)
    expect(clonedScene.children.find((child) => child.attrs.name === 'artboard-background')?.attrs)
      .toMatchObject({ strokeEnabled: false, shadowEnabled: false })

    expect(background.attrs).toMatchObject({ strokeEnabled: true, shadowEnabled: true })
    expect(fakeKonva.state.stages[0]?.destroyed).toBe(true)
    expect(fakeKonva.state.containers[0]?.replaceChildren).toHaveBeenCalledOnce()
  })

  it('draws the watermark onto the exported canvas when one is requested', async () => {
    prepareDocument()
    const calls: string[] = []
    const canvas = prepareCanvas('image/png') as unknown as Record<string, unknown>
    canvas.getContext = () => ({
      save: () => calls.push('save'),
      restore: () => calls.push('restore'),
      measureText: () => ({ width: 40 }),
      fillText: (text: string) => calls.push(`text:${text}`),
      beginPath: () => calls.push('beginPath'),
      moveTo: () => calls.push('moveTo'),
      arcTo: () => calls.push('arcTo'),
      closePath: () => calls.push('closePath'),
      fill: () => calls.push('fill'),
      set fillStyle(_value: string) {},
      set font(_value: string) {},
      set textBaseline(_value: string) {},
    })
    const { scene } = createScene()

    await exportStaticImage(scene as never, {
      sourceWidth: 800,
      sourceHeight: 600,
      width: 800,
      height: 600,
      watermark: { text: '@studio' },
    })

    expect(calls).toContain('text:@studio')
    expect(calls[0]).toBe('save')
    expect(calls.at(-1)).toBe('restore')
  })

  it('draws nothing when the watermark is empty', async () => {
    prepareDocument()
    const context = vi.fn()
    const canvas = prepareCanvas('image/png') as unknown as Record<string, unknown>
    canvas.getContext = context
    const { scene } = createScene()

    await exportStaticImage(scene as never, {
      sourceWidth: 800,
      sourceHeight: 600,
      width: 800,
      height: 600,
      watermark: { text: '   ' },
    })

    expect(context).not.toHaveBeenCalled()
  })

  it('keeps transparent output unflattened and reports browser MIME fallback', async () => {
    prepareDocument()
    prepareCanvas('image/png')
    const { scene } = createScene()

    const result = await exportStaticImage(scene as never, {
      sourceWidth: 100,
      sourceHeight: 50,
      width: 200,
      height: 100,
      format: 'webp',
    })

    expect(result).toMatchObject({
      requestedFormat: 'webp',
      format: 'png',
      mimeType: 'image/png',
      usedFallback: true,
    })
    expect(fakeKonva.state.renderedNodes).toHaveLength(1)
    expect((fakeKonva.state.renderedNodes[0]?.attrs as Record<string, unknown>).name).toBeUndefined()
  })

  it('discards and cleans up a render when the export signal is aborted during encoding', async () => {
    prepareDocument()
    const canvas = prepareCanvas('image/png')
    let finishEncoding: BlobCallback | undefined
    canvas.toBlob = (callback) => { finishEncoding = callback }
    const { scene } = createScene()
    const controller = new AbortController()
    const pending = exportStaticImage(scene as never, {
      sourceWidth: 100,
      sourceHeight: 50,
      width: 200,
      height: 100,
      signal: controller.signal,
    })

    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    finishEncoding?.(new Blob(['discarded'], { type: 'image/png' }))
    expect(fakeKonva.state.stages[0]?.destroyed).toBe(true)
    expect(fakeKonva.state.containers[0]?.replaceChildren).toHaveBeenCalledOnce()
  })

  it('destroys the temporary stage and container when encoding fails', async () => {
    prepareDocument()
    const canvas = prepareCanvas('image/png')
    canvas.toBlob = (callback) => callback(null)
    const { scene } = createScene()

    await expect(exportStaticImage(scene as never, {
      sourceWidth: 100,
      sourceHeight: 50,
      width: 200,
      height: 100,
    })).rejects.toThrow('could not encode')

    expect(fakeKonva.state.stages[0]?.destroyed).toBe(true)
    expect(fakeKonva.state.containers[0]?.replaceChildren).toHaveBeenCalledOnce()
  })
})
