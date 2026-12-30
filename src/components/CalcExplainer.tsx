import { formatNumber, formatPct, formatUnits, formatUsd } from '../lib/format'
import type { SimResult } from '../lib/montecarlo'
import type { StreakStats } from '../lib/streaks'

export type SizeExample = {
  balance: number
  riskPct: number
  entry: number
  stopPrice: number
  riskDollars: number
  units: number
  asset: string
}

type MathExplainerProps = {
  titleId: string
  size: SizeExample
  result: SimResult
  streaks: StreakStats
}

export function MathExplainer({ titleId, size, result, streaks }: MathExplainerProps) {
  const stopDistance = Math.abs(size.entry - size.stopPrice)
  const lossRatePct = streaks.lossRate * 100
  const six = streaks.probabilities.find((row) => row.length === 6)

  return (
    <>
      <h2 id={titleId}>The math, in plain English</h2>
      <p className="guide-body">These examples use the numbers currently in the app.</p>

      <ol className="calc-steps">
        <li>
          <h3>No live charts or market prediction</h3>
          <p>
            This app does not read prices or forecast the market. It is probability and risk math that runs locally in your browser.
          </p>
        </li>
        <li>
          <h3>Trade size math</h3>
          <p>
            Position size = dollar risk ÷ |entry − stop|. A wider stop shrinks the position so the planned stop-out loss stays the same. Fees, slippage, and gaps can make the realized loss larger.
          </p>
          <p className="calc-example">
            With {formatUsd(size.balance, 0)} and {formatPct(size.riskPct, size.riskPct % 1 === 0 ? 0 : 2)} risk, dollar risk is {formatUsd(size.riskDollars)}.
            Entry {formatUsd(size.entry)} and stop {formatUsd(size.stopPrice)} are {formatUsd(stopDistance)} apart, so the size is {formatUnits(size.units, size.asset === 'BTC' ? 'crypto' : size.asset === 'oz' ? 'gold' : size.asset === 'shares' ? 'stocks' : 'custom')} {size.asset}.
          </p>
        </li>
        <li>
          <h3>1,000 simulated runs</h3>
          <p>
            Each trade draws a random win or loss, weighted by your win rate. A win is +Reward − Fee. A loss is −1R − Fee. The account compounds over {result.params.trades} trades. That path is one simulated run. The app repeats the run 1,000 times, then sorts the 1,000 ending balances.
          </p>
          <p className="calc-example">
            At a {formatPct(result.params.winRatePct, 0)} win rate and {formatNumber(result.params.rewardRisk, 1)}R, with a {formatNumber(result.params.feeR, 2)}R fee, the typical outcome is the middle result, about run #500: {formatUsd(result.medianFinal, 0)}.
            The likely range is runs #100 to #900: {formatUsd(result.p10Final, 0)} to {formatUsd(result.p90Final, 0)}.
            A −10% drop showed up in {formatPct(result.probDd10, 0)} of runs.
          </p>
        </li>
        <li>
          <h3>Losing streak math</h3>
          <p>
            If you win {formatPct(streaks.winRate * 100, 0)} of the time, you lose {formatPct(lossRatePct, 0)} of the time. The app calculates the exact chance of hitting a chosen number of losses in a row at least once across {streaks.trades} trades.
          </p>
          <p className="calc-example">
            Over {streaks.trades} trades, the expected longest losing streak is {streaks.expectedLongest.toFixed(1)}.
            {six
              ? ` The chance of 6 losses in a row at least once is ${formatPct(six.probability * 100, 1)}.`
              : null}
          </p>
        </li>
      </ol>
    </>
  )
}
