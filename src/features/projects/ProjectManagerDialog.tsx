import { useEffect, useRef, useState } from 'react'
import type { Project } from '../../schemas/project'
import type { ProjectTemplateSummary } from '../../persistence/types'
import type { BrandKitSummary } from '../../schemas/brand-kit'
import { CloudPanel } from '../cloud/CloudPanel'
import type { ProjectAssetInput, StoredProjectAsset } from '../../persistence/types'
import { STARTER_TEMPLATES, type StarterTemplate, type StarterTemplatePreview } from '../layouts/starter-templates'
import { Icon } from '../../app/Icon'
import { localProjectRepository } from './local-project-service'

function AssetLibraryCard({ asset, owner, onUse }: { asset: StoredProjectAsset; owner: string; onUse: (asset: ProjectAssetInput) => Promise<boolean> }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const next = URL.createObjectURL(asset.blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [asset.blob])
  return (
    <article className="asset-library-card">
      <div className="asset-library-preview">
        {asset.kind === 'audio' ? <Icon name="music" size={18} /> : url && asset.kind === 'video' ? <video src={url} muted preload="metadata" /> : url ? <img src={url} alt="" /> : null}
      </div>
      <div className="asset-library-copy"><strong>{asset.name || `${asset.kind[0]?.toUpperCase()}${asset.kind.slice(1)} ${asset.id.slice(-6)}`}</strong><span>{owner}</span><small>{asset.width} × {asset.height} · {new Date(asset.createdAt).toLocaleDateString()}</small></div>
      <button className="text-action" type="button" onClick={() => void onUse(asset)}>Use</button>
    </article>
  )
}

const previewDevices: Record<StarterTemplatePreview, readonly ('phone' | 'browser' | 'tablet' | 'laptop')[]> = {
  phone: ['phone'],
  'phone-pair': ['phone', 'phone'],
  browser: ['browser'],
  'browser-phone': ['browser', 'phone'],
  'phone-trio': ['phone', 'phone', 'phone'],
  tablet: ['tablet'],
  laptop: ['laptop'],
  'browser-offset': ['browser'],
}

function backgroundPreview(background: StarterTemplate['background']): string {
  if (background.type === 'linear') {
    const stops = background.stops.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`).join(', ')
    return `linear-gradient(${background.angle}deg, ${stops})`
  }
  if (background.type === 'radial') {
    const stops = background.stops.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`).join(', ')
    return `radial-gradient(circle ${Math.round(background.radius * 62)}% at ${Math.round(background.centerX * 100)}% ${Math.round(background.centerY * 100)}%, ${stops})`
  }
  return background.type === 'solid' ? background.color : '#edf2f3'
}

function StarterTemplateCard({
  template,
  disabled,
  onApply,
}: {
  template: StarterTemplate
  disabled: boolean
  onApply: () => void
}) {
  return (
    <article className="starter-template-card" role="listitem" data-template={template.id}>
      <div className={`starter-template-preview is-${template.preview} is-style-${template.frameStyle}`} style={{ background: backgroundPreview(template.background) }} aria-hidden="true">
        {previewDevices[template.preview].map((device, index) => (
          <span className={`starter-preview-device is-${device} position-${index + 1}`} key={`${device}-${index}`}>
            <span className="starter-preview-screen"><i /><i /><i /></span>
          </span>
        ))}
      </div>
      <div className="starter-template-card-footer">
        <strong>{template.name}</strong>
        <button className="text-action" type="button" aria-label={`Apply ${template.name} template`} disabled={disabled} onClick={onApply}>Apply</button>
      </div>
    </article>
  )
}

