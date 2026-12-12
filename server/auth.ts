import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback) as (password: string, salt: string, keylen: number) => Promise<Buffer>

const SECRET = process.env.AUTH_SECRET ?? 'local-development-secret-change-me'
export const ACCESS_TTL_SECONDS = 60 * 60
export const REFRESH_TTL_SECONDS = 60 * 60 * 24 * 30

export function createId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString('hex')}`
}

export async function hashPassword(password: string, salt = randomBytes(16).toString('hex')): Promise<{ hash: string; salt: string }> {
  const derived = await scrypt(password, salt, 64)
  return { hash: derived.toString('hex'), salt }
}

export async function verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
  const derived = await scrypt(password, salt, 64)
  const expected = Buffer.from(hash, 'hex')
  return expected.length === derived.length && timingSafeEqual(expected, derived)
}

function base64url(value: Buffer | string): string {
  return Buffer.from(value).toString('base64url')
}

export function createAccessToken(userId: string, now = Date.now()): string {
  const payload = base64url(JSON.stringify({
    sub: userId,
    jti: randomBytes(8).toString('hex'),
    exp: Math.floor(now / 1000) + ACCESS_TTL_SECONDS,
  }))
  const signature = createHmac('sha256', SECRET).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

export function readAccessToken(token: string, now = Date.now()): string | null {
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = createHmac('sha256', SECRET).update(payload).digest('base64url')
  if (expected.length !== signature.length) return null
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: string; exp?: number }
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp * 1000 < now) return null
    return parsed.sub
  } catch {
    return null
  }
}

export function createRefreshToken(): { token: string; hash: string; expiresAt: Date } {
  const token = randomBytes(32).toString('base64url')
  const hash = createHash('sha256').update(token).digest('hex')
  return { token, hash, expiresAt: new Date(Date.now() + REFRESH_TTL_SECONDS * 1000) }
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
