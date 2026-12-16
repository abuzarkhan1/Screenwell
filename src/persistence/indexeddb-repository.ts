import { createId, type Project } from '../schemas/project'
import { BrandKitSchema, toBrandKitSummary, type BrandKit, type BrandKitSummary } from '../schemas/brand-kit'
import { exportProjectBundle, getProjectBundleFilename, parseProjectBundle } from './bundle'
import { collectReferencedAssetIds, validateProject, validateProjectAssetInput, validateStoredProjectAsset } from './validation'
import {
  MAX_BUNDLE_FILE_BYTES,
  PersistenceError,
  type ParsedProjectBundle,
  type ProjectAssetInput,
  type ProjectTemplateSummary,
  type StoredProjectAsset,
  type StoredProjectTemplate,
} from './types'

export const PROJECT_DATABASE_NAME = 'screenwell-local'
export const PROJECT_DATABASE_VERSION = 3

export interface IndexedDbProjectRepositoryOptions {
  databaseName?: string
  indexedDBFactory?: IDBFactory
}

export interface ProjectRepository {
  saveProject(project: Project, assets?: readonly ProjectAssetInput[]): Promise<Project>
  loadProject(projectId: string): Promise<Project | null>
  listProjects(): Promise<Project[]>
  saveTemplate(name: string, project: Project, assets?: readonly ProjectAssetInput[]): Promise<ProjectTemplateSummary>
  listTemplates(): Promise<ProjectTemplateSummary[]>
  loadTemplate(templateId: string): Promise<{ template: ProjectTemplateSummary; project: Project; assets: ProjectAssetInput[] } | null>
  createProjectFromTemplate(templateId: string): Promise<Project>
  exportTemplateBundle(templateId: string): Promise<{ blob: Blob; filename: string } | null>
  importTemplateBundle(input: Blob | string): Promise<ProjectTemplateSummary>
  deleteTemplate(templateId: string): Promise<void>
  saveBrandKit(brandKit: unknown): Promise<BrandKitSummary>
  listBrandKits(): Promise<BrandKitSummary[]>
  loadBrandKit(brandKitId: string): Promise<BrandKit | null>
  deleteBrandKit(brandKitId: string): Promise<void>
  renameProject(projectId: string, name: string): Promise<Project>
  duplicateProject(projectId: string, name?: string): Promise<Project>
  deleteProject(projectId: string): Promise<void>
  saveAsset(projectId: string, asset: ProjectAssetInput): Promise<StoredProjectAsset>
  loadAsset(projectId: string, assetId: string): Promise<StoredProjectAsset | null>
  listAssets(projectId: string): Promise<StoredProjectAsset[]>
  deleteAsset(projectId: string, assetId: string): Promise<void>
  importProjectBundle(input: Blob | string): Promise<Project>
  close(): void
}

export class IndexedDbProjectRepository implements ProjectRepository {
  private readonly databaseName: string
  private readonly indexedDBFactory?: IDBFactory
  private databasePromise?: Promise<IDBDatabase>

  constructor(options: IndexedDbProjectRepositoryOptions = {}) {
    this.databaseName = options.databaseName ?? PROJECT_DATABASE_NAME
    this.indexedDBFactory = options.indexedDBFactory
  }

