import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export interface AssetStorage {
  save(userId: string, projectId: string, assetId: string, bytes: Buffer): Promise<void>
  read(userId: string, projectId: string, assetId: string): Promise<Buffer | null>
  removeProject(userId: string, projectId: string): Promise<void>
  removeUser(userId: string): Promise<void>
}

/** Filesystem adapter for cloud assets. Enabled with STORAGE_DIR; otherwise assets stay in PostgreSQL bytea. */
export function createFilesystemStorage(root: string | undefined = process.env.STORAGE_DIR): AssetStorage | null {
  const base = root?.trim()
  if (!base) return null
  const filePath = (userId: string, projectId: string, assetId: string) => join(
    base,
    encodeURIComponent(userId),
    encodeURIComponent(projectId),
    encodeURIComponent(assetId),
  )
  return {
    async save(userId, projectId, assetId, bytes) {
      const file = filePath(userId, projectId, assetId)
      await mkdir(dirname(file), { recursive: true })
      await writeFile(file, bytes)
    },
    async read(userId, projectId, assetId) {
      try {
        return await readFile(filePath(userId, projectId, assetId))
      } catch (error) {
        if ((error as { code?: string }).code === 'ENOENT') return null
        throw error
      }
    },
    async removeProject(userId, projectId) {
      await rm(join(base, encodeURIComponent(userId), encodeURIComponent(projectId)), { recursive: true, force: true })
    },
    async removeUser(userId) {
      await rm(join(base, encodeURIComponent(userId)), { recursive: true, force: true })
    },
  }
}
