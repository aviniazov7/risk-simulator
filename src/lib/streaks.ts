/**
 * Losing-streak math for independent trades with a constant win rate.
 *
 * A loss streak of length k is a run of k consecutive losing trades.
 * Probabilities use an exact dynamic program over the current streak length.
 * Expected longest streak uses E[M] = Σ P(M ≥ k).
 */

export type StreakProbability = {
  length: number
  probability: number
}

export type StreakStats = {
  winRate: number
  lossRate: number
  trades: number
  expectedLongest: number
  probabilities: StreakProbability[]
}

const STREAK_LENGTHS = [4, 5, 6, 8, 10] as const

export function probabilityOfLosingStreak(
  lossRate: number,
  trades: number,
  streak: number,
): number {
  if (streak <= 0) return 1
  if (trades <= 0 || streak > trades) return 0
  if (lossRate <= 0) return 0
  if (lossRate >= 1) return 1

  const winRate = 1 - lossRate
  let dp = new Float64Array(streak)
  dp[0] = 1

  for (let i = 0; i < trades; i += 1) {
    const next = new Float64Array(streak)
    let survive = 0
    for (let j = 0; j < streak; j += 1) survive += dp[j]
    next[0] = survive * winRate
    for (let j = 1; j < streak; j += 1) {
      next[j] = dp[j - 1] * lossRate
    }
    dp = next
  }

  let noHit = 0
  for (let j = 0; j < streak; j += 1) noHit += dp[j]
  return Math.min(1, Math.max(0, 1 - noHit))
}

export function expectedLongestLosingStreak(
  winRate: number,
  trades: number,
): number {
  if (trades <= 0) return 0
  const lossRate = 1 - winRate
  if (lossRate <= 0) return 0
  if (lossRate >= 1) return trades

  let expected = 0
  for (let k = 1; k <= trades; k += 1) {
    const p = probabilityOfLosingStreak(lossRate, trades, k)
    if (p < 1e-12) break
    expected += p
  }
  return expected
}

export function losingStreakStats(
  winRatePct: number,
  trades: number,
): StreakStats {
  const winRate = Math.min(0.999, Math.max(0.001, winRatePct / 100))
  const n = Math.max(0, Math.floor(trades))
  const lossRate = 1 - winRate

  return {
    winRate,
    lossRate,
    trades: n,
    expectedLongest: expectedLongestLosingStreak(winRate, n),
    probabilities: STREAK_LENGTHS.map((length) => ({
      length,
      probability: probabilityOfLosingStreak(lossRate, n, length),
    })),
  }
}

/** Closed-form chance of k losses in a row on the next k trades. */
export function nextStreakProbability(lossRate: number, streak: number): number {
  if (streak <= 0) return 1
  if (lossRate <= 0) return 0
  if (lossRate >= 1) return 1
  return lossRate ** streak
}
