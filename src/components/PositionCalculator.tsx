import { useEffect, useMemo, useState } from 'react'
import {
  formatLeverage,
  formatNumber,
  formatPct,
  formatR,
  formatUnits,
  formatUsd,
} from '../lib/format'
import {
  alignTradeToSide,
  calculatePosition,
  MODE_PRESETS,
  targetFromRr,
  type MarketMode,
  type Side,
  type StopMode,
  type TargetMode,
} from '../lib/position'
import { KpiCard } from './KpiCard'
import { NextStep } from './NextStep'
import { NumberField } from './NumberField'
import { Segmented } from './Segmented'
import { SliderField } from './SliderField'
import type { SizeExample } from './CalcExplainer'

const MODES = (Object.keys(MODE_PRESETS) as MarketMode[]).map((id) => ({
  id,
  label: MODE_PRESETS[id].label,
}))

const SIZE_PRESETS: { id: string; label: string; mode: MarketMode; balance: number }[] = [
  { id: 'btc', label: 'BTC Swing ($10k)', mode: 'crypto', balance: 10000 },
  { id: 'gold', label: 'Gold Setup ($25k)', mode: 'gold', balance: 25000 },
  { id: 'stock', label: 'Stock Swing ($5k)', mode: 'stocks', balance: 5000 },
]

function assetName(mode: MarketMode, units: number): string {
  if (mode === 'crypto') return 'BTC'
  if (mode === 'gold') return 'oz'
  if (mode === 'stocks') return units === 1 ? 'share' : 'shares'
  return units === 1 ? 'unit' : 'units'
}

type PositionCalculatorProps = {
  onNext: () => void
  onExample: (example: SizeExample) => void
}

