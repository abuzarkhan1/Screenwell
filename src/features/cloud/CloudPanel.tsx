import { useEffect, useState } from 'react'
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
  listCloudProjects,
  pullProject,
  pushProject,
  readSession,
  shareProject,
  signIn,
  signOut,
  signUp,
  type CloudProjectSummary,
  type CloudSession,
} from '../../cloud/api'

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
  const [shareLink, setShareLink] = useState<string | null>(null)

  useEffect(() => {
    if (!session) return
    let cancelled = false
    void listCloudProjects()
      .then((projects) => { if (!cancelled) setRemote(projects) })
      .catch(() => { if (!cancelled) setRemote([]) })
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
            const link = await shareProject(project.id)
            setShareLink(link)
            try {
              await navigator.clipboard.writeText(link)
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
          setStatus('Signed out.')
        })}>
          Sign out
        </button>
      </div>
      {remote.length > 0 && (
        <ul className="cloud-projects" aria-label="Cloud projects">
          {remote.slice(0, 6).map((item) => (
            <li key={item.id}>{item.name}</li>
          ))}
        </ul>
      )}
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
