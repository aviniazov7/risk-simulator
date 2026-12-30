export type MarketMode = 'crypto' | 'gold' | 'stocks' | 'custom'
export type Side = 'long' | 'short'
export type StopMode = 'price' | 'distance'
export type TargetMode = 'price' | 'rr'

export type ModePreset = {
  id: MarketMode
  label: string
  unit: string
  unitPlural: string
  entry: number
  stop: number
  hint: string
}

export const MODE_PRESETS: Record<MarketMode, ModePreset> = {
  crypto: {
    id: 'crypto',
    label: 'Crypto',
    unit: 'coin',
    unitPlural: 'coins',
    entry: 95000,
    stop: 93100,
    hint: 'BTC-style pricing. Size is in coins, including fractions.',
  },
  gold: {
    id: 'gold',
    label: 'Gold',
    unit: 'oz',
    unitPlural: 'oz',
    entry: 2650,
    stop: 2623.5,
    hint: 'Spot gold quoted per troy ounce.',
  },
  stocks: {
    id: 'stocks',
    label: 'Stocks',
    unit: 'share',
    unitPlural: 'shares',
    entry: 185,
    stop: 179.45,
    hint: 'Share count can be fractional if your broker allows it.',
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    unit: 'unit',
    unitPlural: 'units',
    entry: 100,
    stop: 97,
    hint: 'Any market. Enter prices in the same units.',
  },
}

export type PositionInput = {
  balance: number
  riskPct: number
  entry: number
  stopMode: StopMode
  stopPrice: number
  stopDistancePct: number
  targetMode: TargetMode
  targetPrice: number
  rewardRisk: number
  side: Side
}

export type PositionResult = {
  ok: true
  riskDollars: number
  stopPrice: number
  stopDistance: number
  stopDistancePct: number
  targetPrice: number
  rewardRisk: number
  units: number
  notional: number
  leverage: number
  profitDollars: number
  profitR: number
  breakevenWinRate: number
  side: Side
}

export type PositionError = {
  ok: false
  error: string
}

export function stopFromDistance(
  entry: number,
  distancePct: number,
  side: Side,
): number {
  const distance = entry * (distancePct / 100)
  return side === 'long' ? entry - distance : entry + distance
}

export function targetFromRr(
  entry: number,
  stopPrice: number,
  rewardRisk: number,
  side: Side,
): number {
  const risk = Math.abs(entry - stopPrice)
  return side === 'long' ? entry + risk * rewardRisk : entry - risk * rewardRisk
}

export function mirrorPrice(entry: number, price: number): number {
  return entry * 2 - price
}

function stopFitsSide(entry: number, stopPrice: number, side: Side): boolean {
  return stopPrice > 0 && (side === 'long' ? stopPrice < entry : stopPrice > entry)
}

function targetFitsSide(entry: number, targetPrice: number, side: Side): boolean {
  return targetPrice > 0 && (side === 'long' ? targetPrice > entry : targetPrice < entry)
}

export function alignStopToSide(entry: number, stopPrice: number, side: Side): number {
  if (!(entry > 0)) return stopPrice
  if (stopFitsSide(entry, stopPrice, side)) return stopPrice

  const mirrored = mirrorPrice(entry, stopPrice)
  if (stopFitsSide(entry, mirrored, side)) return mirrored

  const rawDistance = Math.abs(entry - stopPrice)
  const distance = rawDistance > 0 ? Math.min(rawDistance, entry * 0.99) : entry * 0.02
  return side === 'long' ? entry - distance : entry + distance
}

export function alignTargetToSide(entry: number, targetPrice: number, side: Side): number {
  if (!(entry > 0)) return targetPrice
  if (targetFitsSide(entry, targetPrice, side)) return targetPrice

  const mirrored = mirrorPrice(entry, targetPrice)
  if (targetFitsSide(entry, mirrored, side)) return mirrored

  const rawDistance = Math.abs(targetPrice - entry)
  const distance = rawDistance > 0 ? rawDistance : entry * 0.05
  if (side === 'long') return entry + distance

  const shortTarget = entry - Math.min(distance, entry * 0.99)
  return shortTarget > 0 ? shortTarget : entry * 0.5
}

export function maxShortRewardRisk(entry: number, stopPrice: number): number {
  const distance = Math.abs(entry - stopPrice)
  if (!(entry > 0) || !(distance > 0)) return 0
  return entry / distance
}

function clampShortRewardRisk(entry: number, stopPrice: number, rewardRisk: number): number {
  const maxExclusive = maxShortRewardRisk(entry, stopPrice)
  if (rewardRisk > 0 && rewardRisk < maxExclusive) return rewardRisk
  const stepped = Math.floor((maxExclusive - 1e-9) * 10) / 10
  return stepped >= 0.5 ? stepped : rewardRisk
}

export type SideAlignedTrade = {
  stopPrice: number
  stopDistancePct: number
  rewardRisk: number
  targetPrice: number
}

