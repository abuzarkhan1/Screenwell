import { projectHasMotion } from '../../rendering/animation/clip-engine'
import { useEditorStore } from '../../state/editor-store'
import { useProjectStore } from '../../state/project-store'

const DEFAULT_DURATION = 10

export function TimelineTransport() {
  const currentTime = useEditorStore((state) => state.timelineTime)
  const isPlaying = useEditorStore((state) => state.timelinePlaying)
  const setTimelineTime = useEditorStore((state) => state.setTimelineTime)
  const setTimelinePlaying = useEditorStore((state) => state.setTimelinePlaying)
  const project = useProjectStore((state) => state.project)
  const duration = project.timeline?.duration ?? DEFAULT_DURATION
  const frameRate = project.timeline?.frameRate ?? 30
  // Clips, keyframes, video and audio all count; an empty document keeps the transport idle (G146).
  const canPlay = projectHasMotion(project)

  return (
    <>
      <div className="timeline-transport" aria-label="Playback">
        <input
          className="timeline-transport-scrub"
          aria-label="Timeline playhead"
          type="range"
          min={0}
          max={duration}
          step={1 / frameRate}
          value={Math.min(duration, currentTime)}
          onPointerDown={() => setTimelinePlaying(false)}
          onChange={(event) => {
            setTimelinePlaying(false)
            setTimelineTime(Number(event.currentTarget.value))
          }}
        />
      </div>
      <span className="toolbar-divider" />
      <div className="timeline-transport-buttons">
        <button
          className="toolbar-transport"
          type="button"
          aria-label="Go to start"
          onClick={() => {
            setTimelinePlaying(false)
            setTimelineTime(0)
          }}
        >
          ⏮
        </button>
        <button
          className="toolbar-transport"
          type="button"
          aria-label="Step back one frame"
          onClick={() => {
            setTimelinePlaying(false)
            setTimelineTime(Math.max(0, currentTime - 1 / frameRate))
          }}
        >
          ⏪
        </button>
        <button
          className="toolbar-transport"
          type="button"
          aria-label="Step forward one frame"
          onClick={() => {
            setTimelinePlaying(false)
            setTimelineTime(Math.min(duration, currentTime + 1 / frameRate))
          }}
        >
          ⏩
        </button>
        <button
          className="toolbar-play"
          type="button"
          aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
          disabled={!canPlay}
          onClick={() => {
            if (currentTime >= duration) setTimelineTime(0)
            setTimelinePlaying(!isPlaying)
          }}
        >
          {isPlaying ? 'Ⅱ' : '▶'}
        </button>
        <span className="timeline-timecode">
          {currentTime.toFixed(2)} <i>/</i> {duration.toFixed(2)}s
        </span>
        <button
          className="toolbar-transport"
          type="button"
          aria-label="Go to end"
          onClick={() => {
            setTimelinePlaying(false)
            setTimelineTime(duration)
          }}
        >
          ⏭
        </button>
      </div>
    </>
  )
}
