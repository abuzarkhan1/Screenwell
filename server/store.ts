import { pool } from './db.ts'
import {
  createAccessToken,
  createId,
  createRefreshToken,
  hashPassword,
  hashRefreshToken,
  verifyPassword,
} from './auth.ts'

export interface CloudUser {
  id: string
  email: string
}

export class ApiProblem extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'ApiProblem'
  }
}

function normaliseEmail(value: unknown): string {
  if (typeof value !== 'string') throw new ApiProblem(400, 'An email address is required.')
  const email = value.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
    throw new ApiProblem(400, 'Enter a valid email address.')
  }
  return email
}

function normalisePassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    throw new ApiProblem(400, 'Passwords must be 8–200 characters.')
  }
  return value
}

export async function register(emailValue: unknown, passwordValue: unknown): Promise<{
  user: CloudUser
  accessToken: string
  refreshToken: string
}> {
  const email = normaliseEmail(emailValue)
  const password = normalisePassword(passwordValue)
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
  if (existing.rowCount) throw new ApiProblem(409, 'That email already has an account.')
  const { hash, salt } = await hashPassword(password)
  const id = createId('user')
  await pool.query(
    'INSERT INTO users (id, email, password_hash, password_salt) VALUES ($1, $2, $3, $4)',
    [id, email, hash, salt],
  )
  const session = await startSession(id)
  return { user: { id, email }, ...session }
}

export async function login(emailValue: unknown, passwordValue: unknown): Promise<{
  user: CloudUser
  accessToken: string
  refreshToken: string
}> {
  const email = normaliseEmail(emailValue)
  if (typeof passwordValue !== 'string' || !passwordValue) {
    throw new ApiProblem(400, 'A password is required.')
  }
  const result = await pool.query(
    'SELECT id, email, password_hash, password_salt FROM users WHERE email = $1',
    [email],
  )
  const row = result.rows[0]
  if (!row || !(await verifyPassword(passwordValue, row.password_hash, row.password_salt))) {
    throw new ApiProblem(401, 'That email and password do not match.')
  }
  const session = await startSession(row.id as string)
  return { user: { id: row.id, email: row.email }, ...session }
}

async function startSession(userId: string): Promise<{ accessToken: string; refreshToken: string }> {
  const refresh = createRefreshToken()
  await pool.query(
    'INSERT INTO sessions (id, user_id, refresh_hash, expires_at) VALUES ($1, $2, $3, $4)',
    [createId('session'), userId, refresh.hash, refresh.expiresAt],
  )
  return { accessToken: createAccessToken(userId), refreshToken: refresh.token }
}

export async function refresh(refreshToken: unknown): Promise<{ accessToken: string; refreshToken: string }> {
  if (typeof refreshToken !== 'string' || !refreshToken) throw new ApiProblem(400, 'A refresh token is required.')
  const hash = hashRefreshToken(refreshToken)
  const result = await pool.query(
    'SELECT id, user_id FROM sessions WHERE refresh_hash = $1 AND expires_at > now()',
    [hash],
  )
  const row = result.rows[0]
  if (!row) throw new ApiProblem(401, 'That session has expired. Sign in again.')
  await pool.query('DELETE FROM sessions WHERE id = $1', [row.id])
  return startSession(row.user_id as string)
}

export async function logout(refreshToken: unknown): Promise<void> {
  if (typeof refreshToken !== 'string' || !refreshToken) return
  await pool.query('DELETE FROM sessions WHERE refresh_hash = $1', [hashRefreshToken(refreshToken)])
}

export async function currentUser(userId: string): Promise<CloudUser> {
  const result = await pool.query('SELECT id, email FROM users WHERE id = $1', [userId])
  const row = result.rows[0]
  if (!row) throw new ApiProblem(401, 'That account no longer exists.')
  return { id: row.id, email: row.email }
}

export async function listProjects(userId: string): Promise<{ id: string; name: string; updatedAt: string; document: unknown }[]> {
  const result = await pool.query(
    'SELECT id, name, document, updated_at FROM projects WHERE user_id = $1 ORDER BY updated_at DESC',
    [userId],
  )
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    updatedAt: new Date(row.updated_at).toISOString(),
    document: row.document,
  }))
}

