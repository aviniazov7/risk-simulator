# 1% Risk & Strategy Simulator

A client-side toolkit for swing traders in crypto, gold, and stocks. It sizes a trade from a fixed percent risk, then shows what that risk does across 1,000 simulated runs of 10 to 250 trades each and the losing streaks a given win rate produces.

**Live demo:** [https://risk-simulator.apps.grok.bot](https://risk-simulator.apps.grok.bot)

No backend. No accounts. Every calculation runs in the browser.

## Features

- **Trade size.** Enter balance, risk percent, entry, and stop. The app returns dollar risk, units, notional value, leverage, target profit, and the win rate needed to break even.
- **1,000 simulated runs.** Set win rate, reward:risk, trade count (10 to 250), and fees. Each run is one equity path of that many trades. The chart shows sample paths, the typical outcome, and the likely range.
- **Losing streaks.** See the exact chance of 4, 5, 6, 8, and 10 losses in a row, plus the expected longest streak.
- **1% vs 5% risk.** Replay the same win/loss sequence at different risk levels.
- **Share.** Copy a short summary of the current simulation.
- **Light and dark mode**, plus a first-visit **How it works** guide and a **How it's calculated** explainer.

## How the math works

### Position sizing

Dollar risk is a fixed slice of the account. Units shrink when the stop is wider, so a full stop-out is planned to lose that same amount before fees, slippage, and gaps:

```
dollarRisk = balance × (riskPct / 100)
units      = dollarRisk / |entry − stop|
```

The fee-free breakeven win rate for reward:risk `R` is `1 / (1 + R)`. At 2.5R that is about 28.6%.

### 1,000-run Monte Carlo

Each path is a sequence of trades. A trade wins with the chosen win rate. A win adds the reward and subtracts the fee. A loss subtracts 1R and the fee. Risk is a percent of current equity, so results compound. The app repeats this 1,000 times, sorts the ending balances, and reports:

- typical outcome: the middle run, about #500
- likely range: runs #100 to #900
- drawdown odds, including a −10% drop and a −50% drop

This is a simplified model: independent trades, a constant win rate, a constant reward, and a flat fee. It does not forecast the market.

### Losing-streak probability

With loss rate `1 − win rate`, the app computes the exact chance of hitting `k` losses in a row at least once across `N` trades. That is not the chance that the next `k` trades all lose. It is the chance that a streak of that length appears somewhere in the full sample.

## Tech stack

- React 19 and TypeScript
- Vite
- Vitest for the math checks
- oxlint

## Local development

Requires Node.js 20+ and npm.

```bash
npm install
npm run dev
npm test
npm run build
```

`npm run lint` checks the source. `npm run preview` serves the production build.

## Author

Built by [@aviniazov7](https://x.com/aviniazov7) on X.

Source: [github.com/aviniazov7/risk-simulator](https://github.com/aviniazov7/risk-simulator)

## Disclaimer

Educational simulator only. Not financial advice. Simulated paths are not forecasts. Trading involves risk of loss.

## License

MIT. See [LICENSE](LICENSE).
