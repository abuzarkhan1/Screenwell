import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyProject } from '../schemas/project'
import { useProjectStore } from './project-store'
import {
  beginHistoryTransaction,
  clearHistory,
  commitProject,
  finishHistoryTransaction,
  redoProject,
  undoProject,
  updateProjectDuringTransaction,
  useHistoryStore,
} from './history-store'

beforeEach(() => {
  useProjectStore.getState().resetProject()
  clearHistory()
})

describe('project history', () => {
  it('undoes and redoes committed project changes', () => {
    const original = useProjectStore.getState().project
    commitProject({ ...original, name: 'Release graphic' })

    expect(useProjectStore.getState().project.name).toBe('Release graphic')
    expect(useHistoryStore.getState().past).toHaveLength(1)

    undoProject()
    expect(useProjectStore.getState().project.name).toBe('Untitled project')

    redoProject()
    expect(useProjectStore.getState().project.name).toBe('Release graphic')
  })

  it('coalesces a live gesture into one history entry', () => {
    const original = createEmptyProject()
    useProjectStore.getState().setProject(original)
    beginHistoryTransaction()
    updateProjectDuringTransaction({ ...original, name: 'Dragging' })
    updateProjectDuringTransaction({ ...original, name: 'Placed' })
    finishHistoryTransaction()

    expect(useHistoryStore.getState().past).toHaveLength(1)
    expect(useProjectStore.getState().project.name).toBe('Placed')
    undoProject()
    expect(useProjectStore.getState().project.name).toBe(original.name)
  })
})