interface ProjectManagerDialogProps {
  open: boolean
  initialSection?: 'projects' | 'templates' | 'brand-kits' | 'assets' | 'cloud'
  projects: Project[]
  templates: ProjectTemplateSummary[]
  brandKits: BrandKitSummary[]
  activeProjectId: string
  busy: boolean
  error: string | null
  theme?: 'auto' | 'light' | 'dark'
  onThemeChange?: (theme: 'auto' | 'light' | 'dark') => void
  cloudExtraAsset?: ProjectAssetInput | null
  onCloudImport?: (project: import('../../schemas/project').Project, assets: ProjectAssetInput[]) => Promise<void>
  onClose: () => void
  onCreate: () => Promise<boolean>
  onOpen: (projectId: string) => Promise<boolean>
  onRename: (projectId: string, name: string) => Promise<boolean>
  onDuplicate: (projectId: string) => Promise<boolean>
  onDelete: (projectId: string) => Promise<boolean>
  onExportBundle: () => Promise<boolean>
  onImportBundle: (file: File) => Promise<boolean>
  onSaveTemplate: (name: string) => Promise<boolean>
  onUseTemplate: (templateId: string) => Promise<boolean>
  onApplyStarterTemplate: (templateId: string) => Promise<boolean>
  canApplyStarterTemplate: boolean
  onDeleteTemplate: (templateId: string) => Promise<boolean>
  onExportTemplate?: (templateId: string) => Promise<boolean>
  onImportTemplate?: (file: File) => Promise<boolean>
  onSaveBrandKit: (name: string) => Promise<boolean>
  onUseBrandKit: (brandKitId: string) => Promise<boolean>
  onDeleteBrandKit: (brandKitId: string) => Promise<boolean>
  onExportBrandKit?: (brandKitId: string) => Promise<boolean>
  onImportBrandKit?: (file: File) => Promise<boolean>
  onUseAsset?: (asset: ProjectAssetInput) => Promise<boolean>
  onBrowseAssetsUpload?: () => void
}

