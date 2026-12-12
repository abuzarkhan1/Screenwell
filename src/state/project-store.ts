import { create } from 'zustand'
import { createEmptyProject, ProjectSchema, type Project } from '../schemas/project'

interface ProjectState {
  project: Project
  setProject: (project: Project) => void
  resetProject: () => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  project: createEmptyProject(),
  setProject: (project) => set({ project: ProjectSchema.parse(project) }),
  resetProject: () => set({ project: createEmptyProject() }),
}))
