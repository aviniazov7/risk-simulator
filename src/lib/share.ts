import { formatPct, formatSignedPct } from './format'
import type { SimResult } from './montecarlo'

export type ShareStats = {
  winRatePct: number
  rewardRisk: number
  riskPct: number
  medianReturnPct: number
  expectedLosingStreak: number
  probDd10: number
  trades: number
  appUrl: string
}

export function buildShareText(stats: ShareStats): string {
  const lines = [
    '1% Risk Reality Check',
    '',
    `Win rate ${formatPct(stats.winRatePct, 0)} · R:R ${stats.rewardRisk.toFixed(2)} · Risk ${formatPct(stats.riskPct, 2)}`,
    `Median return after ${stats.trades} trades: ${formatSignedPct(stats.medianReturnPct, 1)}`,
    `Expected longest losing streak: ${stats.expectedLosingStreak.toFixed(1)}`,
    `Chance of a -10% drawdown: ${formatPct(stats.probDd10, 0)}`,
    '',
    'Built by @aviniazov7',
    stats.appUrl,
  ]
  return lines.join('\n')
}

export function shareStatsFromResult(
  result: SimResult,
  expectedLosingStreak: number,
  appUrl: string,
): ShareStats {
  return {
    winRatePct: result.params.winRatePct,
    rewardRisk: result.params.rewardRisk,
    riskPct: result.params.riskPct,
    medianReturnPct: result.medianReturnPct,
    expectedLosingStreak,
    probDd10: result.probDd10,
    trades: result.params.trades,
    appUrl,
  }
}

export function xIntentUrl(text: string): string {
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`
}
