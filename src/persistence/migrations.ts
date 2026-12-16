import { PersistenceError } from './types'

export const CURRENT_PROJECT_SCHEMA_VERSION = 1

type ProjectDocumentRecord = Record<string, unknown>
type ProjectMigration = (document: ProjectDocumentRecord) => ProjectDocumentRecord

/**
 * Ordered migrations keyed by the schema version they upgrade FROM.
 * When `ProjectSchema.schemaVersion` is bumped, add the migration here so
 * older local projects and bundles keep opening.
 */
export const PROJECT_MIGRATIONS: Readonly<Record<number, ProjectMigration>> = {}

/**
 * Upgrades a raw project document to the current schema version before validation.
 * Non-object documents and older documents with an unknown version pass through
 * unchanged so the schema reports the precise invalid field.
 */
export function migrateProjectDocument(
  value: unknown,
  migrations: Readonly<Record<number, ProjectMigration>> = PROJECT_MIGRATIONS,
  targetVersion = CURRENT_PROJECT_SCHEMA_VERSION,
): unknown {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return value
  let document = value as ProjectDocumentRecord
  const rawVersion = document.schemaVersion
  if (typeof rawVersion !== 'number' || !Number.isInteger(rawVersion) || rawVersion < 0) return value
  if (rawVersion > targetVersion) {
    throw new PersistenceError(
      'invalid-project',
      `This project uses schema ${rawVersion}, which is newer than this version of Screenwell supports (schema ${targetVersion}).`,
    )
  }
  let version = rawVersion
  while (version < targetVersion) {
    const migration = migrations[version]
    if (!migration) {
      throw new PersistenceError('invalid-project', `No migration path exists from project schema ${version}.`)
    }
    document = migration({ ...document })
    version += 1
    document.schemaVersion = version
  }
  return document
}
