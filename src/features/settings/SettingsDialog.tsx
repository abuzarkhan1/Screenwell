import { useEffect, useRef } from 'react'
import { Icon } from '../../app/Icon'
import { APP_VERSION, APP_BUILD } from '../../app/version'
import { DEVICE_REGISTRY, type DeviceId } from '../../rendering/devices/device-registry'
import type { ThemePreference } from '../../app/theme'

interface SettingsDialogProps {
  open: boolean
  onClose: () => void
  theme: ThemePreference
  onThemeChange: (theme: ThemePreference) => void
  performanceMode: boolean
  onPerformanceChange: (value: boolean) => void
  defaultDevice: DeviceId | 'none'
  onDefaultDeviceChange: (device: DeviceId | 'none') => void
}

const THEMES: { id: ThemePreference; label: string; icon: 'sun' | 'moon' | 'sliders' }[] = [
  { id: 'light', label: 'Light', icon: 'sun' },
  { id: 'dark', label: 'Dark', icon: 'moon' },
  { id: 'auto', label: 'System', icon: 'sliders' },
]

/**
 * Settings holds the three choices that change every session: appearance, performance and the
 * device new screenshots arrive in. Everything else is a per-project decision (G151–G153, G169).
 */
export function SettingsDialog({
  open,
  onClose,
  theme,
  onThemeChange,
  performanceMode,
  onPerformanceChange,
  defaultDevice,
  onDefaultDeviceChange,
}: SettingsDialogProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  if (!open) return null

  const devices = Object.values(DEVICE_REGISTRY).filter(
    (device) => device.catalogVisible !== false || device.id === defaultDevice,
  )

  return (
    <div
      className="modal-scrim settings-scrim"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
      >
        <header className="settings-head">
          <h2>Settings</h2>
          <button
            ref={closeRef}
            className="settings-close"
            type="button"
            aria-label="Close settings"
            onClick={onClose}
          >
            <Icon name="close" size={14} />
          </button>
        </header>

        <div className="settings-group" role="group" aria-label="Appearance">
          <h3>Appearance</h3>
          <div className="settings-choice">
            {THEMES.map((option) => (
              <button
                key={option.id}
                className={`settings-choice-item${theme === option.id ? ' is-active' : ''}`}
                type="button"
                aria-pressed={theme === option.id}
                onClick={() => onThemeChange(option.id)}
              >
                <Icon name={option.icon} size={15} />
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-group">
          <h3>Performance</h3>
          <label className="settings-switch">
            <input
              type="checkbox"
              checked={performanceMode}
              onChange={(event) => onPerformanceChange(event.currentTarget.checked)}
            />
            <span>Performance mode</span>
            <small>Parks grain, vignette and selection handles</small>
          </label>
        </div>

        <div className="settings-group">
          <h3>New screenshots</h3>
          <label className="settings-field">
            <span>Device</span>
            <select
              aria-label="Default device for new screenshots"
              value={defaultDevice}
              onChange={(event) =>
                onDefaultDeviceChange(event.currentTarget.value as DeviceId | 'none')
              }
            >
              <option value="none">Media, no frame</option>
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="settings-group settings-about">
          <h3>About</h3>
          <p>
            Screenwell <span>{APP_VERSION}</span>
            <span className="settings-build">{APP_BUILD}</span>
          </p>
          <p>
            Local-first. Your projects, media and templates live in this browser only.
          </p>
          <nav className="settings-links" aria-label="Help and feedback">
            <a href="https://github.com/abuzarkhan1/Screenwell/issues" target="_blank" rel="noreferrer">Feedback</a>
            <a href="https://github.com/abuzarkhan1/Screenwell#readme" target="_blank" rel="noreferrer">Help</a>
            <a href="/privacy.html" target="_blank" rel="noreferrer">Privacy</a>
            <a href="/terms.html" target="_blank" rel="noreferrer">Terms</a>
          </nav>
          <button
            className="settings-diagnostics"
            type="button"
            onClick={() => {
              const report = [
                `Screenwell ${APP_VERSION} (${APP_BUILD})`,
                typeof navigator === "undefined" ? "" : navigator.userAgent,
                typeof window === "undefined" ? "" : `${window.innerWidth}×${window.innerHeight}`,
              ].join("\n");
              void navigator.clipboard?.writeText(report);
            }}
          >
            Copy diagnostics
          </button>
        </div>
      </section>
    </div>
  )
}
