import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readAccessToken } from './auth.ts'
import { migrate } from './db.ts'
import { createRateLimiter } from './rate-limit.ts'
import {
  ApiProblem,
  createShare,
  currentUser,
  deleteAccount,
  deleteProject,
  listProjects,
  listShares,
  login,
  loginWithGoogleCredential,
  logout,
  readAsset,
  readShare,
  readShareAsset,
  refresh,
  register,
  revokeShare,
  saveAsset,
  saveProject,
} from './store.ts'

const PORT = Number(process.env.PORT ?? 8787)
const APP_ORIGIN = process.env.APP_ORIGIN ?? 'http://localhost:5173'
const MAX_BODY_BYTES = 16 * 1024 * 1024
const AUTH_RATE_LIMIT = Number(process.env.AUTH_RATE_LIMIT ?? 30)

function allowOrigin(origin: string | undefined): string {
  if (origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin
  return APP_ORIGIN
}

function send(response: ServerResponse, status: number, body: unknown, origin?: string): void {
  const payload = JSON.stringify(body)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'access-control-allow-origin': allowOrigin(origin),
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    vary: 'origin',
  })
  response.end(payload)
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request) {
    size += (chunk as Buffer).byteLength
    if (size > MAX_BODY_BYTES) throw new ApiProblem(413, 'The request body is too large.')
    chunks.push(chunk as Buffer)
  }
  if (chunks.length === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new ApiProblem(400, 'The request body must be a JSON object.')
    }
    return parsed as Record<string, unknown>
  } catch (error) {
    if (error instanceof ApiProblem) throw error
    throw new ApiProblem(400, 'The request body is not valid JSON.')
  }
}

function requireUser(request: IncomingMessage): string {
  const header = request.headers.authorization
  if (!header?.startsWith('Bearer ')) throw new ApiProblem(401, 'Sign in to continue.')
  const userId = readAccessToken(header.slice('Bearer '.length))
  if (!userId) throw new ApiProblem(401, 'That session has expired. Sign in again.')
  return userId
}

export function createApp() {
  const authLimiter = createRateLimiter(AUTH_RATE_LIMIT, 60_000)
  const limitAuth = (request: IncomingMessage) => {
    const key = request.socket.remoteAddress ?? 'unknown'
    if (!authLimiter.check(key)) {
      throw new ApiProblem(429, 'Too many attempts. Wait a minute and try again.')
    }
  }
  return createServer(async (request, response) => {
    const respond = (status: number, body: unknown) => send(response, status, body, request.headers.origin)
    const url = new URL(request.url ?? '/', 'http://localhost')
    const route = `${request.method ?? 'GET'} ${url.pathname}`
    try {
      if (request.method === 'OPTIONS') {
        respond(204, {})
        return
      }

      if (route === 'GET /api/health') {
        respond(200, { ok: true })
        return
      }

      if (route === 'GET /api/auth/providers') {
        respond(200, { googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || null })
        return
      }

      if (route === 'POST /api/auth/register') {
        limitAuth(request)
        const body = await readJson(request)
        respond(201, await register(body.email, body.password))
        return
      }

      if (route === 'POST /api/auth/login') {
        limitAuth(request)
        const body = await readJson(request)
        respond(200, await login(body.email, body.password))
        return
      }

      if (route === 'POST /api/auth/google') {
        limitAuth(request)
        const body = await readJson(request)
        respond(200, await loginWithGoogleCredential(body.credential))
        return
      }

      if (route === 'POST /api/auth/refresh') {
        limitAuth(request)
        const body = await readJson(request)
        respond(200, await refresh(body.refreshToken))
        return
      }

      if (route === 'POST /api/auth/logout') {
        const body = await readJson(request)
        await logout(body.refreshToken)
        respond(200, { ok: true })
        return
      }

      if (route === 'GET /api/me') {
        respond(200, { user: await currentUser(requireUser(request)) })
        return
      }

      if (route === 'DELETE /api/me') {
        await deleteAccount(requireUser(request))
        respond(200, { ok: true })
        return
      }

      if (route === 'GET /api/projects') {
        respond(200, { projects: await listProjects(requireUser(request)) })
        return
      }

      if (route === 'GET /api/shares') {
        respond(200, { shares: await listShares(requireUser(request)) })
        return
      }

      if (route === 'PUT /api/projects') {
        const userId = requireUser(request)
        const body = await readJson(request)
        respond(200, await saveProject(userId, body.project))
        return
      }

      const assetMatch = url.pathname.match(/^\/api\/projects\/([^/]+)\/assets$/)
      if (assetMatch && request.method === 'POST') {
        const userId = requireUser(request)
        const body = await readJson(request)
        await saveAsset(userId, decodeURIComponent(assetMatch[1]!), {
          id: String(body.id ?? ''),
          mime: String(body.mime ?? ''),
          data: String(body.data ?? ''),
        })
        respond(201, { ok: true })
        return
      }

      const assetRead = url.pathname.match(/^\/api\/projects\/([^/]+)\/assets\/([^/]+)$/)
      if (assetRead && request.method === 'GET') {
        const userId = requireUser(request)
        respond(200, await readAsset(userId, decodeURIComponent(assetRead[1]!), decodeURIComponent(assetRead[2]!)))
        return
      }

      const projectMatch = url.pathname.match(/^\/api\/projects\/([^/]+)$/)
      if (projectMatch && request.method === 'DELETE') {
        await deleteProject(requireUser(request), decodeURIComponent(projectMatch[1]!))
        respond(200, { ok: true })
        return
      }

      const shareMatch = url.pathname.match(/^\/api\/projects\/([^/]+)\/shares$/)
      if (shareMatch && request.method === 'POST') {
        const userId = requireUser(request)
        const body = await readJson(request)
        respond(201, await createShare(userId, decodeURIComponent(shareMatch[1]!), { expiresInDays: body.expiresInDays }))
        return
      }

      const sharedAssetRead = url.pathname.match(/^\/api\/shares\/([^/]+)\/assets\/([^/]+)$/)
      if (sharedAssetRead && request.method === 'GET') {
        respond(200, await readShareAsset(decodeURIComponent(sharedAssetRead[1]!), decodeURIComponent(sharedAssetRead[2]!)))
        return
      }

      const shareRead = url.pathname.match(/^\/api\/shares\/([^/]+)$/)
      if (shareRead && request.method === 'DELETE') {
        await revokeShare(requireUser(request), decodeURIComponent(shareRead[1]!))
        respond(200, { ok: true })
        return
      }
      if (shareRead && request.method === 'GET') {
        respond(200, await readShare(decodeURIComponent(shareRead[1]!)))
        return
      }

      respond(404, { error: 'Not found.' })
    } catch (error) {
      if (error instanceof ApiProblem) {
        respond(error.status, { error: error.message })
      } else {
        console.error(error)
        respond(500, { error: 'The server could not complete that request.' })
      }
    }
  })
}

export async function startServer(port = PORT): Promise<import('node:http').Server> {
  await migrate()
  const server = createApp()
  await new Promise<void>((resolve) => server.listen(port, '127.0.0.1', resolve))
  return server
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const server = await startServer()
  console.log(`Screenwell API listening on http://127.0.0.1:${PORT}`)
  const shutdown = () => server.close(() => process.exit(0))
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
