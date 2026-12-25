import { mulberry32 } from './rng'

export const MONTE_CARLO_RUNS = 1000
export const SAMPLE_PATHS = 25

export type SimParams = {
  startBalance: number
  riskPct: number
  winRatePct: number
  rewardRisk: number
  trades: number
  feeR: number
  seed: number
  runs?: number
}

export type PathStats = {
  finalBalance: number
  maxDrawdownPct: number
  path: Float64Array
}

export type SimResult = {
  params: SimParams
  runs: number
  expectancyR: number
  expectancyUsd: number
  medianFinal: number
  medianReturnPct: number
  p10Final: number
  p90Final: number
  medianMaxDdPct: number
  p95MaxDdPct: number
  probDd10: number
  probRuin50: number
  medianPath: number[]
  p10Path: number[]
  p90Path: number[]
  samplePaths: number[][]
}

export function expectancyR(
  winRatePct: number,
  rewardRisk: number,
  feeR: number,
): number {
  const p = winRatePct / 100
  return p * rewardRisk - (1 - p) - feeR
}

export function percentile(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length
  if (n === 0) return Number.NaN
  if (n === 1) return sorted[0]
  const idx = (n - 1) * p
  const lo = Math.floor(idx)
  const hi = Math.ceil(idx)
  if (lo === hi) return sorted[lo]
  const weight = idx - lo
  return sorted[lo] * (1 - weight) + sorted[hi] * weight
}

function sortedCopy(values: number[]): number[] {
  return values.slice().sort((a, b) => a - b)
}

export function generateOutcomes(
  trades: number,
  winRatePct: number,
  runs: number,
  seed: number,
): Uint8Array[] {
  const rand = mulberry32(seed)
  const p = winRatePct / 100
  const outcomes: Uint8Array[] = []
  for (let r = 0; r < runs; r += 1) {
    const row = new Uint8Array(trades)
    for (let t = 0; t < trades; t += 1) {
      row[t] = rand() < p ? 1 : 0
    }
    outcomes.push(row)
  }
  return outcomes
}

export function simulatePath(
  outcomes: Uint8Array,
  startBalance: number,
  riskPct: number,
  rewardRisk: number,
  feeR: number,
): PathStats {
  const trades = outcomes.length
  const path = new Float64Array(trades + 1)
  path[0] = startBalance

  let equity = startBalance
  let peak = startBalance
  let maxDd = 0
  const riskFrac = riskPct / 100

  for (let t = 0; t < trades; t += 1) {
    if (equity <= 0) {
      path[t + 1] = 0
      continue
    }
    const riskDollars = equity * riskFrac
    const fee = feeR * riskDollars
    if (outcomes[t] === 1) {
      equity += rewardRisk * riskDollars - fee
    } else {
      equity -= riskDollars + fee
    }
    if (equity < 0) equity = 0
    path[t + 1] = equity
    if (equity > peak) peak = equity
    if (peak > 0) {
      const dd = (peak - equity) / peak
      if (dd > maxDd) maxDd = dd
    }
  }

  return {
    finalBalance: equity,
    maxDrawdownPct: maxDd * 100,
    path,
  }
}

function columnPercentiles(
  paths: Float64Array[],
  trades: number,
): { p10: number[]; median: number[]; p90: number[] } {
  const p10: number[] = []
  const median: number[] = []
  const p90: number[] = []
  const col = new Array<number>(paths.length)

  for (let t = 0; t <= trades; t += 1) {
    for (let i = 0; i < paths.length; i += 1) col[i] = paths[i][t]
    col.sort((a, b) => a - b)
    p10.push(percentile(col, 0.1))
    median.push(percentile(col, 0.5))
    p90.push(percentile(col, 0.9))
  }

  return { p10, median, p90 }
}

export function runMonteCarlo(
  params: SimParams,
  sharedOutcomes?: Uint8Array[],
): SimResult {
  const runs = params.runs ?? MONTE_CARLO_RUNS
  const trades = Math.max(1, Math.floor(params.trades))
  const outcomes =
    sharedOutcomes ??
    generateOutcomes(trades, params.winRatePct, runs, params.seed)

  const paths: Float64Array[] = []
  const finals: number[] = []
  const drawdowns: number[] = []
  let hitDd10 = 0
  let hitRuin = 0

  for (let i = 0; i < outcomes.length; i += 1) {
    const stats = simulatePath(
      outcomes[i],
      params.startBalance,
      params.riskPct,
      params.rewardRisk,
      params.feeR,
    )
    paths.push(stats.path)
    finals.push(stats.finalBalance)
    drawdowns.push(stats.maxDrawdownPct)
    if (stats.maxDrawdownPct >= 10) hitDd10 += 1
    if (stats.maxDrawdownPct >= 50) hitRuin += 1
  }

  const finalsSorted = sortedCopy(finals)
  const ddSorted = sortedCopy(drawdowns)
  const bands = columnPercentiles(paths, trades)

  const sampleCount = Math.min(SAMPLE_PATHS, paths.length)
  const samplePaths: number[][] = []
  const step = paths.length / sampleCount
  for (let i = 0; i < sampleCount; i += 1) {
    const idx = Math.min(paths.length - 1, Math.floor(i * step))
    samplePaths.push(Array.from(paths[idx]))
  }

  const expR = expectancyR(params.winRatePct, params.rewardRisk, params.feeR)
  const medianFinal = percentile(finalsSorted, 0.5)

  return {
    params: { ...params, trades, runs },
    runs: outcomes.length,
    expectancyR: expR,
    expectancyUsd: expR * params.startBalance * (params.riskPct / 100),
    medianFinal,
    medianReturnPct: ((medianFinal - params.startBalance) / params.startBalance) * 100,
    p10Final: percentile(finalsSorted, 0.1),
    p90Final: percentile(finalsSorted, 0.9),
    medianMaxDdPct: percentile(ddSorted, 0.5),
    p95MaxDdPct: percentile(ddSorted, 0.95),
    probDd10: (hitDd10 / outcomes.length) * 100,
    probRuin50: (hitRuin / outcomes.length) * 100,
    medianPath: bands.median,
    p10Path: bands.p10,
    p90Path: bands.p90,
    samplePaths,
  }
}

export type RiskComparisonRow = {
  riskPct: number
  medianReturnPct: number
  p95MaxDdPct: number
  recoveryPct: number
  probDd10: number
  medianFinal: number
}

export function compareRiskLevels(
  base: Omit<SimParams, 'riskPct'>,
  levels: number[] = [1, 2, 5],
): RiskComparisonRow[] {
  const trades = Math.max(1, Math.floor(base.trades))
  const outcomes = generateOutcomes(trades, base.winRatePct, base.runs ?? MONTE_CARLO_RUNS, base.seed)

  return levels.map((riskPct) => {
    const result = runMonteCarlo({ ...base, riskPct, trades }, outcomes)
    const dd = result.p95MaxDdPct
    const recovery = dd >= 100 ? Number.POSITIVE_INFINITY : (dd / (100 - dd)) * 100
    return {
      riskPct,
      medianReturnPct: result.medianReturnPct,
      p95MaxDdPct: dd,
      recoveryPct: recovery,
      probDd10: result.probDd10,
      medianFinal: result.medianFinal,
    }
  })
}