  async saveProject(projectValue: Project, assets: readonly ProjectAssetInput[] = []): Promise<Project> {
    const project = validateProject(projectValue)
    const validatedAssets = assets.map((asset) => validateProjectAssetInput(asset))
    const assetIds = new Set<string>()
    for (const asset of validatedAssets) {
      if (assetIds.has(asset.id)) {
        throw new PersistenceError('invalid-asset', `Asset ID "${asset.id}" occurs more than once.`)
      }
      assetIds.add(asset.id)
    }

    const savedProject = validateProject({ ...project, updatedAt: new Date().toISOString() })
    const db = await this.openDatabase()
    const transaction = db.transaction(['projects', 'assets'], 'readwrite')
    const completed = transactionDone(transaction)
    let validationFailure: PersistenceError | undefined
    const projects = transaction.objectStore('projects')
    const assetsStore = transaction.objectStore('assets')
    const getAssets = assetsStore.index('byProjectId').getAll(savedProject.id)

    getAssets.onsuccess = () => {
      try {
        const availableIds = new Set<string>([
          ...getAssets.result.map((asset) => asset.id),
          ...validatedAssets.map((asset) => asset.id),
        ])
        const missing = [...collectReferencedAssetIds(savedProject)].filter((id) => !availableIds.has(id))
        if (missing.length > 0) {
          validationFailure = new PersistenceError(
            'invalid-asset',
            `The project references asset(s) that are not saved for this project: ${missing.join(', ')}.`,
          )
          transaction.abort()
          return
        }

        projects.put(savedProject)
        for (const asset of validatedAssets) {
          assetsStore.put(validateStoredProjectAsset(savedProject.id, asset))
        }
      } catch (error) {
        validationFailure = error instanceof PersistenceError
          ? error
          : new PersistenceError('database', 'Could not save the project and its assets.', error)
        transaction.abort()
      }
    }

    try {
      await completed
    } catch (error) {
      if (validationFailure) throw validationFailure
      throw toPersistenceError(error, 'save the project')
    }

    return savedProject
  }

