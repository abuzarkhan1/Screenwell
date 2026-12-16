import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../app/Icon'
import { useEditorStore } from '../../state/editor-store'
import { useProjectStore } from '../../state/project-store'
import type { TextLayer } from '../../schemas/project'

const FONT_SIZES = [12, 14, 16, 20, 24, 32, 40, 56, 72, 96]
const INLINE_SYMBOLS = ['✦', '→', '●', '♥']

/**
 * G117 — the text controls live beside the selected text layer, not only in the panel.
 */
export function TextToolbar() {
  const project = useProjectStore((state) => state.project)
  const setProject = useProjectStore((state) => state.setProject)
  const selectedLayerId = useEditorStore((state) => state.selectedLayerId)
  const zoom = useEditorStore((state) => state.zoom)
  const pan = useEditorStore((state) => state.pan)
  const [box, setBox] = useState<{ top: number; left: number } | null>(null)
  const ref = useRef<HTMLDivElement | null>(null)

  const layer = project.layers.find((item): item is TextLayer => item.id === selectedLayerId && item.type === 'text')

  useEffect(() => {
    if (!layer) {
      setBox(null)
      return
    }
    const update = () => {
      const surface = document.querySelector<HTMLElement>('.stage-surface canvas')
      if (!surface) return
      const rect = surface.getBoundingClientRect()
      const width = ref.current?.offsetWidth ?? 260
      const left = rect.left + (rect.width - project.canvas.width * zoom) / 2 + pan.x + layer.transform.x * zoom
      const top = rect.top + (rect.height - project.canvas.height * zoom) / 2 + pan.y + layer.transform.y * zoom
      setBox({
        left: Math.max(8, Math.min(window.innerWidth - width - 8, left)),
        top: Math.max(8, top - 46),
      })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [layer, pan.x, pan.y, project.canvas.height, project.canvas.width, zoom])

  if (!layer || !box) return null

  const update = (changes: Partial<TextLayer>) => {
    setProject({
      ...project,
      updatedAt: new Date().toISOString(),
      layers: project.layers.map((item) => (item.id === layer.id && item.type === 'text' ? { ...item, ...changes } : item)),
    })
  }

  const stepFont = (direction: -1 | 1) => {
    const index = FONT_SIZES.findIndex((size) => size >= layer.fontSize)
    const nextIndex = Math.max(0, Math.min(FONT_SIZES.length - 1, (index < 0 ? 0 : index) + direction))
    update({ fontSize: FONT_SIZES[nextIndex]! })
  }

  return (
    <div
      ref={ref}
      className="text-toolbar"
      role="toolbar"
      aria-label="Text style"
      style={{ position: 'fixed', top: box.top, left: box.left }}
    >
      <button type="button" aria-label="Decrease font size" onClick={() => stepFont(-1)}>A−</button>
      <span className="text-toolbar-size">{layer.fontSize}</span>
      <button type="button" aria-label="Increase font size" onClick={() => stepFont(1)}>A+</button>
      <span className="text-toolbar-divider" aria-hidden="true" />
      <button
        type="button"
        aria-label="Bold text"
        aria-pressed={layer.fontWeight === 'bold'}
        onClick={() => update({ fontWeight: layer.fontWeight === 'bold' ? 'normal' : 'bold' })}
      >
        <b>B</b>
      </button>
      {(['left', 'center', 'right'] as const).map((align) => (
        <button
          key={align}
          type="button"
          aria-label={`Align ${align}`}
          aria-pressed={layer.align === align}
          onClick={() => update({ align })}
        >
          <Icon name="type" size={13} />
        </button>
      ))}
      <label className="text-toolbar-color" aria-label="Text color">
        <input type="color" aria-label="Text color value" value={layer.color} onChange={(event) => update({ color: event.currentTarget.value })} />
      </label>
      <span className="text-toolbar-divider" aria-hidden="true" />
      <details className="text-toolbar-symbols">
        <summary aria-label="Insert inline symbol">✦</summary>
        <div role="group" aria-label="Inline symbols">
          {INLINE_SYMBOLS.map((symbol) => (
            <button key={symbol} type="button" aria-label={`Insert ${symbol}`} onClick={() => update({ text: `${layer.text}${symbol}` })}>{symbol}</button>
          ))}
        </div>
      </details>
    </div>
  )
}
