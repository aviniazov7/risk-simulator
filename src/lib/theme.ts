export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'risk-simulator-theme'

export function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'dark' || stored === 'light') return stored
  } catch {
    // Ignore private-mode storage failures and stay on the default.
  }
  return 'light'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#F5F5F7')
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Theme still applies for this session.
  }
}