  async loadProject(projectId: string): Promise<Project | null> {
    const db = await this.openDatabase()
    const transaction = db.transaction('projects', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('projects').get(projectId)
    try {
      const [stored] = await Promise.all([requestResult(request), completed])
      return stored === undefined ? null : validateProject(stored)
    } catch (error) {
      throw toPersistenceError(error, 'load the project')
    }
  }

  async listProjects(): Promise<Project[]> {
    const db = await this.openDatabase()
    const transaction = db.transaction('projects', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('projects').getAll()
    try {
      const [storedProjects] = await Promise.all([requestResult(request), completed])
      return storedProjects
        .map((project) => validateProject(project))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    } catch (error) {
      throw toPersistenceError(error, 'list projects')
    }
  }

  async saveTemplate(name: string, projectValue: Project, assets: readonly ProjectAssetInput[] = []): Promise<ProjectTemplateSummary> {
    const normalizedName = typeof name === 'string' ? name.trim() : ''
    if (!normalizedName || normalizedName.length > 80) {
      throw new PersistenceError('invalid-project', 'Template names must contain 1–80 non-whitespace characters.')
    }
    const project = validateProject({ ...validateProject(projectValue), name: normalizedName })
    const bundle = await exportProjectBundle(project, assets)
    const template: StoredProjectTemplate = {
      formatVersion: 1,
      id: createId('template'),
      name: normalizedName,
      createdAt: new Date().toISOString(),
      canvasWidth: project.canvas.width,
      canvasHeight: project.canvas.height,
      layerCount: project.layers.length,
      bundle,
    }

    const db = await this.openDatabase()
    const transaction = db.transaction('templates', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('templates').add(template)
    try {
      await completed
      return toProjectTemplateSummary(template)
    } catch (error) {
      throw toPersistenceError(error, 'save the template')
    }
  }

  async listTemplates(): Promise<ProjectTemplateSummary[]> {
    const db = await this.openDatabase()
    const transaction = db.transaction('templates', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('templates').getAll()
    try {
      const [storedTemplates] = await Promise.all([requestResult(request), completed])
      return storedTemplates
        .map(validateStoredProjectTemplate)
        .map(toProjectTemplateSummary)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    } catch (error) {
      throw toPersistenceError(error, 'list templates')
    }
  }

  async loadTemplate(templateId: string): Promise<{ template: ProjectTemplateSummary; project: Project; assets: ProjectAssetInput[] } | null> {
    const db = await this.openDatabase()
    const transaction = db.transaction('templates', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('templates').get(templateId)
    let stored: unknown
    try {
      ;[stored] = await Promise.all([requestResult(request), completed])
    } catch (error) {
      throw toPersistenceError(error, 'load the template')
    }
    if (stored === undefined) return null

    const template = validateStoredProjectTemplate(stored)
    const parsed = await parseProjectBundle(template.bundle)
    return { template: toProjectTemplateSummary(template), ...parsed }
  }

  async createProjectFromTemplate(templateId: string): Promise<Project> {
    const loaded = await this.loadTemplate(templateId)
    if (!loaded) throw new PersistenceError('not-found', `Template "${templateId}" was not found.`)
    const now = new Date().toISOString()
    const project = validateProject({
      ...loaded.project,
      id: createId('project'),
      name: loaded.template.name,
      createdAt: now,
      updatedAt: now,
    })
    return this.saveProject(project, loaded.assets)
  }

  async exportTemplateBundle(templateId: string): Promise<{ blob: Blob; filename: string } | null> {
    const db = await this.openDatabase()
    const transaction = db.transaction('templates', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('templates').get(templateId)
    try {
      const [stored] = await Promise.all([requestResult(request), completed])
      if (stored === undefined) return null
      const template = validateStoredProjectTemplate(stored)
      return { blob: template.bundle, filename: getProjectBundleFilename({ name: template.name }) }
    } catch (error) {
      throw toPersistenceError(error, 'export the template')
    }
  }

  async importTemplateBundle(input: Blob | string): Promise<ProjectTemplateSummary> {
    const parsed = await parseProjectBundle(input)
    return this.saveTemplate(parsed.project.name, parsed.project, parsed.assets)
  }

  async deleteTemplate(templateId: string): Promise<void> {
    const db = await this.openDatabase()
    const transaction = db.transaction('templates', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('templates').delete(templateId)
    try {
      await completed
    } catch (error) {
      throw toPersistenceError(error, 'delete the template')
    }
  }

  async saveBrandKit(brandKitValue: unknown): Promise<BrandKitSummary> {
    const brandKit = validateBrandKit(brandKitValue)
    const db = await this.openDatabase()
    const transaction = db.transaction('brand-kits', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('brand-kits').put(brandKit)
    try {
      await completed
      return toBrandKitSummary(brandKit)
    } catch (error) {
      throw toPersistenceError(error, 'save the brand kit')
    }
  }

  async listBrandKits(): Promise<BrandKitSummary[]> {
    const db = await this.openDatabase()
    const transaction = db.transaction('brand-kits', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('brand-kits').getAll()
    try {
      const [storedKits] = await Promise.all([requestResult(request), completed])
      return storedKits
        .map(validateBrandKit)
        .map(toBrandKitSummary)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    } catch (error) {
      throw toPersistenceError(error, 'list brand kits')
    }
  }

  async loadBrandKit(brandKitId: string): Promise<BrandKit | null> {
    const db = await this.openDatabase()
    const transaction = db.transaction('brand-kits', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('brand-kits').get(brandKitId)
    try {
      const [stored] = await Promise.all([requestResult(request), completed])
      return stored === undefined ? null : validateBrandKit(stored)
    } catch (error) {
      throw toPersistenceError(error, 'load the brand kit')
    }
  }

  async deleteBrandKit(brandKitId: string): Promise<void> {
    const db = await this.openDatabase()
    const transaction = db.transaction('brand-kits', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('brand-kits').delete(brandKitId)
    try {
      await completed
    } catch (error) {
      throw toPersistenceError(error, 'delete the brand kit')
    }
  }

  async renameProject(projectId: string, name: string): Promise<Project> {
    const normalizedName = typeof name === 'string' ? name.trim() : ''
    if (!normalizedName || normalizedName.length > 80) {
      throw new PersistenceError('invalid-project', 'Project names must contain 1–80 non-whitespace characters.')
    }

    const db = await this.openDatabase()
    const transaction = db.transaction('projects', 'readwrite')
    const completed = transactionDone(transaction)
    const store = transaction.objectStore('projects')
    const request = store.get(projectId)
    let renamedProject: Project | undefined
    let operationFailure: PersistenceError | undefined

    request.onsuccess = () => {
      if (request.result === undefined) {
        operationFailure = new PersistenceError('not-found', `Project "${projectId}" was not found.`)
        transaction.abort()
        return
      }
      try {
        const current = validateProject(request.result)
        renamedProject = validateProject({
          ...current,
          name: normalizedName,
          updatedAt: new Date().toISOString(),
        })
        store.put(renamedProject)
      } catch (error) {
        operationFailure = error instanceof PersistenceError
          ? error
          : new PersistenceError('database', 'Could not rename the project.', error)
        transaction.abort()
      }
    }

    try {
      await completed
    } catch (error) {
      if (operationFailure) throw operationFailure
      throw toPersistenceError(error, 'rename the project')
    }
    if (!renamedProject) throw new PersistenceError('database', 'The project rename did not complete.')
    return renamedProject
  }

  async duplicateProject(projectId: string, name?: string): Promise<Project> {
    const requestedName = name === undefined ? undefined : typeof name === 'string' ? name.trim() : ''
    if (requestedName !== undefined && (!requestedName || requestedName.length > 80)) {
      throw new PersistenceError('invalid-project', 'Project names must contain 1–80 non-whitespace characters.')
    }

    const db = await this.openDatabase()
    const transaction = db.transaction(['projects', 'assets'], 'readwrite')
    const completed = transactionDone(transaction)
    const projects = transaction.objectStore('projects')
    const assetsStore = transaction.objectStore('assets')
    const projectRequest = projects.get(projectId)
    const assetsRequest = assetsStore.index('byProjectId').getAll(projectId)
    let duplicate: Project | undefined
    let operationFailure: PersistenceError | undefined
    let projectReady = false
    let assetsReady = false
    let sourceProject: unknown
    let sourceAssets: StoredProjectAsset[] = []

    const maybeDuplicate = () => {
      if (!projectReady || !assetsReady) return
      if (sourceProject === undefined) {
        operationFailure = new PersistenceError('not-found', `Project "${projectId}" was not found.`)
        transaction.abort()
        return
      }

      try {
        const source = validateProject(sourceProject)
        const selectedName = requestedName
          ?? `${source.name.trim() || 'Untitled project'} copy`.slice(0, 80)
        duplicate = validateProject({
          ...source,
          id: createId('project'),
          name: selectedName,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        projects.add(duplicate)
        for (const asset of sourceAssets) {
          assetsStore.add({ ...asset, projectId: duplicate.id })
        }
      } catch (error) {
        operationFailure = error instanceof PersistenceError
          ? error
          : new PersistenceError('database', 'Could not duplicate the project and its assets.', error)
        transaction.abort()
      }
    }

    projectRequest.onsuccess = () => {
      sourceProject = projectRequest.result
      projectReady = true
      maybeDuplicate()
    }
    assetsRequest.onsuccess = () => {
      sourceAssets = assetsRequest.result
      assetsReady = true
      maybeDuplicate()
    }

    try {
      await completed
    } catch (error) {
      if (operationFailure) throw operationFailure
      throw toPersistenceError(error, 'duplicate the project')
    }
    if (!duplicate) throw new PersistenceError('database', 'The project duplicate did not complete.')
    return duplicate
  }

  async deleteProject(projectId: string): Promise<void> {
    const db = await this.openDatabase()
    const transaction = db.transaction(['projects', 'assets'], 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('projects').delete(projectId)
    const cursorRequest = transaction.objectStore('assets').index('byProjectId').openKeyCursor(projectId)
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result
      if (!cursor) return
      transaction.objectStore('assets').delete(cursor.primaryKey)
      cursor.continue()
    }
    try {
      await completed
    } catch (error) {
      throw toPersistenceError(error, 'delete the project')
    }
  }

  async saveAsset(projectId: string, assetInput: ProjectAssetInput): Promise<StoredProjectAsset> {
    const asset = validateStoredProjectAsset(projectId, assetInput)
    const db = await this.openDatabase()
    const transaction = db.transaction('assets', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('assets').put(asset)
    try {
      await completed
      return asset
    } catch (error) {
      throw toPersistenceError(error, 'save the asset')
    }
  }

  async loadAsset(projectId: string, assetId: string): Promise<StoredProjectAsset | null> {
    const db = await this.openDatabase()
    const transaction = db.transaction('assets', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('assets').get([projectId, assetId])
    try {
      const [stored] = await Promise.all([requestResult(request), completed])
      return stored === undefined ? null : validateStoredProjectAsset(projectId, stored)
    } catch (error) {
      throw toPersistenceError(error, 'load the asset')
    }
  }

  async listAssets(projectId: string): Promise<StoredProjectAsset[]> {
    const db = await this.openDatabase()
    const transaction = db.transaction('assets', 'readonly')
    const completed = transactionDone(transaction)
    const request = transaction.objectStore('assets').index('byProjectId').getAll(projectId)
    try {
      const [storedAssets] = await Promise.all([requestResult(request), completed])
      return storedAssets.map((asset) => validateStoredProjectAsset(projectId, asset))
    } catch (error) {
      throw toPersistenceError(error, 'list project assets')
    }
  }

  async deleteAsset(projectId: string, assetId: string): Promise<void> {
    const db = await this.openDatabase()
    const transaction = db.transaction('assets', 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('assets').delete([projectId, assetId])
    try {
      await completed
    } catch (error) {
      throw toPersistenceError(error, 'delete the asset')
    }
  }

  async importProjectBundle(input: Blob | string): Promise<Project> {
    const bundle: ParsedProjectBundle = await parseProjectBundle(input)
    const now = new Date().toISOString()
    const project = validateProject({
      ...bundle.project,
      id: createId('project'),
      createdAt: now,
      updatedAt: now,
    })
    const assets = bundle.assets.map((asset) => validateStoredProjectAsset(project.id, asset))
    const db = await this.openDatabase()
    const transaction = db.transaction(['projects', 'assets'], 'readwrite')
    const completed = transactionDone(transaction)
    transaction.objectStore('projects').add(project)
    for (const asset of assets) transaction.objectStore('assets').add(asset)
    try {
      await completed
      return project
    } catch (error) {
      throw toPersistenceError(error, 'import the project bundle')
    }
  }

  close(): void {
    const pendingDatabase = this.databasePromise
    this.databasePromise = undefined
    if (pendingDatabase) {
      void pendingDatabase.then((database) => database.close()).catch(() => undefined)
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise

    const factory = this.indexedDBFactory ?? globalThis.indexedDB
    if (!factory) {
      return Promise.reject(new PersistenceError(
        'unavailable',
        'IndexedDB is unavailable in this browser context. Export the project bundle to keep a portable copy.',
      ))
    }

    let pending: Promise<IDBDatabase>
    try {
      pending = new Promise((resolve, reject) => {
        let settled = false
        const request = factory.open(this.databaseName, PROJECT_DATABASE_VERSION)

        request.onupgradeneeded = () => {
          const database = request.result
          if (!database.objectStoreNames.contains('projects')) {
            database.createObjectStore('projects', { keyPath: 'id' })
          }
          if (!database.objectStoreNames.contains('templates')) {
            database.createObjectStore('templates', { keyPath: 'id' })
          }
          if (!database.objectStoreNames.contains('brand-kits')) {
            database.createObjectStore('brand-kits', { keyPath: 'id' })
          }
          let assets: IDBObjectStore
          if (!database.objectStoreNames.contains('assets')) {
            assets = database.createObjectStore('assets', { keyPath: ['projectId', 'id'] })
          } else {
            assets = request.transaction!.objectStore('assets')
          }
          if (!assets.indexNames.contains('byProjectId')) {
            assets.createIndex('byProjectId', 'projectId', { unique: false })
          }
        }

        request.onblocked = () => {
          if (settled) return
          settled = true
          reject(new PersistenceError('database', 'The local project database is blocked by another open tab. Close other tabs and retry.'))
        }
        request.onerror = () => {
          if (settled) return
          settled = true
          reject(toPersistenceError(request.error, 'open the local project database'))
        }
        request.onsuccess = () => {
          const database = request.result
          if (settled) {
            database.close()
            return
          }
          settled = true
          database.onversionchange = () => {
            database.close()
            this.databasePromise = undefined
          }
          resolve(database)
        }
      })
    } catch (error) {
      return Promise.reject(toPersistenceError(error, 'open the local project database'))
    }

    this.databasePromise = pending
    pending.catch(() => {
      if (this.databasePromise === pending) this.databasePromise = undefined
    })
    return pending
  }
}

function validateBrandKit(value: unknown): BrandKit {
  const result = BrandKitSchema.safeParse(value)
  if (!result.success) {
    const detail = result.error.issues[0]?.message ?? 'The brand kit is invalid.'
    throw new PersistenceError('invalid-project', detail)
  }
  return result.data
}

function toProjectTemplateSummary(template: StoredProjectTemplate): ProjectTemplateSummary {
  return {
    id: template.id,
    name: template.name,
    createdAt: template.createdAt,
    canvasWidth: template.canvasWidth,
    canvasHeight: template.canvasHeight,
    layerCount: template.layerCount,
  }
}

function validateStoredProjectTemplate(value: unknown): StoredProjectTemplate {
  if (typeof value !== 'object' || value === null) {
    throw new PersistenceError('database', 'A saved template record is invalid.')
  }
  const record = value as Record<string, unknown>
  const validDate = typeof record.createdAt === 'string' && Number.isFinite(new Date(record.createdAt).getTime())
  const validCanvas = Number.isInteger(record.canvasWidth) && Number.isInteger(record.canvasHeight)
    && Number(record.canvasWidth) > 0 && Number(record.canvasHeight) > 0
    && Number(record.canvasWidth) <= 4000 && Number(record.canvasHeight) <= 4000
    && Number(record.canvasWidth) * Number(record.canvasHeight) <= 16_000_000
  const validLayerCount = Number.isInteger(record.layerCount) && Number(record.layerCount) >= 0 && Number(record.layerCount) <= 100
  if (record.formatVersion !== 1
    || typeof record.id !== 'string' || !record.id.trim() || record.id.length > 256
    || typeof record.name !== 'string' || !record.name.trim() || record.name.length > 80
    || !validDate || !validCanvas || !validLayerCount
    || typeof Blob === 'undefined' || !(record.bundle instanceof Blob)
    || record.bundle.size < 1 || record.bundle.size > MAX_BUNDLE_FILE_BYTES) {
    throw new PersistenceError('database', 'A saved template record is invalid or exceeds the local template limit.')
  }
  return {
    formatVersion: 1,
    id: record.id,
    name: record.name,
    createdAt: record.createdAt as string,
    canvasWidth: Number(record.canvasWidth),
    canvasHeight: Number(record.canvasHeight),
    layerCount: Number(record.layerCount),
    bundle: record.bundle,
  }
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(toPersistenceError(request.error, 'read from the local project database'))
  })
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(toPersistenceError(transaction.error, 'complete a local project database transaction'))
    transaction.onerror = () => {
      // The transaction abort event carries the final error and settles this promise.
    }
  })
}

function toPersistenceError(error: unknown, operation: string): PersistenceError {
  if (error instanceof PersistenceError) return error

  const name = typeof error === 'object' && error !== null && 'name' in error
    ? String((error as { name: unknown }).name)
    : ''
  if (name === 'QuotaExceededError') {
    return new PersistenceError(
      'quota-exceeded',
      `Browser storage is full while trying to ${operation}. Export a .screenwell bundle and remove unused local projects before retrying.`,
      error,
    )
  }

  return new PersistenceError('database', `Could not ${operation}.`, error)
}
