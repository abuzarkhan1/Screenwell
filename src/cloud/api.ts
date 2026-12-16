import type { ProjectAssetInput } from '../persistence/types'
import { collectReferencedAssetIds } from '../persistence/validation'
import type { Project } from '../schemas/project'

const DEFAULT_API_URL = 'http://127.0.0.1:8787'
const SESSION_KEY = 'screenwell.cloud-session'
const LEGACY_SESSION_KEY = 'launch-studio.cloud-session'

export interface CloudSession {
  email: string
  accessToken: string
  refreshToken: string
}

export interface CloudProjectSummary {
  id: string
  name: string
  updatedAt: string
}

export interface CloudShareSummary {
  token: string
  projectId: string
  name: string
  updatedAt: string
  expiresAt: string | null
  scope: string
}

export interface CloudShareLink {
  token: string
  link: string
  expiresAt: string | null
  scope: string
}

export interface SharedProjectResult {
  project: Project
  assets: ProjectAssetInput[]
  updatedAt: string
  expiresAt: string | null
  scope: string
}

export class CloudError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = 'CloudError'
  }
}

export function apiUrl(): string {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  return (configured || DEFAULT_API_URL).replace(/\/$/, '')
}

export async function getGoogleAuthClientId(): Promise<string> {
  const body = await request<{ googleClientId?: string | null }>('/api/auth/providers')
  return body.googleClientId?.trim() ?? ''
}

export function readSession(): CloudSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
      ?? window.localStorage.getItem(LEGACY_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CloudSession>
    if (!parsed.accessToken || !parsed.refreshToken || !parsed.email) return null
    return {
      email: parsed.email,
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
    }
  } catch {
    return null
  }
}

function writeSession(session: CloudSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY)
      window.localStorage.removeItem(LEGACY_SESSION_KEY)
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    }
  } catch {
    // Storage may be unavailable; the session then lasts for this page only.
  }
}

async function request<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const session = readSession()
  const response = await fetch(`${apiUrl()}${path}`, {
    ...init,
    headers: {
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.auth && session ? { authorization: `Bearer ${session.accessToken}` } : {}),
      ...init.headers,
    },
  })
  const text = await response.text()
  const payload = text ? (JSON.parse(text) as Record<string, unknown>) : {}
  if (!response.ok) {
    throw new CloudError(response.status, typeof payload.error === 'string' ? payload.error : 'The cloud request failed.')
  }
  return payload as T
}

function storeSession(body: Record<string, unknown>): CloudSession {
  const user = body.user as { email: string } | undefined
  const session: CloudSession = {
    email: user?.email ?? '',
    accessToken: String(body.accessToken),
    refreshToken: String(body.refreshToken),
  }
  writeSession(session)
  return session
}

export async function signUp(email: string, password: string): Promise<CloudSession> {
  return storeSession(await request<Record<string, unknown>>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }))
}

export async function signIn(email: string, password: string): Promise<CloudSession> {
  return storeSession(await request<Record<string, unknown>>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }))
}

export async function signInWithGoogle(credential: string): Promise<CloudSession> {
  return storeSession(await request<Record<string, unknown>>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  }))
}

export async function signOut(): Promise<void> {
  const session = readSession()
  writeSession(null)
  if (!session) return
  await request('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  }).catch(() => undefined)
}

export async function listCloudProjects(): Promise<CloudProjectSummary[]> {
  const body = await request<{ projects: { id: string; name: string; updatedAt: string }[] }>('/api/projects', { auth: true })
  return body.projects
}

export async function listCloudShares(): Promise<CloudShareSummary[]> {
  const body = await request<{ shares: CloudShareSummary[] }>('/api/shares', { auth: true })
  return body.shares
}

export async function pushProject(project: Project, assets: readonly ProjectAssetInput[]): Promise<{ id: string; updatedAt: string }> {
  const saved = await request<{ id: string; updatedAt: string }>('/api/projects', {
    method: 'PUT',
    auth: true,
    body: JSON.stringify({ project }),
  })
  for (const asset of assets) {
    const bytes = new Uint8Array(await asset.blob.arrayBuffer())
    let binary = ''
    const chunk = 0x8000
    for (let index = 0; index < bytes.length; index += chunk) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunk))
    }
    await request(`/api/projects/${encodeURIComponent(project.id)}/assets`, {
      method: 'POST',
      auth: true,
      body: JSON.stringify({ id: asset.id, mime: asset.mime, data: btoa(binary) }),
    })
  }
  return saved
}

function decodeAssetPayload(assetId: string, asset: { mime: string; data: string }): ProjectAssetInput {
  const binary = atob(asset.data)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return {
    id: assetId,
    kind: asset.mime.startsWith('video/') ? 'video' : asset.mime.startsWith('audio/') ? 'audio' : 'screenshot',
    mime: asset.mime as ProjectAssetInput['mime'],
    width: 1,
    height: 1,
    blob: new Blob([bytes], { type: asset.mime }),
  }
}

export async function pullProject(projectId: string, referencedAssetIds: readonly string[]): Promise<{ project: Project; assets: ProjectAssetInput[] }> {
  const projects = await request<{ projects: { id: string; document: unknown }[] }>('/api/projects', { auth: true })
  const document = projects.projects.find((item) => item.id === projectId)?.document
  if (!document) throw new CloudError(404, 'That project is not on the server.')
  const assets: ProjectAssetInput[] = []
  for (const assetId of referencedAssetIds) {
    const asset = await request<{ mime: string; data: string }>(
      `/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}`,
      { auth: true },
    ).catch((error: unknown) => {
      if (error instanceof CloudError && error.status === 404) return null
      throw error
    })
    if (!asset) continue
    assets.push(decodeAssetPayload(assetId, asset))
  }
  return { project: document as Project, assets }
}

export function getShareLink(token: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin
  return `${origin}/?share=${encodeURIComponent(token)}`
}

export async function readSharedProject(token: string): Promise<SharedProjectResult> {
  const body = await request<{ project: Project; updatedAt: string; expiresAt?: string | null; scope?: string }>(
    `/api/shares/${encodeURIComponent(token)}`,
  )
  const assets: ProjectAssetInput[] = []
  for (const assetId of collectReferencedAssetIds(body.project)) {
    const asset = await request<{ mime: string; data: string }>(
      `/api/shares/${encodeURIComponent(token)}/assets/${encodeURIComponent(assetId)}`,
    ).catch((error: unknown) => {
      if (error instanceof CloudError && error.status === 404) return null
      throw error
    })
    if (!asset) continue
    assets.push(decodeAssetPayload(assetId, asset))
  }
  return {
    project: body.project,
    assets,
    updatedAt: body.updatedAt,
    expiresAt: body.expiresAt ?? null,
    scope: body.scope ?? 'view',
  }
}

export async function shareProject(projectId: string, expiresInDays?: number): Promise<CloudShareLink> {
  const body = await request<{ token: string; expiresAt?: string; scope?: string }>(
    `/api/projects/${encodeURIComponent(projectId)}/shares`,
    {
      method: 'POST',
      auth: true,
      body: JSON.stringify(expiresInDays === undefined ? {} : { expiresInDays }),
    },
  )
  return {
    token: body.token,
    link: getShareLink(body.token),
    expiresAt: body.expiresAt ?? null,
    scope: body.scope ?? 'view',
  }
}

export async function revokeShare(token: string): Promise<void> {
  await request(`/api/shares/${encodeURIComponent(token)}`, { method: 'DELETE', auth: true })
}

export async function deleteCloudAccount(): Promise<void> {
  await request('/api/me', { method: 'DELETE', auth: true })
}
