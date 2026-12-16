import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createFilesystemStorage } from '../storage.ts'

test('filesystem storage saves, reads and removes project assets', async () => {
  const root = await mkdtemp(join(tmpdir(), 'screenwell-storage-'))
  try {
    const storage = createFilesystemStorage(root)
    assert.ok(storage)
    const bytes = Buffer.from([1, 2, 3, 4])
    await storage.save('user_1', 'project_1', 'asset_1', bytes)
    assert.deepEqual(await storage.read('user_1', 'project_1', 'asset_1'), bytes)
    assert.equal(await storage.read('user_1', 'project_1', 'missing'), null)
    await storage.removeProject('user_1', 'project_1')
    assert.equal(await storage.read('user_1', 'project_1', 'asset_1'), null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('filesystem storage keeps encoded ids inside the root and removes users', async () => {
  const root = await mkdtemp(join(tmpdir(), 'screenwell-storage-'))
  try {
    const storage = createFilesystemStorage(root)
    assert.ok(storage)
    await storage.save('../escape', 'proj/../../x', '../asset', Buffer.from('safe'))
    assert.equal(await storage.read('../escape', 'proj/../../x', '../asset')?.then(String), 'safe')
    assert.equal((await stat(root)).isDirectory(), true)
    await storage.removeUser('../escape')
    assert.equal(await storage.read('../escape', 'proj/../../x', '../asset'), null)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
  assert.equal(createFilesystemStorage(''), null)
  assert.equal(createFilesystemStorage('   '), null)
})
