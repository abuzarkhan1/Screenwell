import type { ProjectAssetInput } from '../persistence/types'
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
    const binary = atob(asset.data)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    assets.push({
      id: assetId,
      kind: asset.mime.startsWith('video/') ? 'video' : asset.mime.startsWith('audio/') ? 'audio' : 'screenshot',
      mime: asset.mime as ProjectAssetInput['mime'],
      width: 1,
      height: 1,
      blob: new Blob([bytes], { type: asset.mime }),
    })
  }
  return { project: document as Project, assets }
}

export async function shareProject(projectId: string): Promise<string> {
  const body = await request<{ token: string }>(`/api/projects/${encodeURIComponent(projectId)}/shares`, {
    method: 'POST',
    auth: true,
  })
  return `${apiUrl()}/api/shares/${body.token}`
}
