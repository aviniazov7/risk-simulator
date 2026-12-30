import { describe, expect, it } from 'vitest'
import {
  alignStopToSide,
  alignTradeToSide,
  calculatePosition,
  recoveryPercent,
  targetFromRr,
} from '../src/lib/position'
import { expectancyR, runMonteCarlo, compareRiskLevels } from '../src/lib/montecarlo'
import {
  expectedLongestLosingStreak,
  probabilityOfLosingStreak,
} from '../src/lib/streaks'
import { buildShareText } from '../src/lib/share'

describe('position size', () => {
  it('sizes a long so a planned stop-out loses 1% of equity', () => {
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

  it('sizes a short so a planned stop-out loses 1% of equity', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 105,
      stopDistancePct: 5,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 2.5,
      side: 'short',
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.riskDollars).toBe(100)
    expect(result.units).toBe(20)
    expect(result.notional).toBe(2000)
    expect(result.targetPrice).toBe(87.5)
    expect(result.profitDollars).toBe(250)
    expect(result.side).toBe('short')
  })

  it('places a short reward:risk target below entry', () => {
    expect(targetFromRr(100, 150, 3, 'short')).toBe(-50)
    expect(targetFromRr(100, 105, 2, 'short')).toBe(90)
  })

  it('rejects a short reward:risk target at or below zero', () => {
    const belowZero = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 150,
      stopDistancePct: 50,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 3,
      side: 'short',
    })
    expect(belowZero.ok).toBe(false)
    if (belowZero.ok) return
    expect(belowZero.error).toMatch(/at or below \$0/)

    const atZero = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 150,
      stopDistancePct: 50,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 2,
      side: 'short',
    })
    expect(atZero.ok).toBe(false)
    if (atZero.ok) return
    expect(atZero.error).toMatch(/at or below \$0/)
  })

  it('accepts a short reward:risk target that stays above zero', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 150,
      stopDistancePct: 50,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 1.9,
      side: 'short',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.targetPrice).toBeCloseTo(5, 8)
  })

  it('rejects a short stop at or below entry', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 95,
      stopDistancePct: 5,
      targetMode: 'rr',
      targetPrice: 0,
      rewardRisk: 2,
      side: 'short',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/stop must sit above entry/)
  })

  it('rejects a manual short target at or below zero', () => {
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: 110,
      stopDistancePct: 10,
      targetMode: 'price',
      targetPrice: 0,
      rewardRisk: 2,
      side: 'short',
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/Target price must be greater than 0/)
  })

  it('mirrors a long stop onto the short side of entry', () => {
    expect(alignStopToSide(100, 95, 'short')).toBe(105)
    expect(alignStopToSide(100, 105, 'long')).toBe(95)
  })

  it('resets a mirrored stop that would land at or below zero', () => {
    const stop = alignStopToSide(100, 250, 'long')
    expect(stop).toBeGreaterThan(0)
    expect(stop).toBeLessThan(100)
  })

  it('leaves a side switch in a valid short state', () => {
    const aligned = alignTradeToSide({
      entry: 100,
      side: 'short',
      stopMode: 'price',
      stopPrice: 95,
      stopDistancePct: 5,
      targetMode: 'rr',
      targetPrice: 112.5,
      rewardRisk: 2.5,
    })
    expect(aligned.stopPrice).toBe(105)
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: aligned.stopPrice,
      stopDistancePct: aligned.stopDistancePct,
      targetMode: 'rr',
      targetPrice: aligned.targetPrice,
      rewardRisk: aligned.rewardRisk,
      side: 'short',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.targetPrice).toBeGreaterThan(0)
    expect(result.units).toBe(20)
  })

  it('clamps reward:risk on a short side switch when the mirrored target would be at or below zero', () => {
    const aligned = alignTradeToSide({
      entry: 100,
      side: 'short',
      stopMode: 'price',
      stopPrice: 60,
      stopDistancePct: 40,
      targetMode: 'rr',
      targetPrice: 220,
      rewardRisk: 3,
    })
    expect(aligned.stopPrice).toBe(140)
    expect(aligned.rewardRisk).toBeLessThan(2.5)
    const result = calculatePosition({
      balance: 10000,
      riskPct: 1,
      entry: 100,
      stopMode: 'price',
      stopPrice: aligned.stopPrice,
      stopDistancePct: aligned.stopDistancePct,
      targetMode: 'rr',
      targetPrice: aligned.targetPrice,
      rewardRisk: aligned.rewardRisk,
      side: 'short',
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.targetPrice).toBeGreaterThan(0)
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