export async function saveProject(userId: string, project: unknown): Promise<{ id: string; updatedAt: string }> {
  if (typeof project !== 'object' || project === null) throw new ApiProblem(400, 'A project document is required.')
  const record = project as Record<string, unknown>
  if (typeof record.id !== 'string' || !record.id || record.id.length > 120) {
    throw new ApiProblem(400, 'The project needs an id.')
  }
  const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim().slice(0, 80) : 'Untitled project'
  const updatedAt = typeof record.updatedAt === 'string' ? new Date(record.updatedAt) : new Date()
  if (Number.isNaN(updatedAt.getTime())) throw new ApiProblem(400, 'The project needs a valid updatedAt timestamp.')

  const existing = await pool.query(
    'SELECT document, updated_at FROM projects WHERE user_id = $1 AND id = $2',
    [userId, record.id],
  )
  const row = existing.rows[0]
  if (row) {
    const storedAt = new Date(row.updated_at).getTime()
    if (updatedAt.getTime() < storedAt) {
      throw new ApiProblem(409, 'The cloud copy is newer. Pull it before saving.')
    }
  }

  const saved = await pool.query(
    `INSERT INTO projects (id, user_id, name, document, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, id) DO UPDATE SET name = EXCLUDED.name, document = EXCLUDED.document, updated_at = EXCLUDED.updated_at
     RETURNING updated_at`,
    [record.id, userId, name, record, updatedAt],
  )
  return { id: record.id, updatedAt: new Date(saved.rows[0].updated_at).toISOString() }
}

export async function deleteProject(userId: string, projectId: string): Promise<void> {
  await pool.query('DELETE FROM projects WHERE user_id = $1 AND id = $2', [userId, projectId])
}

export async function saveAsset(
  userId: string,
  projectId: string,
  asset: { id: string; mime: string; data: string },
): Promise<void> {
  if (typeof asset?.id !== 'string' || !asset.id) throw new ApiProblem(400, 'The asset needs an id.')
  if (typeof asset.mime !== 'string' || !asset.mime) throw new ApiProblem(400, 'The asset needs a MIME type.')
  if (typeof asset.data !== 'string' || !asset.data) throw new ApiProblem(400, 'The asset needs data.')
  const bytes = Buffer.from(asset.data, 'base64')
  if (bytes.byteLength > 12 * 1024 * 1024) throw new ApiProblem(413, 'Assets must be 12 MB or smaller.')
  await pool.query(
    `INSERT INTO project_assets (project_id, user_id, asset_id, mime, bytes)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, project_id, asset_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes`,
    [projectId, userId, asset.id, asset.mime, bytes],
  )
}

export async function readAsset(userId: string, projectId: string, assetId: string): Promise<{ mime: string; data: string }> {
  const result = await pool.query(
    'SELECT mime, bytes FROM project_assets WHERE user_id = $1 AND project_id = $2 AND asset_id = $3',
    [userId, projectId, assetId],
  )
  const row = result.rows[0]
  if (!row) throw new ApiProblem(404, 'That asset is not on the server.')
  return { mime: row.mime, data: Buffer.from(row.bytes).toString('base64') }
}

export async function createShare(userId: string, projectId: string): Promise<{ token: string }> {
  const project = await pool.query(
    'SELECT document FROM projects WHERE user_id = $1 AND id = $2',
    [userId, projectId],
  )
  const row = project.rows[0]
  if (!row) throw new ApiProblem(404, 'Save the project before sharing it.')
  const token = createId('share').replace('share_', '')
  await pool.query(
    'INSERT INTO shares (token, user_id, project_id, document) VALUES ($1, $2, $3, $4)',
    [token, userId, projectId, row.document],
  )
  return { token }
}

export async function readShare(token: string): Promise<{ project: unknown; updatedAt: string }> {
  const result = await pool.query(
    `SELECT s.document, p.updated_at FROM shares s
     JOIN projects p ON p.user_id = s.user_id AND p.id = s.project_id
     WHERE s.token = $1`,
    [token],
  )
  const row = result.rows[0]
  if (!row) throw new ApiProblem(404, 'That link is no longer available.')
  return { project: row.document, updatedAt: new Date(row.updated_at).toISOString() }
}
