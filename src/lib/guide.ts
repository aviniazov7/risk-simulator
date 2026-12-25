const STORAGE_KEY = 'risk-simulator-guide'

export function hasSeenGuide(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'done'
  } catch {
    return false
  }
}

export function markGuideSeen(): void {
  try {
    localStorage.setItem(STORAGE_KEY, 'done')
  } catch {
    // The guide can still be closed for this visit.
  }
}
