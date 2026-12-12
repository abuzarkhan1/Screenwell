import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyProject, type Project } from '../schemas/project'
import { exportProjectBundle } from './bundle'
import { IndexedDbProjectRepository } from './indexeddb-repository'
import { PersistenceError, type ProjectAssetInput } from './types'

const supportsIndexedDB = typeof globalThis.indexedDB !== 'undefined'

describe.skipIf(!supportsIndexedDB)('IndexedDbProjectRepository with native IndexedDB', () => {
  let repository: IndexedDbProjectRepository
  let databaseName: string

  beforeEach(() => {
    databaseName = `screenwell-test-${Date.now()}-${Math.random().toString(36).slice(2)}`
    repository = new IndexedDbProjectRepository({ databaseName })
  })

  afterEach(async () => {
    repository.close()
    await deleteDatabase(databaseName)
  })

  it('saves, loads, lists, renames, duplicates, scopes Blobs, and deletes project assets', async () => {
    const project = projectWithAsset('asset-1')
    const asset = makeAsset('asset-1')

    await expect(repository.saveProject(project)).rejects.toMatchObject({ code: 'invalid-asset' })
    expect(await repository.loadProject(project.id)).toBeNull()

    const saved = await repository.saveProject(project, [asset])
    expect(await repository.loadProject(saved.id)).toEqual(saved)
    expect((await repository.listProjects()).map(({ id }) => id)).toEqual([saved.id])
    expect(await repository.loadAsset(saved.id, asset.id)).toMatchObject({
      projectId: saved.id,
      id: asset.id,
      mime: 'image/png',
    })
    expect(await repository.loadAsset('another-project', asset.id)).toBeNull()

    const renamed = await repository.renameProject(saved.id, '  Release visual  ')
    expect(renamed.name).toBe('Release visual')

    const duplicate = await repository.duplicateProject(renamed.id)
    expect(duplicate.id).not.toBe(renamed.id)
    expect(duplicate.name).toBe('Release visual copy')
    expect(await repository.loadAsset(duplicate.id, asset.id)).toMatchObject({ projectId: duplicate.id })

    await repository.deleteProject(renamed.id)
    expect(await repository.loadProject(renamed.id)).toBeNull()
    expect(await repository.loadAsset(renamed.id, asset.id)).toBeNull()
    expect((await repository.listProjects()).map(({ id }) => id)).toEqual([duplicate.id])
  })

  it('saves, reopens, instantiates, and deletes a portable local template', async () => {
    const source = projectWithAsset('template-screen')
    const template = await repository.saveTemplate('  Launch campaign  ', source, [makeAsset('template-screen')])

    expect(template).toMatchObject({
      name: 'Launch campaign',
      canvasWidth: source.canvas.width,
      canvasHeight: source.canvas.height,
      layerCount: 1,
    })
    expect(await repository.listTemplates()).toEqual([template])
    const loaded = await repository.loadTemplate(template.id)
    expect(loaded?.project.name).toBe('Launch campaign')
    expect(loaded?.assets.map(({ id }) => id)).toEqual(['template-screen'])

    const instance = await repository.createProjectFromTemplate(template.id)
    expect(instance.id).not.toBe(source.id)
    expect(instance.name).toBe('Launch campaign')
    expect(await repository.loadAsset(instance.id, 'template-screen')).toMatchObject({ projectId: instance.id })
    await repository.deleteTemplate(template.id)
    expect(await repository.loadTemplate(template.id)).toBeNull()
    await expect(repository.createProjectFromTemplate(template.id)).rejects.toMatchObject({ code: 'not-found' })
  })

  it('imports a bundle as a new local project without reusing its source ID', async () => {
    const source = projectWithAsset('asset-2')
    const bundle = await exportProjectBundle(source, [makeAsset('asset-2')])

    const imported = await repository.importProjectBundle(bundle)

    expect(imported.id).not.toBe(source.id)
    expect(imported.name).toBe(source.name)
    expect(await repository.loadProject(imported.id)).toEqual(imported)
    expect(await repository.loadAsset(imported.id, 'asset-2')).not.toBeNull()
  })
})

describe.skipIf(supportsIndexedDB)('IndexedDbProjectRepository without native IndexedDB', () => {
  it('returns an actionable local-first storage error', async () => {
    const repository = new IndexedDbProjectRepository()
    await expect(repository.loadProject('project-1')).rejects.toMatchObject({
      code: 'unavailable',
      message: expect.stringContaining('Export the project bundle'),
    })
    repository.close()
  })
})

function projectWithAsset(assetId: string): Project {
  const project = createEmptyProject()
  project.layers = [{
    id: 'layer-1',
    name: 'Screenshot',
    type: 'image',
    assetId,
    visible: true,
    locked: false,
    transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
    radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }]
  return project
}

function makeAsset(id: string): ProjectAssetInput {
  return {
    id,
    kind: 'screenshot',
    mime: 'image/png',
    width: 2,
    height: 2,
    blob: new Blob([pngBytes(2, 2)], { type: 'image/png' }),
  }
}

function pngBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  bytes.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8)
  bytes[16] = (width >>> 24) & 0xff
  bytes[17] = (width >>> 16) & 0xff
  bytes[18] = (width >>> 8) & 0xff
  bytes[19] = width & 0xff
  bytes[20] = (height >>> 24) & 0xff
  bytes[21] = (height >>> 16) & 0xff
  bytes[22] = (height >>> 8) & 0xff
  bytes[23] = height & 0xff
  return bytes
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.deleteDatabase(name)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new PersistenceError('database', 'Test database deletion was blocked.'))
  })
}
