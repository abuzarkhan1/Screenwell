const THEME_STORAGE_KEY = 'screenwell.theme'
const LEGACY_THEME_STORAGE_KEY = 'launch-studio.theme'

export type ThemePreference = 'auto' | 'light' | 'dark'

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
      ?? window.localStorage.getItem(LEGACY_THEME_STORAGE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'auto'
  } catch {
    return 'auto'
  }
}

export function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'auto') {
    delete root.dataset.theme
  } else {
    root.dataset.theme = preference
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference)
  } catch {
    // Storage may be unavailable; the choice then lasts for this session.
  }
}
/**
 * `auto` means the operating system decides. The tinted-context rule in `styles.css` shares the
 * same resolution so DOM chrome and the canvas agree on which theme is active.
 */
export function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference !== 'auto') return preference
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}
