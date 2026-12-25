import { describe, expect, it } from 'vitest'
import { calculatePosition, recoveryPercent } from '../src/lib/position'
import { expectancyR, runMonteCarlo, compareRiskLevels } from '../src/lib/montecarlo'
import {
  expectedLongestLosingStreak,
  probabilityOfLosingStreak,
} from '../src/lib/streaks'
import { buildShareText } from '../src/lib/share'

describe('position size', () => {
  it('sizes a long so a stop-out loses exactly 1% of equity', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 95,
      stopDistancePct: 5,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 2.5,
      side: 'long',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.riskDollars).toBe(100)
    expect(result.units).toBe(20)
    expect(result.notional).toBe(2000)
    expect(result.leverage).toBe(0.2)
    expect(result.profitDollars).toBe(250)
    expect(result.breakevenWinRate).toBeCloseTo(100 / 3.5, 6)
  })

  it('rejects a long stop above entry', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 105,
      stopDistancePct: 5,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 2,
      side: 'long',
    })
    expect(result.ok).toBe(false)
  })
})

describe('expectancy and recovery', () => {
  it('computes expectancy in R after fees', () => {
    expect(expectancyR(45, 2.5, 0.05)).toBeCloseTo(0.525, 8)
  })

  it('computes the gain required to recover a drawdown', () => {
    expect(recoveryPercent(10)).toBeCloseTo(11.111111, 5)
    expect(recoveryPercent(50)).toBe(100)
  })
})

describe('losing streaks', () => {
  it('gives a higher hit probability for shorter streaks', () => {
    const four = probabilityOfLosingStreak(0.55, 100, 4)
    const ten = probabilityOfLosingStreak(0.55, 100, 10)
    expect(four).toBeGreaterThan(ten)
    expect(four).toBeGreaterThan(0.9)
    expect(ten).toBeGreaterThan(0)
    expect(ten).toBeLessThan(1)
  })

  it('expects a longer losing streak as the sample grows', () => {
    const short = expectedLongestLosingStreak(0.45, 20)
    const long = expectedLongestLosingStreak(0.45, 100)
    expect(long).toBeGreaterThan(short)
    expect(long).toBeGreaterThan(5)
  })
})

describe('monte carlo', () => {
  it('is deterministic for a fixed seed', () => {
    const params = {
      startBalance: 10000,
      riskPct: 1,
      winRatePct: 45,
      rewardRisk: 2.5,
      trades: 40,
      feeR: 0.05,
      seed: 42,
      runs: 200,
    }
    const a = runMonteCarlo(params)
    const b = runMonteCarlo(params)
    expect(a.medianFinal).toBe(b.medianFinal)
    expect(a.probDd10).toBe(b.probDd10)
  })

  it('shows deeper drawdowns at 5% risk than at 1%', () => {
    const rows = compareRiskLevels({
      startBalance: 10000,
      winRatePct: 45,
      rewardRisk: 2.5,
      trades: 80,
      feeR: 0.05,
      seed: 7,
      runs: 300,
    })
    expect(rows[2].p95MaxDdPct).toBeGreaterThan(rows[0].p95MaxDdPct)
    expect(rows[2].probDd10).toBeGreaterThan(rows[0].probDd10)
  })
})

describe('share text', () => {
  it('credits the author and includes the live stats', () => {
    const text = buildShareText({
      winRatePct: 45,
      rewardRisk: 2.5,
      riskPct: 1,
      medianReturnPct: 38.2,
      expectedLosingStreak: 7.1,
      probDd10: 41,
      trades: 100,
      appUrl: 'https://example.test',
    })
    expect(text).toContain('@aviniazov7')
    expect(text).toContain('https://example.test')
    expect(text).toContain('45%')
  })
})