export function PositionCalculator({ onNext, onExample }: PositionCalculatorProps) {
  const [mode, setMode] = useState<MarketMode>('crypto')
  const preset = MODE_PRESETS[mode]
  const [balance, setBalance] = useState(10000)
  const [riskPct, setRiskPct] = useState(1)
  const [side, setSide] = useState<Side>('long')
  const [entry, setEntry] = useState(preset.entry)
  const [stopMode, setStopMode] = useState<StopMode>('price')
  const [stopPrice, setStopPrice] = useState(preset.stop)
  const [stopDistancePct, setStopDistancePct] = useState(
    (Math.abs(preset.entry - preset.stop) / preset.entry) * 100,
  )
  const [targetMode, setTargetMode] = useState<TargetMode>('rr')
  const [rewardRisk, setRewardRisk] = useState(2.5)
  const [targetPrice, setTargetPrice] = useState(
    targetFromRr(preset.entry, preset.stop, 2.5, 'long'),
  )

  function applyAlignedTrade(next: {
    entry: number
    side: Side
    stopMode: StopMode
    stopPrice: number
    stopDistancePct: number
    targetMode: TargetMode
    targetPrice: number
    rewardRisk: number
  }) {
    const aligned = alignTradeToSide(next)
    setStopPrice(aligned.stopPrice)
    setStopDistancePct(aligned.stopDistancePct)
    setRewardRisk(aligned.rewardRisk)
    setTargetPrice(aligned.targetPrice)
  }

  function applyMode(next: MarketMode) {
    const nextPreset = MODE_PRESETS[next]
    const distance = (Math.abs(nextPreset.entry - nextPreset.stop) / nextPreset.entry) * 100
    setMode(next)
    setEntry(nextPreset.entry)
    applyAlignedTrade({
      entry: nextPreset.entry,
      side,
      stopMode,
      stopPrice: nextPreset.stop,
      stopDistancePct: distance,
      targetMode,
      targetPrice: targetFromRr(nextPreset.entry, nextPreset.stop, rewardRisk, side),
      rewardRisk,
    })
  }

  function applyExample(example: (typeof SIZE_PRESETS)[number]) {
    const nextPreset = MODE_PRESETS[example.mode]
    setMode(example.mode)
    setBalance(example.balance)
    setRiskPct(1)
    setSide('long')
    setEntry(nextPreset.entry)
    setStopMode('price')
    setStopPrice(nextPreset.stop)
    setStopDistancePct((Math.abs(nextPreset.entry - nextPreset.stop) / nextPreset.entry) * 100)
    setTargetMode('rr')
    setRewardRisk(2.5)
    setTargetPrice(targetFromRr(nextPreset.entry, nextPreset.stop, 2.5, 'long'))
  }

  const activeExample = SIZE_PRESETS.find(
    (example) =>
      example.mode === mode &&
      example.balance === balance &&
      riskPct === 1 &&
      entry === MODE_PRESETS[example.mode].entry &&
      stopPrice === MODE_PRESETS[example.mode].stop,
  )?.id

  const result = useMemo(
    () =>
      calculatePosition({
        balance,
        riskPct,
        entry,
        stopMode,
        stopPrice,
        stopDistancePct,
        targetMode,
        targetPrice,
        rewardRisk,
        side,
      }),
    [
      balance,
      riskPct,
      entry,
      stopMode,
      stopPrice,
      stopDistancePct,
      targetMode,
      targetPrice,
      rewardRisk,
      side,
    ],
  )

  const unitLabel = result.ok && result.units === 1 ? preset.unit : preset.unitPlural

  useEffect(() => {
    if (!result.ok) return
    onExample({
      balance,
      riskPct,
      entry,
      stopPrice: result.stopPrice,
      riskDollars: result.riskDollars,
      units: result.units,
      asset: assetName(mode, result.units),
    })
  }, [balance, entry, riskPct, mode, onExample, result])

  return (
    <section className="panel" id="size">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Size the trade</p>
          <h2>How much should you buy?</h2>
          <p className="lede">
            Enter your account, entry, and stop. This tells you the size to trade so a stopped-out trade is planned around your chosen risk. Fees, slippage, and gaps can make the loss larger.
          </p>
        </div>
      </header>

      <div className="presets" role="group" aria-label="Example trades">
        {SIZE_PRESETS.map((example) => (
          <button
            key={example.id}
            type="button"
            className={activeExample === example.id ? 'is-active' : undefined}
            onClick={() => applyExample(example)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <div className="split">
        <div className="stack">
          <p className="flow-label">1. Your inputs</p>
          <Segmented
            label="Market"
            value={mode}
            options={MODES}
            onChange={applyMode}
          />
          <p className="mode-hint">{preset.hint}</p>
          <NumberField
            label="Account balance"
            prefix="$"
            value={balance}
            min={1}
            hint="How much money is in the account."
            onChange={setBalance}
          />
          <SliderField
            label="Risk per trade"
            value={riskPct}
            min={0.25}
            max={5}
            step={0.05}
            display={formatPct(riskPct, 2)}
            hint="The planned loss if the stop is hit. Fees, slippage, and gaps can make it larger."
            onChange={setRiskPct}
          />

          <Segmented
            label="Side"
            value={side}
            options={[
              { id: 'long', label: 'Long' },
              { id: 'short', label: 'Short' },
            ]}
            onChange={(next) => {
              setSide(next)
              applyAlignedTrade({
                entry,
                side: next,
                stopMode,
                stopPrice,
                stopDistancePct,
                targetMode,
                targetPrice,
                rewardRisk,
              })
            }}
          />

          <NumberField
            label="Entry price"
            prefix="$"
            value={entry}
            min={0.00000001}
            hint="The price where you open the trade."
            onChange={setEntry}
          />

          <Segmented
            label="Stop"
            value={stopMode}
            options={[
              { id: 'price', label: 'Stop price' },
              { id: 'distance', label: 'Distance %' },
            ]}
            onChange={(nextMode) => {
              const distance =
                stopMode === 'price' && entry > 0
                  ? (Math.abs(entry - stopPrice) / entry) * 100
                  : stopDistancePct
              setStopMode(nextMode)
              applyAlignedTrade({
                entry,
                side,
                stopMode: nextMode,
                stopPrice,
                stopDistancePct: distance,
                targetMode,
                targetPrice,
                rewardRisk,
              })
            }}
          />

          {stopMode === 'price' ? (
            <NumberField
              label="Stop loss price"
              prefix="$"
              value={stopPrice}
              min={0}
              hint="The price where you exit if the trade goes wrong."
              onChange={setStopPrice}
            />
          ) : (
            <SliderField
              label="Stop distance"
              value={stopDistancePct}
              min={0.2}
              max={15}
              step={0.05}
              display={formatPct(stopDistancePct, 2)}
              hint="How far price can move against you before you exit."
              onChange={setStopDistancePct}
            />
          )}

          <Segmented
            label="Target"
            value={targetMode}
            options={[
              { id: 'rr', label: 'Reward:Risk' },
              { id: 'price', label: 'Target price' },
            ]}
            onChange={setTargetMode}
          />

          {targetMode === 'rr' ? (
            <SliderField
              label="Reward:Risk"
              value={rewardRisk}
              min={0.5}
              max={8}
              step={0.1}
              display={`${formatNumber(rewardRisk, 1)}R`}
              hint="Dollars you aim to make for each dollar you risk."
              onChange={setRewardRisk}
            />
          ) : (
            <NumberField
              label="Target price"
              prefix="$"
              value={targetPrice}
              min={0}
              hint="The price where you plan to take profit."
              onChange={setTargetPrice}
            />
          )}
        </div>

        <div className="stack answer">
          <p className="flow-label">2. Your answer</p>
          {result.ok ? (
            <>
              <p className="takeaway">
                {side === 'short' ? 'Sell' : 'Buy'} {formatUnits(result.units, mode)}{' '}
                {assetName(mode, result.units)} ({formatUsd(result.notional, 0)}) — if stopped out,
                the planned loss is {formatUsd(result.riskDollars)} (
                {formatPct(riskPct, riskPct % 1 === 0 ? 0 : 2)}). Fees, slippage, and gaps can make
                the loss larger.
              </p>
              <div className="kpi-grid">
                <KpiCard
                  label="Amount at risk"
                  term="Dollar risk"
                  value={formatUsd(result.riskDollars)}
                  detail={`${formatPct(riskPct, 2)} of ${formatUsd(balance, 0)}`}
                  tone="warn"
                />
                <KpiCard
                  label="How much to buy"
                  term="Position size"
                  value={`${formatUnits(result.units, mode)} ${unitLabel}`}
                  detail={`Total trade value ${formatUsd(result.notional)}`}
                />
                <KpiCard
                  label="Trade size vs account"
                  term="Effective leverage"
                  value={formatLeverage(result.leverage)}
                  detail={
                    result.leverage > 1
                      ? 'The trade is larger than the account, so it needs leverage'
                      : 'The account can hold this trade without leverage'
                  }
                  tone={result.leverage > 1 ? 'warn' : 'good'}
                />
                <KpiCard
                  label="Profit if the target hits"
                  term="Potential profit"
                  value={formatUsd(result.profitDollars)}
                  detail={`${formatR(result.profitR)} at the target`}
                  tone="good"
                />
                <KpiCard
                  label="Min win rate to stay profitable"
                  term="Breakeven win rate"
                  value={formatPct(result.breakevenWinRate, 1)}
                  detail={`You need to win more often than this at ${formatNumber(result.rewardRisk, 2)}R`}
                />
                <KpiCard
                  label="Room before the stop"
                  term="Stop distance"
                  value={formatPct(result.stopDistancePct, 2)}
                  detail={`Stop ${formatUsd(result.stopPrice)} · Target ${formatUsd(result.targetPrice)}`}
                />
              </div>
              <p className="formula">
                A wider stop means a smaller position, so the planned loss stays the same if the stop fills at that price. Fees, slippage, and gaps can make the loss larger.
              </p>
            </>
          ) : (
            <div className="error-card" role="alert">
              {result.error}
            </div>
          )}
        </div>
      </div>

      <NextStep label="Next: 100-Trade Sim →" onClick={onNext} />
    </section>
  )
}
