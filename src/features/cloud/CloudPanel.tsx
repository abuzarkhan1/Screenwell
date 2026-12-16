import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../app/Icon'
import { collectReferencedAssetIds } from '../../persistence/validation'
import type { ProjectAssetInput } from '../../persistence/types'
import type { Project } from '../../schemas/project'
import { toProjectAssetInputs } from '../projects/local-project-service'
import { useEditorStore } from '../../state/editor-store'
import { useProjectStore } from '../../state/project-store'
import {
  apiUrl,
  CloudError,
  deleteCloudAccount,
  getGoogleAuthClientId,
  getShareLink,
  listCloudProjects,
  listCloudShares,
  pullProject,
  pushProject,
  readSession,
  revokeShare,
  shareProject,
  signIn,
  signInWithGoogle,
  signOut,
  signUp,
  type CloudProjectSummary,
  type CloudShareSummary,
  type CloudSession,
} from '../../cloud/api'

interface GoogleCredentialResponse { credential?: string }
interface GoogleIdentityApi {
  initialize: (options: { client_id: string; callback: (response: GoogleCredentialResponse) => void }) => void
  renderButton: (target: HTMLElement, options: { type: 'standard'; theme: 'outline'; size: 'large'; text: 'continue_with'; shape: 'rectangular'; width: number }) => void
}
declare global { interface Window { google?: { accounts?: { id?: GoogleIdentityApi } } } }

interface CloudPanelProps {
  onImport: (project: Project, assets: ProjectAssetInput[]) => Promise<void>
  getExtraAsset?: () => ProjectAssetInput | null
}

function message(error: unknown): string {
  return error instanceof CloudError || error instanceof Error ? error.message : 'Something went wrong.'
}