export function ProjectManagerDialog({
  open,
  initialSection = 'projects',
  projects,
  templates,
  brandKits,
  activeProjectId,
  busy,
  error,
  theme = 'auto',
  onThemeChange,
  cloudExtraAsset,
  onCloudImport,
  onClose,
  onCreate,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
  onExportBundle,
  onImportBundle,
  onSaveTemplate,
  onUseTemplate,
  onApplyStarterTemplate,
  canApplyStarterTemplate,
  onDeleteTemplate,
  onExportTemplate = async () => false,
  onImportTemplate = async () => false,
  onSaveBrandKit,
  onUseBrandKit,
  onDeleteBrandKit,
  onExportBrandKit = async () => false,
  onImportBrandKit = async () => false,
  onUseAsset,
  onBrowseAssetsUpload,
}: ProjectManagerDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const templateInputRef = useRef<HTMLInputElement>(null)
  const brandKitInputRef = useRef<HTMLInputElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [nameDraft, setNameDraft] = useState('')
  const [librarySection, setLibrarySection] = useState<'projects' | 'templates' | 'brand-kits' | 'assets' | 'cloud'>('projects')
  const [assetItems, setAssetItems] = useState<StoredProjectAsset[]>([])
  const [assetSearch, setAssetSearch] = useState('')
  const [templateName, setTemplateName] = useState('')
  const [templateSearch, setTemplateSearch] = useState('')
  const [brandKitName, setBrandKitName] = useState('')
  const [brandKitSearch, setBrandKitSearch] = useState('')
  const activeProject = projects.find((project) => project.id === activeProjectId)
  const assetProjectIds = projects.map((project) => project.id).join('\0')
  const visibleTemplates = templates.filter((template) => template.name.toLowerCase().includes(templateSearch.trim().toLowerCase()))
  const visibleStarterTemplates = STARTER_TEMPLATES.filter((template) => template.name.toLowerCase().includes(templateSearch.trim().toLowerCase()))
  const visibleBrandKits = brandKits.filter((brandKit) => brandKit.name.toLowerCase().includes(brandKitSearch.trim().toLowerCase()))

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (open) setLibrarySection(initialSection)
    if (!open && dialog.open) dialog.close()
  }, [initialSection, open])

  useEffect(() => {
    if (!open || librarySection !== 'assets') return
    let cancelled = false
    void Promise.all(projects.map((project) => localProjectRepository.listAssets(project.id)))
      .then((groups) => { if (!cancelled) setAssetItems(groups.flat().sort((a, b) => b.createdAt.localeCompare(a.createdAt))) })
      .catch(() => { if (!cancelled) setAssetItems([]) })
    return () => { cancelled = true }
  }, [assetProjectIds, librarySection, open])

  useEffect(() => {
    if (!open) {
      setEditingId(null)
      setNameDraft('')
      setLibrarySection('projects')
      setTemplateName('')
      setTemplateSearch('')
      setBrandKitName('')
      setBrandKitSearch('')
    }
  }, [open])

  const startRename = (project: Project) => {
    setEditingId(project.id)
    setNameDraft(project.name)
  }

  const saveRename = async (projectId: string) => {
    if (await onRename(projectId, nameDraft)) setEditingId(null)
  }

  return (
    <dialog
      ref={dialogRef}
      className="studio-dialog project-dialog"
      aria-labelledby="project-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div className="dialog-header">
        <div>
          <h2 id="project-dialog-title">{librarySection === 'projects' ? 'Projects' : librarySection === 'templates' ? 'Templates' : librarySection === 'brand-kits' ? 'Brand kits' : librarySection === 'assets' ? 'Assets' : 'Cloud'}</h2>
        </div>
        <button className="icon-button dialog-close" type="button" aria-label="Close projects" onClick={onClose} disabled={busy}>
          <Icon name="close" size={17} />
        </button>
      </div>

      <div className="project-library-tabs" aria-label="Local library">
        <button type="button" aria-pressed={librarySection === 'projects'} onClick={() => setLibrarySection('projects')}>Projects <span>{projects.length}</span></button>
        <button type="button" aria-pressed={librarySection === 'templates'} onClick={() => {
          setLibrarySection('templates')
          setTemplateName((current) => current || activeProject?.name || 'Untitled template')
        }}>Templates <span>{templates.length + STARTER_TEMPLATES.length}</span></button>
        <button type="button" aria-pressed={librarySection === 'brand-kits'} onClick={() => {
          setLibrarySection('brand-kits')
          setBrandKitName((current) => current || activeProject?.name || 'Untitled brand kit')
        }}>Brand kits <span>{brandKits.length}</span></button>
        <button type="button" aria-pressed={librarySection === 'assets'} onClick={() => setLibrarySection('assets')}>Assets <span>{assetItems.length}</span></button>
        <button type="button" aria-pressed={librarySection === 'cloud'} onClick={() => setLibrarySection('cloud')}>Cloud</button>
      </div>
      {onThemeChange && (
        <div className="theme-picker" role="group" aria-label="Appearance">
          {(['auto', 'light', 'dark'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={theme === option}
              onClick={() => onThemeChange(option)}
            >
              {option === 'auto' ? 'Auto' : option === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      )}
      {error && <p className="dialog-message is-error project-dialog-error" role="alert">{error}</p>}
      {librarySection === 'projects' ? <div className="project-list" aria-label="Local projects">
        {projects.length === 0 ? (
          <p className="project-empty">No saved projects yet. Create one to get started.</p>
        ) : projects.map((project) => {
          const isActive = project.id === activeProjectId
          const isEditing = editingId === project.id
          return (
            <article className={`project-row${isActive ? ' is-active' : ''}`} key={project.id}>
              <div className="project-row-main">
                {isEditing ? (
                  <label className="field project-name-edit">
                    <span className="visually-hidden">Project name</span>
                    <input
                      aria-label={`Rename ${project.name}`}
                      maxLength={80}
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.currentTarget.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void saveRename(project.id)
                        if (event.key === 'Escape') setEditingId(null)
                      }}
                      autoFocus
                    />
                  </label>
                ) : (
                  <strong className="project-row-name">{project.name}</strong>
                )}
                <span className="project-row-date">Updated {new Date(project.updatedAt).toLocaleDateString()}</span>
              </div>
              <div className="project-row-actions">
                {isEditing ? (
                  <>
                    <button className="text-action" type="button" disabled={busy} onClick={() => void saveRename(project.id)}>Save name</button>
                    <button className="text-action" type="button" disabled={busy} onClick={() => setEditingId(null)}>Cancel</button>
                  </>
                ) : (
                  <>
                    {!isActive && <button className="text-action" type="button" disabled={busy} onClick={() => void onOpen(project.id).then((ok) => { if (ok) onClose() })}>Open</button>}
                    {isActive && <span className="project-current">Current</span>}
                    <button className="icon-button small-action" type="button" aria-label={`Rename ${project.name}`} title="Rename" disabled={busy} onClick={() => startRename(project)}><Icon name="edit" size={14} /></button>
                    <button className="icon-button small-action" type="button" aria-label={`Duplicate ${project.name}`} title="Duplicate" disabled={busy} onClick={() => void onDuplicate(project.id).then((ok) => { if (ok) onClose() })}><Icon name="duplicate" size={14} /></button>
                    <button className="icon-button small-action danger-action" type="button" aria-label={`Delete ${project.name}`} title="Delete" disabled={busy} onClick={() => void onDelete(project.id)}><Icon name="trash" size={14} /></button>
                  </>
                )}
              </div>
            </article>
          )
        })}
      </div> : librarySection === 'templates' ? (
        <div className="template-library" role="region" aria-label="Local templates">
          <form className="template-create-row" onSubmit={(event) => {
            event.preventDefault()
            if (!busy && templateName.trim()) void onSaveTemplate(templateName).then((saved) => { if (saved) setTemplateName('') })
          }}>
            <input aria-label="Template name" maxLength={80} value={templateName} onChange={(event) => setTemplateName(event.currentTarget.value)} placeholder="Template name" disabled={busy} />
            <button className="button button-blue" type="submit" disabled={busy || !templateName.trim() || !activeProject}><Icon name="plus" size={14} /> Save template</button>
          </form>
          <input className="template-search" aria-label="Search templates" value={templateSearch} onChange={(event) => setTemplateSearch(event.currentTarget.value)} placeholder="Search templates" disabled={busy} />
          <div className="project-file-actions">
            <button className="button button-outline" type="button" disabled={busy} onClick={() => templateInputRef.current?.click()}><Icon name="upload" size={15} /> Import template</button>
          </div>
          <section className="starter-template-section" aria-labelledby="starter-templates-heading">
            <div className="starter-template-heading">
              <h3 id="starter-templates-heading">Starter templates</h3>
              <span>{visibleStarterTemplates.length} / {STARTER_TEMPLATES.length}</span>
            </div>
            <p className="starter-template-status" role="status">
              {canApplyStarterTemplate ? 'Ready for the selected screen' : 'Select an image or device layer to apply'}
            </p>
            <div className="starter-template-grid" role="list" aria-label="Built-in templates">
              {visibleStarterTemplates.length === 0 ? (
                <p className="project-empty">No starter templates match.</p>
              ) : visibleStarterTemplates.map((template) => (
                <StarterTemplateCard
                  key={template.id}
                  template={template}
                  disabled={busy || !canApplyStarterTemplate}
                  onApply={() => void onApplyStarterTemplate(template.id).then((ok) => { if (ok) onClose() })}
                />
              ))}
            </div>
          </section>
          <div className="starter-template-heading saved-template-heading">
            <h3>Your templates</h3>
            <span>{visibleTemplates.length}</span>
          </div>
          <div className="template-list" aria-label="Saved templates">
            {visibleTemplates.length === 0 ? (
              <p className="project-empty">{templates.length === 0 ? 'No saved templates.' : 'No templates match.'}</p>
            ) : visibleTemplates.map((template) => (
              <article className="project-row template-row" key={template.id}>
                <div className="project-row-main">
                  <strong className="project-row-name">{template.name}</strong>
                  <span className="project-row-date">{template.canvasWidth} × {template.canvasHeight} · {template.layerCount} {template.layerCount === 1 ? 'layer' : 'layers'}</span>
                </div>
                <div className="project-row-actions">
                  <button className="text-action" type="button" disabled={busy} onClick={() => void onUseTemplate(template.id).then((ok) => { if (ok) onClose() })}>Use template</button>
                  <button className="icon-button small-action" type="button" aria-label={`Export template ${template.name}`} title="Export template" disabled={busy} onClick={() => void onExportTemplate(template.id)}><Icon name="download" size={14} /></button>
                  <button className="icon-button small-action danger-action" type="button" aria-label={`Delete template ${template.name}`} title="Delete template" disabled={busy} onClick={() => void onDeleteTemplate(template.id)}><Icon name="trash" size={14} /></button>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : librarySection === 'brand-kits' ? (
        <div className="template-library brand-kit-library" role="region" aria-label="Local brand kits">
          <form className="template-create-row" onSubmit={(event) => {
            event.preventDefault()
            if (!busy && brandKitName.trim()) void onSaveBrandKit(brandKitName).then((saved) => { if (saved) setBrandKitName('') })
          }}>
            <input aria-label="Brand kit name" maxLength={80} value={brandKitName} onChange={(event) => setBrandKitName(event.currentTarget.value)} placeholder="Brand kit name" disabled={busy} />
            <button className="button button-blue" type="submit" disabled={busy || !brandKitName.trim() || !activeProject}><Icon name="plus" size={14} /> Save current style</button>
          </form>
          <input className="template-search" aria-label="Search brand kits" value={brandKitSearch} onChange={(event) => setBrandKitSearch(event.currentTarget.value)} placeholder="Search brand kits" disabled={busy} />
          <div className="project-file-actions">
            <button className="button button-outline" type="button" disabled={busy} onClick={() => brandKitInputRef.current?.click()}><Icon name="upload" size={15} /> Import brand kit</button>
          </div>
          <div className="template-list" aria-label="Saved brand kits">
            {visibleBrandKits.length === 0 ? (
              <p className="project-empty">{brandKits.length === 0 ? 'No saved brand kits.' : 'No brand kits match.'}</p>
            ) : visibleBrandKits.map((brandKit) => (
              <article className="project-row template-row brand-kit-row" key={brandKit.id}>
                <div className="project-row-main">
                  <strong className="project-row-name">{brandKit.name}</strong>
                  <div className="brand-kit-swatches" aria-label={`${brandKit.name} colors`}>
                    {Object.entries(brandKit.colors).map(([role, color]) => (
                      <span className="brand-kit-swatch" key={role} style={{ backgroundColor: color }} title={`${role}: ${color}`} aria-label={`${role} ${color}`} />
                    ))}
                  </div>
                  <span className="project-row-date brand-kit-font" style={{ fontFamily: brandKit.fontFamily }}>
                    {brandKit.fontFamily.split(',')[0]?.replaceAll('"', '')} · {brandKit.hasLogo ? 'Logo included' : 'No logo'}
                  </span>
                </div>
                <div className="project-row-actions">
                  <button className="text-action" type="button" disabled={busy} onClick={() => void onUseBrandKit(brandKit.id).then((ok) => { if (ok) onClose() })}>Apply</button>
                  <button className="icon-button small-action" type="button" aria-label={`Export brand kit ${brandKit.name}`} title="Export brand kit" disabled={busy} onClick={() => void onExportBrandKit(brandKit.id)}><Icon name="download" size={14} /></button>
                  <button className="icon-button small-action danger-action" type="button" aria-label={`Delete brand kit ${brandKit.name}`} title="Delete brand kit" disabled={busy} onClick={() => void onDeleteBrandKit(brandKit.id)}><Icon name="trash" size={14} /></button>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : librarySection === 'assets' ? (
        <section className="asset-library" aria-label="Local assets">
          <div className="asset-library-header">
            <input className="template-search" aria-label="Search assets" placeholder="Search assets" value={assetSearch} onChange={(event) => setAssetSearch(event.currentTarget.value)} />
            <button className="button button-blue" type="button" disabled={busy} onClick={onBrowseAssetsUpload}><Icon name="plus" size={14} /> Add media</button>
          </div>
          <div className="asset-library-list">
            {assetItems.filter((asset) => `${asset.name ?? ''} ${asset.kind} ${asset.id}`.toLowerCase().includes(assetSearch.trim().toLowerCase())).map((asset) => (
              <AssetLibraryCard key={`${asset.projectId}:${asset.id}`} asset={asset} owner={projects.find((project) => project.id === asset.projectId)?.name ?? 'Local project'} onUse={async (item) => {
                const ok = await onUseAsset?.(item) ?? false
                if (ok) onClose()
                return ok
              }} />
            ))}
            {assetItems.length === 0 && <p className="project-empty">No saved media yet.</p>}
          </div>
        </section>
      ) : (
        <CloudPanel
          onImport={onCloudImport ?? (async () => undefined)}
          getExtraAsset={() => cloudExtraAsset ?? null}
        />
      )}

      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".screenwell,.launchstudio,application/vnd.screenwell.project+json,application/vnd.launchstudio.project+json,application/json"
        aria-label="Import a Screenwell project file"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) void onImportBundle(file).then((ok) => { if (ok) onClose() })
          event.currentTarget.value = ''
        }}
      />

      <input
        ref={templateInputRef}
        className="visually-hidden"
        type="file"
        accept=".screenwell,.launchstudio,application/json"
        aria-label="Import a Screenwell template file"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) void onImportTemplate(file)
          event.currentTarget.value = ''
        }}
      />
      <input
        ref={brandKitInputRef}
        className="visually-hidden"
        type="file"
        accept=".screenwell-brandkit.json,.json,application/json"
        aria-label="Import a Screenwell brand kit file"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) void onImportBrandKit(file)
          event.currentTarget.value = ''
        }}
      />

      <div className="dialog-footer project-dialog-footer">
        {librarySection === 'projects' && <div className="project-file-actions">
          <button className="button button-outline" type="button" disabled={busy || !activeProject} onClick={() => void onExportBundle()}>
            <Icon name="download" size={15} /> Save a copy
          </button>
          <button className="button button-outline" type="button" disabled={busy} onClick={() => fileInputRef.current?.click()}>
            <Icon name="upload" size={15} /> Import file
          </button>
        </div>}
        <div className="project-primary-actions">
          <button className="button button-outline" type="button" onClick={onClose} disabled={busy}>Close</button>
          <button className="button button-blue" type="button" disabled={busy} onClick={() => void onCreate().then((ok) => { if (ok) onClose() })}>
            <Icon name="plus" size={15} /> New project
          </button>
        </div>
      </div>
      {busy && <p className="dialog-busy" role="status">Working with local project data…</p>}
    </dialog>
  )
}
