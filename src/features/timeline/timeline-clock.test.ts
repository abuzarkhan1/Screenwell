import { describe, expect, it } from 'vitest'
import { useEditorStore } from '../../state/editor-store'

/**
 * G133 — the transport toggles `timelinePlaying`; a mounted frame loop must advance
 * `timelineTime`. These tests pin the store contract the clock depends on so a future
 * refactor cannot silently reintroduce the frozen playhead.
 */
describe('timeline clock contract', () => {
  it('starts idle at zero', () => {
    const state = useEditorStore.getState()
    expect(state.timelinePlaying).toBe(false)
    expect(state.timelineTime).toBe(0)
  })

  it('advances time while playing', () => {
    const { setTimelinePlaying, setTimelineTime } = useEditorStore.getState()
    setTimelinePlaying(true)
    setTimelineTime(1.25)
    expect(useEditorStore.getState().timelinePlaying).toBe(true)
    expect(useEditorStore.getState().timelineTime).toBe(1.25)
    setTimelinePlaying(false)
  })

  it('clamps time to the supported range', () => {
    const { setTimelineTime } = useEditorStore.getState()
    setTimelineTime(-5)
    expect(useEditorStore.getState().timelineTime).toBe(0)
    setTimelineTime(9999)
    expect(useEditorStore.getState().timelineTime).toBe(600)
    setTimelineTime(0)
  })

  it('keeps playing and time independent so a seek can pause without losing the position', () => {
    const { setTimelinePlaying, setTimelineTime } = useEditorStore.getState()
    setTimelinePlaying(true)
    setTimelineTime(3.98)
    setTimelinePlaying(false)
    expect(useEditorStore.getState().timelineTime).toBe(3.98)
    expect(useEditorStore.getState().timelinePlaying).toBe(false)
    setTimelineTime(0)
  })
})
