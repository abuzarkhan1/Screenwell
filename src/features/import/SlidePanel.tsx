import { useState } from 'react'
import { Icon } from '../../app/Icon'
import { BACKGROUND_COLLECTIONS, SOLID_BACKGROUND_SWATCHES } from '../../rendering/backgrounds/background-collections'
import { magicBackgroundPreview } from '../../rendering/backgrounds/magic-backgrounds'
import type { CanvasBackground } from '../../schemas/project'
import { commitProject } from '../../state/history-store'
import { useProjectStore } from '../../state/project-store'


interface SlidePanelProps {
  onAddMedia: () => void
  onLoadBackgroundUrl: (url: string) => void
}

export function SlidePanel({ onAddMedia, onLoadBackgroundUrl }: SlidePanelProps) {
  const project = useProjectStore((state) => state.project)
  const [imageUrl, setImageUrl] = useState('')
  const [shuffleIndex, setShuffleIndex] = useState(-1)

  const applyBackground = (background: CanvasBackground) => {
    commitProject({
      ...project,
      updatedAt: new Date().toISOString(),
      canvas: { ...project.canvas, background },
    })
  }

  const shuffle = () => {
    const currentIndex = shuffleIndex < 0
      ? BACKGROUND_COLLECTIONS.findIndex((item) => JSON.stringify(item.background) === JSON.stringify(project.canvas.background))
      : shuffleIndex
    const nextIndex = (currentIndex + 1 + BACKGROUND_COLLECTIONS.length) % BACKGROUND_COLLECTIONS.length
    setShuffleIndex(nextIndex)
    applyBackground(BACKGROUND_COLLECTIONS[nextIndex]!.background)
  }

  return (
    <section className="slide-panel" aria-label="Slide design">
      <div className="slide-panel-actions">
        <button type="button" onClick={onAddMedia}><Icon name="image" size={15} /> Add media</button>
        <button type="button" onClick={shuffle}><Icon name="shuffle" size={15} /> Shuffle</button>
      </div>

      <section className="slide-panel-section" aria-labelledby="slide-background-heading">
        <div className="slide-panel-heading"><h3 id="slide-background-heading">Background</h3><span>{project.canvas.width} × {project.canvas.height}</span></div>
        <div className="slide-background-grid" role="group" aria-label="Backgrounds">
          {BACKGROUND_COLLECTIONS.map((item, index) => (
            <button key={item.id} type="button" className="slide-background-option" aria-label={`${item.category}: ${item.name}`} title={item.name} onClick={() => { setShuffleIndex(index); applyBackground(item.background) }}>
              <span style={{ background: magicBackgroundPreview(item.background) }} />
              <b>{item.name}</b>
            </button>
          ))}
        </div>
      </section>

      <details className="slide-color-picker">
        <summary>Colors</summary>
        <div className="slide-color-swatches" role="group" aria-label="Solid colors">
          {SOLID_BACKGROUND_SWATCHES.map((color) => (
            <button key={color} type="button" aria-label={`Use ${color}`} title={color} style={{ backgroundColor: color }} onClick={() => applyBackground({ type: 'solid', color })} />
          ))}
          <label className="slide-custom-color" aria-label="Custom background color">
            <input type="color" aria-label="Custom background color" value={project.canvas.background.type === 'solid' ? project.canvas.background.color : '#e9eff3'} onChange={(event) => applyBackground({ type: 'solid', color: event.currentTarget.value })} />
            <Icon name="plus" size={12} />
          </label>
        </div>
      </details>

      <form className="slide-image-url" onSubmit={(event) => { event.preventDefault(); if (imageUrl.trim()) onLoadBackgroundUrl(imageUrl.trim()) }}>
        <label htmlFor="slide-image-url">Image URL</label>
        <div><input id="slide-image-url" type="url" inputMode="url" placeholder="https://…" value={imageUrl} onChange={(event) => setImageUrl(event.currentTarget.value)} /><button type="submit" aria-label="Load image background" disabled={!imageUrl.trim()}><Icon name="arrow" size={15} /></button></div>
      </form>
    </section>
  )
}
