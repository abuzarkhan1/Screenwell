import { create } from 'zustand'
import { ProjectSchema, type Project } from '../schemas/project'
import { useProjectStore } from './project-store'

const HISTORY_LIMIT = 50

interface HistoryState {
  past: Project[]
  future: Project[]
  transactionStart: Project | null
}

export const useHistoryStore = create<HistoryState>(() => ({
  past: [],
  future: [],
  transactionStart: null,
}))

function sameProject(left: Project, right: Project): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function appendHistory(project: Project): void {
  useHistoryStore.setState((state) => ({
    past: [...state.past, project].slice(-HISTORY_LIMIT),
    future: [],
  }))
}

export function commitProject(nextProject: Project): void {
  const current = useProjectStore.getState().project
  const validated = ProjectSchema.parse(nextProject)
  if (sameProject(current, validated)) return

  appendHistory(current)
  useProjectStore.getState().setProject(validated)
}

export function beginHistoryTransaction(): void {
  if (useHistoryStore.getState().transactionStart) return
  useHistoryStore.setState({ transactionStart: useProjectStore.getState().project })
}

export function updateProjectDuringTransaction(nextProject: Project): void {
  useProjectStore.getState().setProject(ProjectSchema.parse(nextProject))
}

export function finishHistoryTransaction(): void {
  const start = useHistoryStore.getState().transactionStart
  const current = useProjectStore.getState().project
  if (start && !sameProject(start, current)) appendHistory(start)
  useHistoryStore.setState({ transactionStart: null })
}

export function undoProject(): void {
  finishHistoryTransaction()
  const { past, future } = useHistoryStore.getState()
  const previous = past.at(-1)

  if (!previous) return

  const current = useProjectStore.getState().project
  useHistoryStore.setState({
    past: past.slice(0, -1),
    future: [...future, current].slice(-HISTORY_LIMIT),
  })
  useProjectStore.getState().setProject(previous)
}

export function redoProject(): void {
  finishHistoryTransaction()
  const { past, future } = useHistoryStore.getState()
  const next = future.at(-1)
  if (!next) return

  const current = useProjectStore.getState().project
  useHistoryStore.setState({
    past: [...past, current].slice(-HISTORY_LIMIT),
    future: future.slice(0, -1),
  })
  useProjectStore.getState().setProject(next)
}

export function clearHistory(): void {
  useHistoryStore.setState({ past: [], future: [], transactionStart: null })
}