export function CloudPanel({ onImport, getExtraAsset }: CloudPanelProps) {
  const project = useProjectStore((state) => state.project)
  const assets = useEditorStore((state) => state.assets)
  const [session, setSession] = useState<CloudSession | null>(() => readSession())
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [remote, setRemote] = useState<CloudProjectSummary[]>([])
  const [shared, setShared] = useState<CloudShareSummary[]>([])
  const [shareLink, setShareLink] = useState<string | null>(null)
  const googleButtonRef = useRef<HTMLDivElement>(null)
  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? ''
  const [googleAuthReady, setGoogleAuthReady] = useState(false)

  useEffect(() => {
    if (session || !googleClientId) {
      setGoogleAuthReady(false)
      return
    }
    let cancelled = false
    void getGoogleAuthClientId()
      .then((configuredClientId) => { if (!cancelled) setGoogleAuthReady(configuredClientId === googleClientId) })
      .catch(() => { if (!cancelled) setGoogleAuthReady(false) })
    return () => { cancelled = true }
  }, [googleClientId, session])

  useEffect(() => {
    const target = googleButtonRef.current
    if (session || !googleAuthReady || !googleClientId || !target) return
    let cancelled = false
    const initialise = () => {
      if (cancelled || !window.google?.accounts?.id || !target) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (!response.credential) return
          setBusy(true)
          setError(null)
          void signInWithGoogle(response.credential)
            .then((next) => { setSession(next); setStatus('Signed in with Google.') })
            .catch((caught: unknown) => setError(message(caught)))
            .finally(() => setBusy(false))
        },
      })
      window.google.accounts.id.renderButton(target, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', width: 280 })
    }
    let script = document.querySelector<HTMLScriptElement>('script[data-google-identity]')
    if (!script) {
      script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.dataset.googleIdentity = 'true'
      document.head.appendChild(script)
    }
    if (window.google?.accounts?.id) initialise()
    else script.addEventListener('load', initialise, { once: true })
    return () => { cancelled = true; script?.removeEventListener('load', initialise) }
  }, [googleAuthReady, googleClientId, session])

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void Promise.all([listCloudProjects(), listCloudShares()])
      .then(([projects, shares]) => { if (!cancelled) { setRemote(projects); setShared(shares) } })
      .catch(() => { if (!cancelled) { setRemote([]); setShared([]) } })
    return () => { cancelled = true }
  }, [session])

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      await task()
    } catch (caught) {
      setError(message(caught))
    } finally {
      setBusy(false)
    }
  }

  const authenticate = (mode: 'in' | 'up') => run(async () => {
    const next = mode === 'in' ? await signIn(email.trim(), password) : await signUp(email.trim(), password)
    setSession(next)
    setPassword('')
    setStatus(mode === 'in' ? 'Signed in.' : 'Account created.')
  })

  if (!session) {
    return (
      <div className="cloud-panel" aria-label="Cloud">
        <p className="cloud-endpoint">
          <Icon name="layers" size={14} /> {apiUrl()}
        </p>
        <label className="cloud-field">
          <span>Email</span>
          <input
            aria-label="Cloud email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
          />
        </label>
        <label className="cloud-field">
          <span>Password</span>
          <input
            aria-label="Cloud password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
        </label>
        <div className="cloud-actions">
          <button className="cloud-primary" type="button" disabled={busy || !email || !password} onClick={() => authenticate('in')}>
            Sign in
          </button>
          <button className="cloud-secondary" type="button" disabled={busy || !email || !password} onClick={() => authenticate('up')}>
            Create account
          </button>
        </div>
        {googleAuthReady && <div className="google-auth-choice" ref={googleButtonRef} aria-label="Continue with Google" />}
        {status && <p className="cloud-note" role="status">{status}</p>}
        {error && <p className="cloud-note is-error" role="alert">{error}</p>}
      </div>
    )
  }

  return (
    <div className="cloud-panel" aria-label="Cloud">
      <div className="cloud-account">
        <span className="cloud-account-email">{session.email}</span>
      </div>
      <div className="cloud-actions">
        <button
          className="cloud-primary"
          type="button"
          disabled={busy}
          onClick={() => run(async () => {
            const extra = getExtraAsset?.() ?? null
            await pushProject(project, extra ? [...toProjectAssetInputs(assets), extra] : toProjectAssetInputs(assets))
            setRemote(await listCloudProjects())
            setShared(await listCloudShares())
            setStatus('Saved to the cloud.')
          })}
        >
          <Icon name="upload" size={14} /> Save to cloud
        </button>
        <button
          className="cloud-secondary"
          type="button"
          disabled={busy}
          onClick={() => run(async () => {
            const ids = [...collectReferencedAssetIds(project)]
            const pulled = await pullProject(project.id, ids)
            await onImport(pulled.project, pulled.assets)
            const missing = ids.length - pulled.assets.length
            setStatus(missing > 0
              ? `Pulled the cloud copy with ${missing} file(s) missing on the server.`
              : 'Pulled the latest cloud copy.')
          })}
        >
          <Icon name="download" size={14} /> Pull latest
        </button>
        <button
          className="cloud-secondary"
          type="button"
          disabled={busy}
          onClick={() => run(async () => {
            const share = await shareProject(project.id)
            setShareLink(share.link)
            setShared(await listCloudShares())
            try {
              await navigator.clipboard.writeText(share.link)
              setStatus('Share link copied.')
            } catch {
              setStatus('Link ready to copy below.')
            }
          })}
        >
          <Icon name="duplicate" size={14} /> Copy share link
        </button>
        <button className="cloud-secondary" type="button" disabled={busy} onClick={() => run(async () => {
          await signOut()
          setSession(null)
          setRemote([])
          setShared([])
          setStatus('Signed out.')
        })}>
          Sign out
        </button>
        <button className="cloud-secondary" type="button" disabled={busy} onClick={() => {
          if (!window.confirm('Delete your cloud account, projects and share links? This cannot be undone.')) return
          void run(async () => {
            await deleteCloudAccount()
            await signOut()
            setSession(null)
            setRemote([])
            setShared([])
            setShareLink(null)
            setStatus('Account deleted.')
          })
        }}>
          Delete account
        </button>
      </div>
      {remote.length > 0 && (
        <ul className="cloud-projects" aria-label="Cloud projects">
          {remote.slice(0, 6).map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}
        </ul>
      )}
      <section className="cloud-shared-section" aria-labelledby="cloud-shared-heading">
        <div className="cloud-collection-heading"><h3 id="cloud-shared-heading">Shared links</h3><span>{shared.length}</span></div>
        {shared.length === 0 ? <p className="cloud-note">No shared links.</p> : (
          <ul className="cloud-shared-list">
            {shared.map((item) => (
              <li key={item.token}>
                <span>
                  <b>{item.name}</b>
                  <small>
                    {item.expiresAt
                      ? `Expires ${new Date(item.expiresAt).toLocaleDateString()}`
                      : new Date(item.updatedAt).toLocaleDateString()}
                  </small>
                </span>
                <button type="button" className="text-action" aria-label={`Copy share link for ${item.name}`} onClick={() => {
                  const link = getShareLink(item.token)
                  setShareLink(link)
                  void navigator.clipboard.writeText(link).then(() => setStatus('Share link copied.')).catch(() => setStatus('Link ready to copy below.'))
                }}>Copy</button>
                <button type="button" className="text-action" aria-label={`Revoke share link for ${item.name}`} disabled={busy} onClick={() => void run(async () => {
                  await revokeShare(item.token)
                  setShared(await listCloudShares())
                  setStatus('Share link revoked.')
                })}>Revoke</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {shareLink && (
        <label className="cloud-field">
          <span>Share link</span>
          <input aria-label="Share link" readOnly value={shareLink} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
      {status && <p className="cloud-note" role="status">{status}</p>}
      {error && <p className="cloud-note is-error" role="alert">{error}</p>}
    </div>
  )
}
