import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../schemas/project'
import { exportProjectBundle, parseProjectBundle } from './bundle'
import { migrateProjectDocument } from './migrations'
import { PersistenceError } from './types'
import { validateProject } from './validation'

function expectPersistenceError(run: () => unknown, code: string, message: RegExp): void {
  try {
    run()
  } catch (error) {
    expect(error).toBeInstanceOf(PersistenceError)
    expect((error as PersistenceError).code).toBe(code)
    expect((error as PersistenceError).message).toMatch(message)
    return
  }
  throw new Error('Expected a PersistenceError.')
}

describe('project schema migrations', () => {
  it('leaves a current-schema document unchanged', () => {
    const project = createEmptyProject()
    expect(migrateProjectDocument(project)).toEqual(project)
    expect(validateProject(project)).toEqual(project)
  })

  it('rejects a document saved by a newer schema version', () => {
    const project = { ...createEmptyProject(), schemaVersion: 2 }
    expectPersistenceError(() => migrateProjectDocument(project), 'invalid-project', /newer/)
    expectPersistenceError(() => validateProject(project), 'invalid-project', /newer/)
  })

  it('runs registered migrations in order and advances the version', () => {
    const project = createEmptyProject()
    const migrated = migrateProjectDocument(
      { ...project, schemaVersion: 0, legacyName: 'Old' },
      {
        0: (document) => ({ ...document, name: 'Migrated' }),
      },
      1,
    )
    expect(migrated).toMatchObject({ schemaVersion: 1, name: 'Migrated' })
  })

  it('reports a missing migration path and invalid documents through the schema', () => {
    expectPersistenceError(
      () => migrateProjectDocument({ ...createEmptyProject(), schemaVersion: 0 }),
      'invalid-project',
      /No migration path/,
    )
    expect(() => validateProject({ ...createEmptyProject(), schemaVersion: 'one' })).toThrow(PersistenceError)
    expect(() => validateProject(null)).toThrow(PersistenceError)
  })

  it('migrates documents read from a bundle before validation', async () => {
    const project = createEmptyProject()
    const bundle = await exportProjectBundle(project, [])
    const text = await bundle.text()
    const parsed = JSON.parse(text) as { project: Record<string, unknown> }
    parsed.project.schemaVersion = 99
    await expect(parseProjectBundle(JSON.stringify(parsed))).rejects.toMatchObject({
      code: 'invalid-project',
      message: expect.stringContaining('invalid or unsupported project schema'),
    })
  })
})
