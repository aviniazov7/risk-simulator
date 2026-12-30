import {
  compoundedLossPct,
  formatNumber,
  formatPct,
  formatR,
  formatSignedPct,
  formatUsd,
} from '../lib/format'
import type { SimResult } from '../lib/montecarlo'
import type { StreakStats } from '../lib/streaks'
import { recoveryPercent } from '../lib/position'
import type { RiskComparisonRow } from '../lib/montecarlo'
import { EquityChart } from './EquityChart'
import { KpiCard } from './KpiCard'
import { NextStep } from './NextStep'
import { NumberField } from './NumberField'
import { SliderField } from './SliderField'

export type SimInputs = {
  startBalance: number
  riskPct: number
  winRatePct: number
  rewardRisk: number
  trades: number
  feeR: number
}

const SIM_PRESETS: { id: string; label: string; winRatePct: number; rewardRisk: number }[] = [
  { id: 'balanced', label: 'Balanced Swing (45% / 2.5R)', winRatePct: 45, rewardRisk: 2.5 },
  { id: 'sniper', label: 'High R:R Sniper (35% / 3.5R)', winRatePct: 35, rewardRisk: 3.5 },
  { id: 'winrate', label: 'High Win Rate (60% / 1.5R)', winRatePct: 60, rewardRisk: 1.5 },
]

type SimulatorPanelProps = {
  inputs: SimInputs
  onChange: (next: SimInputs) => void
  result: SimResult
  onRerun: () => void
  onNext: () => void
}

