export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function parseNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, '')
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

export function formatUsd(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  const fraction = abs >= 1000 ? Math.min(digits, 2) : digits
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }).format(value)
}

export function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  if (abs >= 1_000_000) {
    return `${value < 0 ? '-' : ''}$${(abs / 1_000_000).toFixed(2)}M`
  }
  if (abs >= 10_000) {
    return `${value < 0 ? '-' : ''}$${(abs / 1000).toFixed(1)}k`
  }
  return formatUsd(value, abs >= 100 ? 0 : 2)
}

export function compoundedLossPct(riskPct: number, losses: number): number {
  const keep = 1 - riskPct / 100
  if (losses <= 0) return 0
  if (keep <= 0) return 100
  return (1 - keep ** losses) * 100
}

export function formatPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toFixed(digits)}%`
}

export function formatSignedPct(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}%`
}

export function formatR(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(digits)}R`
}

export function formatNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatUnits(value: number, mode: string): string {
  if (!Number.isFinite(value)) return '—'
  const abs = Math.abs(value)
  let digits = 4
  if (mode === 'crypto') digits = abs >= 1 ? 4 : 6
  else if (mode === 'gold') digits = 3
  else if (mode === 'stocks') digits = abs >= 100 ? 2 : 4
  else digits = abs >= 100 ? 2 : 4
  return formatNumber(value, digits)
}

export function formatLeverage(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toFixed(2)}x`
}