export function alignTradeToSide(input: {
  entry: number
  side: Side
  stopMode: StopMode
  stopPrice: number
  stopDistancePct: number
  targetMode: TargetMode
  targetPrice: number
  rewardRisk: number
}): SideAlignedTrade {
  const { entry, side } = input
  let stopPrice =
    input.stopMode === 'distance'
      ? stopFromDistance(entry, input.stopDistancePct, side)
      : alignStopToSide(entry, input.stopPrice, side)
  let rewardRisk = input.rewardRisk

  if (side === 'short' && input.targetMode === 'rr') {
    rewardRisk = clampShortRewardRisk(entry, stopPrice, rewardRisk)
    if (!(rewardRisk < maxShortRewardRisk(entry, stopPrice))) {
      const safeDistance = entry / Math.max(rewardRisk, 0.5) * 0.9
      stopPrice = entry + safeDistance
      rewardRisk = clampShortRewardRisk(entry, stopPrice, rewardRisk)
    }
  }

  const stopDistancePct = entry > 0 ? (Math.abs(entry - stopPrice) / entry) * 100 : input.stopDistancePct
  const targetPrice =
    input.targetMode === 'rr'
      ? targetFromRr(entry, stopPrice, rewardRisk, side)
      : alignTargetToSide(entry, input.targetPrice, side)

  return { stopPrice, stopDistancePct, rewardRisk, targetPrice }
}

export function calculatePosition(
  input: PositionInput,
): PositionResult | PositionError {
  const { balance, riskPct, entry, side } = input

  if (!(balance > 0)) return { ok: false, error: 'Account balance must be greater than 0.' }
  if (!(riskPct > 0) || riskPct > 100) {
    return { ok: false, error: 'Risk per trade must be between 0 and 100%.' }
  }
  if (!(entry > 0)) return { ok: false, error: 'Entry price must be greater than 0.' }

  const stopPrice =
    input.stopMode === 'distance'
      ? stopFromDistance(entry, input.stopDistancePct, side)
      : input.stopPrice

  if (!(stopPrice > 0)) return { ok: false, error: 'Stop price must be greater than 0.' }

  if (side === 'long' && stopPrice >= entry) {
    return { ok: false, error: 'For a long, the stop must sit below entry.' }
  }
  if (side === 'short' && stopPrice <= entry) {
    return { ok: false, error: 'For a short, the stop must sit above entry.' }
  }

  const stopDistance = Math.abs(entry - stopPrice)
  if (!(stopDistance > 0)) {
    return { ok: false, error: 'Stop distance must be greater than 0.' }
  }

  let targetPrice: number
  let rewardRisk: number

  if (input.targetMode === 'rr') {
    if (!(input.rewardRisk > 0)) {
      return { ok: false, error: 'Reward:risk must be greater than 0.' }
    }
    rewardRisk = input.rewardRisk
    targetPrice = targetFromRr(entry, stopPrice, rewardRisk, side)
    if (!(targetPrice > 0)) {
      return {
        ok: false,
        error:
          side === 'short'
            ? 'This reward:risk puts the short target at or below $0. Lower the reward:risk or use a tighter stop.'
            : 'Target price must be greater than 0.',
      }
    }
    if (side === 'long' && targetPrice <= entry) {
      return { ok: false, error: 'For a long, the target must sit above entry.' }
    }
    if (side === 'short' && targetPrice >= entry) {
      return { ok: false, error: 'For a short, the target must sit below entry.' }
    }
  } else {
    targetPrice = input.targetPrice
    if (!(targetPrice > 0)) {
      return { ok: false, error: 'Target price must be greater than 0.' }
    }
    if (side === 'long' && targetPrice <= entry) {
      return { ok: false, error: 'For a long, the target must sit above entry.' }
    }
    if (side === 'short' && targetPrice >= entry) {
      return { ok: false, error: 'For a short, the target must sit below entry.' }
    }
    rewardRisk = Math.abs(targetPrice - entry) / stopDistance
  }

  const riskDollars = balance * (riskPct / 100)
  const units = riskDollars / stopDistance
  const notional = units * entry
  const leverage = notional / balance
  const profitDollars = units * Math.abs(targetPrice - entry)
  const breakevenWinRate = 1 / (1 + rewardRisk)

  return {
    ok: true,
    riskDollars,
    stopPrice,
    stopDistance,
    stopDistancePct: (stopDistance / entry) * 100,
    targetPrice,
    rewardRisk,
    units,
    notional,
    leverage,
    profitDollars,
    profitR: rewardRisk,
    breakevenWinRate: breakevenWinRate * 100,
    side,
  }
}

export function recoveryPercent(drawdownPct: number): number {
  if (!(drawdownPct > 0)) return 0
  if (drawdownPct >= 100) return Number.POSITIVE_INFINITY
  return (drawdownPct / (100 - drawdownPct)) * 100
}
