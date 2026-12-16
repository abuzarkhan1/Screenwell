import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test, { after, before } from 'node:test'
import { pool } from '../db.ts'
import { startServer } from '../index.ts'

const port = 8790 + Math.floor(Math.random() * 8)
const base = `http://127.0.0.1:${port}`
const email = `test-${randomUUID()}@example.com`
const password = 'correct horse battery'
let server: import('node:http').Server
let token = ''
let refreshToken = ''

async function call(path: string, init: RequestInit = {}): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await fetch(`${base}${path}`, init)
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) as Record<string, unknown> : {} }
}

before(async () => {
  server = await startServer(port)
})

after(async () => {
  await pool.query('DELETE FROM users WHERE email = $1', [email])
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await pool.end()
})

test('health responds', async () => {
  const result = await call('/api/health')
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
})

test('registers, refuses duplicates and rejects bad credentials', async () => {
  const created = await call('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(created.status, 201)
  token = String(created.body.accessToken)
  refreshToken = String(created.body.refreshToken)
  assert.ok(token && refreshToken)

  const duplicate = await call('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(duplicate.status, 409)

  const wrong = await call('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'not the password' }),
  })
  assert.equal(wrong.status, 401)

  const short = await call('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `x-${email}`, password: 'short' }),
  })
  assert.equal(short.status, 400)

  const anonymous = await call('/api/me')
  assert.equal(anonymous.status, 401)

  const forged = await call('/api/me', { headers: { authorization: `Bearer ${token}x` } })
  assert.equal(forged.status, 401)
})

test('syncs a project, rejects stale writes and lists it back', async () => {
  const project = { id: `proj_${randomUUID()}`, name: 'Launch deck', updatedAt: new Date().toISOString(), canvas: { width: 1200, height: 900 } }
  const saved = await call('/api/projects', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  assert.equal(saved.status, 200)

  const stale = await call('/api/projects', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ project: { ...project, updatedAt: '2020-01-01T00:00:00.000Z' } }),
  })
  assert.equal(stale.status, 409)

  const listed = await call('/api/projects', { headers: { authorization: `Bearer ${token}` } })
  assert.equal(listed.status, 200)
  const projects = listed.body.projects as { id: string }[]
  assert.ok(projects.some((item) => item.id === project.id))
})

test('stores an asset and reads it back with its MIME type', async () => {
  const projectId = `proj_${randomUUID()}`
  const now = new Date().toISOString()
  await call('/api/projects', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ project: { id: projectId, name: 'Asset host', updatedAt: now } }),
  })
  const data = Buffer.from('hello asset').toString('base64')
  const saved = await call(`/api/projects/${projectId}/assets`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'asset_1', mime: 'image/png', data }),
  })
  assert.equal(saved.status, 201)

  const read = await call(`/api/projects/${projectId}/assets/asset_1`, { headers: { authorization: `Bearer ${token}` } })
  assert.equal(read.status, 200)
  assert.equal(read.body.mime, 'image/png')
  assert.equal(read.body.data, data)

  const missing = await call(`/api/projects/${projectId}/assets/none`, { headers: { authorization: `Bearer ${token}` } })
  assert.equal(missing.status, 404)
})

test('shares a saved project through a revocable, time-limited public link', async () => {
  const project = { id: `proj_${randomUUID()}`, name: 'Share me', updatedAt: new Date().toISOString() }
  await call('/api/projects', {
    method: 'PUT',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ project }),
  })
  const data = Buffer.from('shared image bytes').toString('base64')
  await call(`/api/projects/${project.id}/assets`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'asset_share', mime: 'image/png', data }),
  })
  const invalid = await call(`/api/projects/${project.id}/shares`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ expiresInDays: 999 }),
  })
  assert.equal(invalid.status, 400)

  const share = await call(`/api/projects/${project.id}/shares`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ expiresInDays: 7 }),
  })
  assert.equal(share.status, 201)
  assert.equal(share.body.scope, 'view')
  assert.ok(Date.parse(String(share.body.expiresAt)) > Date.now())
  const shareToken = String(share.body.token)

  const shared = await call(`/api/shares/${shareToken}`)
  assert.equal(shared.status, 200)
  assert.deepEqual((shared.body.project as { id: string }).id, project.id)
  const sharedAsset = await call(`/api/shares/${shareToken}/assets/asset_share`)
  assert.equal(sharedAsset.status, 200)
  assert.equal(sharedAsset.body.data, data)

  const listed = await call('/api/shares', { headers: { authorization: `Bearer ${token}` } })
  assert.equal(listed.status, 200)
  assert.ok((listed.body.shares as { token: string }[]).some((item) => item.token === shareToken))

  const revoked = await call(`/api/shares/${shareToken}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}` },
  })
  assert.equal(revoked.status, 200)
  const afterRevoke = await call(`/api/shares/${shareToken}`)
  assert.equal(afterRevoke.status, 404)
  const assetAfterRevoke = await call(`/api/shares/${shareToken}/assets/asset_share`)
  assert.equal(assetAfterRevoke.status, 404)

  const unknown = await call('/api/shares/not-a-token')
  assert.equal(unknown.status, 404)
})

test('rotates refresh tokens and invalidates the used one', async () => {
  const rotated = await call('/api/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  assert.equal(rotated.status, 200)
  const nextToken = String(rotated.body.accessToken)
  assert.ok(nextToken !== token)
  const me = await call('/api/me', { headers: { authorization: `Bearer ${nextToken}` } })
  assert.equal(me.status, 200)
  assert.equal((me.body.user as { email: string }).email, email)

  const reused = await call('/api/auth/refresh', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  assert.equal(reused.status, 401)
})

test('deletes the account and signs out every session', async () => {
  const removed = await call('/api/me', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${token}` },
  })
  assert.equal(removed.status, 200)
  const me = await call('/api/me', { headers: { authorization: `Bearer ${token}` } })
  assert.equal(me.status, 401)
  const login = await call('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(login.status, 401)
})
