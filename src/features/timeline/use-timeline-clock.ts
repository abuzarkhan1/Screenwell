import { useEffect, useRef } from 'react'
import { useEditorStore } from '../../state/editor-store'

/**
 * Drives the shared playhead clock (G133).
 *
 * The transport only toggles `timelinePlaying`; nothing advances `timelineTime` unless a
 * mounted component runs a frame loop. This hook is that loop, and it is the only one:
 * every timeline surface calls it so playback cannot depend on which panel happens to be open.
 *
 * The loop rebases from the current time when it starts, so Play resumes from wherever the
 * user scrubbed to instead of jumping back to zero.
 */
export function useTimelineClock(duration: number): void {
  const isPlaying = useEditorStore((state) => state.timelinePlaying)
  const currentTime = useEditorStore((state) => state.timelineTime)
  const setTimelineTime = useEditorStore((state) => state.setTimelineTime)
  const setTimelinePlaying = useEditorStore((state) => state.setTimelinePlaying)

  // Read the latest time without making the effect depend on it, which would restart the
  // loop on every frame.
  const timeRef = useRef(currentTime)
  timeRef.current = currentTime

  useEffect(() => {
    if (!isPlaying) return
    const startedAt = performance.now() - timeRef.current * 1000
    let frameId = 0
    const tick = (now: number) => {
      const nextTime = (now - startedAt) / 1000
      if (nextTime >= duration) {
        setTimelineTime(duration)
        setTimelinePlaying(false)
        return
      }
      setTimelineTime(nextTime)
      frameId = window.requestAnimationFrame(tick)
    }
    frameId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frameId)
  }, [duration, isPlaying, setTimelinePlaying, setTimelineTime])
}