export function SimulatorPanel({
  inputs,
  onChange,
  result,
  onRerun,
  onNext,
}: SimulatorPanelProps) {
  const set = (patch: Partial<SimInputs>) => onChange({ ...inputs, ...patch })
  const activePreset = SIM_PRESETS.find(
    (preset) => preset.winRatePct === inputs.winRatePct && preset.rewardRisk === inputs.rewardRisk,
  )?.id

  return (
    <section className="panel panel-sim" id="simulate">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Test the odds</p>
          <h2>What could 1,000 simulated runs look like?</h2>
          <p className="lede">
            Set win rate and reward. The app plays 1,000 simulated runs of the chosen trade count and shows the typical outcome.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onRerun}>
          Try another 1,000
        </button>
      </header>

      <div className="presets" role="group" aria-label="Example strategies">
        {SIM_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={activePreset === preset.id ? 'is-active' : undefined}
            onClick={() => set({ winRatePct: preset.winRatePct, rewardRisk: preset.rewardRisk })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="split split-sim">
        <div className="stack">
          <p className="flow-label">1. Your inputs</p>
          <NumberField
            label="Starting balance"
            prefix="$"
            value={inputs.startBalance}
            min={100}
            hint="The account size at the start of the test."
            onChange={(startBalance) => set({ startBalance })}
          />
          <SliderField
            label="Risk per trade"
            value={inputs.riskPct}
            min={0.25}
            max={5}
            step={0.05}
            display={formatPct(inputs.riskPct, 2)}
            hint="Percent of the current account risked on each trade."
            onChange={(riskPct) => set({ riskPct })}
          />
          <SliderField
            label="Win rate"
            value={inputs.winRatePct}
            min={5}
            max={95}
            step={1}
            display={formatPct(inputs.winRatePct, 0)}
            hint="How often this setup wins."
            onChange={(winRatePct) => set({ winRatePct })}
          />
          <SliderField
            label="Reward:Risk"
            value={inputs.rewardRisk}
            min={0.5}
            max={8}
            step={0.1}
            display={`${formatNumber(inputs.rewardRisk, 1)}R`}
            hint="How much a win pays compared with one loss."
            onChange={(rewardRisk) => set({ rewardRisk })}
          />
          <SliderField
            label="Number of trades"
            value={inputs.trades}
            min={10}
            max={250}
            step={5}
            display={String(Math.round(inputs.trades))}
            hint="How many trades each simulated future contains."
            onChange={(trades) => set({ trades: Math.round(trades) })}
          />
          <SliderField
            label="Fee / slippage"
            value={inputs.feeR}
            min={0}
            max={0.5}
            step={0.01}
            display={`${formatNumber(inputs.feeR, 2)}R`}
            hint="A small cost taken out of every trade."
            onChange={(feeR) => set({ feeR })}
          />
        </div>

        <div className="stack answer">
          <p className="flow-label">2. Your answer</p>
          <p className="takeaway">
            In a typical run, {formatUsd(result.params.startBalance, 0)} becomes {formatUsd(result.medianFinal, 0)} after{' '}
            {result.params.trades} trades.
          </p>

          <EquityChart result={result} />

          <div className="kpi-grid kpi-grid-wide">
            <KpiCard
              label="Avg Profit / Trade"
              term="Expectancy"
              value={formatR(result.expectancyR)}
              detail={`${formatUsd(result.expectancyUsd)} on the first trade`}
              tone={result.expectancyR >= 0 ? 'good' : 'bad'}
            />
            <KpiCard
              label="Typical Final Balance"
              term="Median final balance"
              value={formatUsd(result.medianFinal, 0)}
              detail={formatSignedPct(result.medianReturnPct, 1)}
              tone={result.medianReturnPct >= 0 ? 'good' : 'bad'}
            />
            <KpiCard
              label="Unlucky Run (Bottom 10%)"
              term="10th percentile ending"
              value={formatUsd(result.p10Final, 0)}
              detail="About 1 in 10 runs ends at or below this"
              tone="warn"
            />
            <KpiCard
              label="Lucky Run (Top 10%)"
              term="90th percentile ending"
              value={formatUsd(result.p90Final, 0)}
              detail="About 1 in 10 runs ends at or above this"
              tone="good"
            />
            <KpiCard
              label="Typical Worst Drop"
              term="Max drawdown"
              value={formatPct(result.medianMaxDdPct, 1)}
              detail={`Typical run. Getting back needs ${formatPct(recoveryPercent(result.medianMaxDdPct), 1)}`}
            />
            <KpiCard
              label="Bad-case drop"
              term="95th percentile max drawdown"
              value={formatPct(result.p95MaxDdPct, 1)}
              detail={`Getting back needs ${formatPct(recoveryPercent(result.p95MaxDdPct), 1)}`}
              tone="warn"
            />
            <KpiCard
              label="Chance of -10% Drawdown"
              term="Chance of −10% drawdown"
              value={formatPct(result.probDd10, 0)}
              detail="A common limit for funded trading accounts"
              tone={result.probDd10 >= 50 ? 'bad' : result.probDd10 >= 25 ? 'warn' : 'good'}
            />
            <KpiCard
              label="Chance of a 50% drop"
              term="Risk of ruin"
              value={formatPct(result.probRuin50, 1)}
              detail="Half the account is gone from a previous high"
              tone={result.probRuin50 >= 5 ? 'bad' : 'neutral'}
            />
          </div>
        </div>
      </div>

      <NextStep label="Next: Losing Streaks →" onClick={onNext} />
    </section>
  )
}

const STREAK_PRESETS: { id: string; label: string; winRatePct: number }[] = [
  { id: 'sniper', label: '35% Sniper', winRatePct: 35 },
  { id: 'swing', label: '45% Swing', winRatePct: 45 },
  { id: 'balanced', label: '55% Balanced', winRatePct: 55 },
  { id: 'high', label: '65% High WR', winRatePct: 65 },
]

type StreakPanelProps = {
  stats: StreakStats
  inputs: SimInputs
  onChange: (next: SimInputs) => void
  onNext: () => void
}

export function StreakPanel({ stats, inputs, onChange, onNext }: StreakPanelProps) {
  const set = (patch: Partial<SimInputs>) => onChange({ ...inputs, ...patch })
  const plannedLosses = Math.max(1, Math.round(stats.expectedLongest))
  const streakCost = compoundedLossPct(inputs.riskPct, plannedLosses)
  const activePreset = STREAK_PRESETS.find((preset) => preset.winRatePct === inputs.winRatePct)?.id

  return (
    <section className="panel panel-streaks" id="streaks">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Losing streaks</p>
          <h2>How many losses in a row?</h2>
          <p className="lede">
            A {formatPct(inputs.winRatePct, 0)} win rate still has losing runs. Adjust win rate or trades here.
          </p>
        </div>
      </header>

      <div className="presets streak-presets" role="group" aria-label="Win rate examples">
        {STREAK_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={activePreset === preset.id ? 'is-active' : undefined}
            onClick={() => set({ winRatePct: preset.winRatePct })}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="streak-controls">
        <SliderField
          label="Win rate"
          value={inputs.winRatePct}
          min={5}
          max={95}
          step={1}
          display={formatPct(inputs.winRatePct, 0)}
          onChange={(winRatePct) => set({ winRatePct })}
        />
        <SliderField
          label="Number of trades"
          value={inputs.trades}
          min={10}
          max={250}
          step={5}
          display={String(Math.round(inputs.trades))}
          onChange={(trades) => set({ trades: Math.round(trades) })}
        />
      </div>

      <div className="streak-layout">
        <div className="streak-hero">
          <p className="kpi-label">Longest losing streak to plan for</p>
          <p className="kpi-term">Expected longest losing streak</p>
          <p className="streak-number">{stats.expectedLongest.toFixed(1)}</p>
          <p className="takeaway">
            Over {stats.trades} trades, plan for about {plannedLosses} losses in a row.
          </p>
          <p className="streak-cost">
            At {formatPct(inputs.riskPct, inputs.riskPct % 1 === 0 ? 0 : 2)} risk, {plannedLosses} losses in a row drop the account about {formatPct(streakCost, 1)}.
          </p>
        </div>

        <div className="streak-list">
          {stats.probabilities.map((row) => (
            <article key={row.length} className="streak-row">
              <div>
                <p className="kpi-label">{row.length} losses in a row</p>
                <p className="kpi-term">At least once in {stats.trades} trades</p>
              </div>
              <p className="streak-row-value">{formatPct(row.probability * 100, 1)}</p>
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${Math.min(100, row.probability * 100)}%` }} />
              </div>
            </article>
          ))}
        </div>
      </div>

      <NextStep label="Next: 1% vs 5% Risk →" onClick={onNext} />
    </section>
  )
}

type ComparisonPanelProps = {
  rows: RiskComparisonRow[]
  onNext: () => void
}

export function ComparisonPanel({ rows, onNext }: ComparisonPanelProps) {
  return (
    <section className="panel" id="compare">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Compare risk</p>
          <h2>What changes if you risk more?</h2>
          <p className="lede">
            The same trades are replayed at 1%, 2%, and 5% risk. Only the amount risked on each trade changes.
          </p>
        </div>
      </header>

      <div className="compare-grid">
        {rows.map((row) => {
          const tone = row.riskPct === 1 ? 'good' : row.riskPct === 2 ? 'warn' : 'bad'
          return (
            <article key={row.riskPct} className={`compare-card compare-${tone}`}>
              <p className="compare-risk">{row.riskPct}% risk</p>
              <dl>
                <div>
                  <dt>
                    Typical return
                    <span>Median</span>
                  </dt>
                  <dd>{formatSignedPct(row.medianReturnPct, 1)}</dd>
                </div>
                <div>
                  <dt>
                    Bad-case drop
                    <span>95th percentile max drawdown</span>
                  </dt>
                  <dd>{formatPct(row.p95MaxDdPct, 1)}</dd>
                </div>
                <div>
                  <dt>
                    Gain needed to recover
                    <span>Recovery required</span>
                  </dt>
                  <dd>
                    {Number.isFinite(row.recoveryPct)
                      ? formatPct(row.recoveryPct, 1)
                      : 'Account wiped'}
                  </dd>
                </div>
                <div>
                  <dt>
                    Chance of -10% Drawdown
                    <span>Chance the account falls 10%</span>
                  </dt>
                  <dd>{formatPct(row.probDd10, 0)}</dd>
                </div>
              </dl>
            </article>
          )
        })}
      </div>

      <NextStep label="Next: Share your result →" onClick={onNext} />
    </section>
  )
}
