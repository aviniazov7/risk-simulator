import { useEffect, useMemo, useState } from 'react'
import {
  ComparisonPanel,
  SimulatorPanel,
  StreakPanel,
  type SimInputs,
} from './components/SimulatorPanels'
import { PositionCalculator } from './components/PositionCalculator'
import { ShareBar } from './components/ShareBar'
import { compareRiskLevels, runMonteCarlo } from './lib/montecarlo'
import { freshSeed } from './lib/rng'
import { shareStatsFromResult } from './lib/share'
import { losingStreakStats } from './lib/streaks'
import { applyTheme, readStoredTheme, type Theme } from './lib/theme'
import { hasSeenGuide, markGuideSeen } from './lib/guide'
import { Onboarding } from './components/Onboarding'
import type { SizeExample } from './components/CalcExplainer'

const DEFAULT_INPUTS: SimInputs = {
  startBalance: 10000,
  riskPct: 1,
  winRatePct: 45,
  rewardRisk: 2.5,
  trades: 100,
  feeR: 0.05,
}

type Section = 'size' | 'simulate' | 'streaks' | 'compare' | 'share'

const SECTIONS: { id: Section; label: string }[] = [
  { id: 'size', label: 'Trade Size' },
  { id: 'simulate', label: '100-Trade Sim' },
  { id: 'streaks', label: 'Losing Streaks' },
  { id: 'compare', label: '1% vs 5% Risk' },
  { id: 'share', label: 'Share' },
]

function clampInputs(inputs: SimInputs): SimInputs {
  return {
    startBalance: Math.max(100, inputs.startBalance || 100),
    riskPct: Math.min(25, Math.max(0.1, inputs.riskPct || 0.1)),
    winRatePct: Math.min(99, Math.max(1, inputs.winRatePct || 1)),
    rewardRisk: Math.min(20, Math.max(0.1, inputs.rewardRisk || 0.1)),
    trades: Math.min(250, Math.max(10, Math.round(inputs.trades || 10))),
    feeR: Math.min(1, Math.max(0, Number.isFinite(inputs.feeR) ? inputs.feeR : 0)),
  }
}

export default function App() {
  const [inputs, setInputs] = useState<SimInputs>(DEFAULT_INPUTS)
  const [seed, setSeed] = useState(() => freshSeed())
  const [theme, setTheme] = useState<Theme>(() =>
    typeof window === 'undefined' ? 'light' : readStoredTheme(),
  )
  const [section, setSection] = useState<Section>('size')
  const [guideOpen, setGuideOpen] = useState(() =>
    typeof window === 'undefined' ? false : !hasSeenGuide(),
  )
  const [sizeExample, setSizeExample] = useState<SizeExample>({
    balance: 10000,
    riskPct: 1,
    entry: 95000,
    stopPrice: 93100,
    riskDollars: 100,
    units: 100 / 1900,
    asset: 'BTC',
  })
  const safe = useMemo(() => clampInputs(inputs), [inputs])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const result = useMemo(
    () =>
      runMonteCarlo({
        ...safe,
        seed,
      }),
    [safe, seed],
  )

  const streaks = useMemo(
    () => losingStreakStats(safe.winRatePct, safe.trades),
    [safe.winRatePct, safe.trades],
  )

  const comparison = useMemo(
    () =>
      compareRiskLevels({
        startBalance: safe.startBalance,
        winRatePct: safe.winRatePct,
        rewardRisk: safe.rewardRisk,
        trades: safe.trades,
        feeR: safe.feeR,
        seed,
      }),
    [safe, seed],
  )

  const appUrl =
    typeof window === 'undefined'
      ? 'https://x.com/aviniazov7'
      : window.location.href.split('#')[0]

  const shareStats = shareStatsFromResult(result, streaks.expectedLongest, appUrl)

  function closeGuide() {
    markGuideSeen()
    setGuideOpen(false)
  }

  function goTo(next: Section) {
    setSection(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img className="brand-mark" src="/favicon.svg" width={32} height={32} alt="" />
            <p className="brand-name">Risk Simulator</p>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="guide-open"
              aria-label="How it works"
              onClick={() => setGuideOpen(true)}
            >
              <span className="guide-open-mark" aria-hidden="true">?</span>
              <span className="guide-open-label">How it works</span>
            </button>
            <a
              className="credit"
              href="https://x.com/aviniazov7"
              target="_blank"
              rel="noreferrer"
            >
              @aviniazov7
            </a>
            <button
              type="button"
              className="theme-toggle"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              {theme === 'light' ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3 7 7 0 0 0 21 14.5Z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 3v1.6M12 19.4V21M4.9 4.9l1.1 1.1M18 18l1.1 1.1M3 12h1.6M19.4 12H21M4.9 19.1 6 18M18 6l1.1-1.1" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="app">
      <section className="hero">
        <h1>1% Risk & Strategy Simulator</h1>
        <p className="hero-copy">
          Calculate your exact trade size and test if your trading strategy survives losing streaks.
        </p>
        <nav className="tabs" aria-label="Sections">
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={section === item.id ? 'is-active' : undefined}
              onClick={() => setSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </section>

      <main>
        {section === 'size' ? (
          <PositionCalculator onNext={() => goTo('simulate')} onExample={setSizeExample} />
        ) : null}
        {section === 'simulate' ? (
          <SimulatorPanel
            inputs={inputs}
            onChange={setInputs}
            result={result}
            onRerun={() => setSeed(freshSeed())}
            onNext={() => goTo('streaks')}
          />
        ) : null}
        {section === 'streaks' ? (
          <StreakPanel
            stats={streaks}
            inputs={inputs}
            onChange={setInputs}
            onNext={() => goTo('compare')}
          />
        ) : null}
        {section === 'compare' ? (
          <ComparisonPanel rows={comparison} onNext={() => goTo('share')} />
        ) : null}
        {section === 'share' ? (
          <ShareBar stats={shareStats} onNext={() => goTo('size')} />
        ) : null}
      </main>

      <footer className="footer">
        <p className="footer-meta">
          <span>
            Built by{' '}
            <a href="https://x.com/aviniazov7" target="_blank" rel="noopener noreferrer">
              @aviniazov7
            </a>
          </span>
          <a
            className="footer-github"
            href="https://github.com/aviniazov7/risk-simulator"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82A7.65 7.65 0 0 1 8 3.58c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            View source on GitHub
          </a>
        </p>
        <p className="disclaimer">
          Educational tool only. Not financial advice. Past or simulated results do not predict future returns.
        </p>
      </footer>
      </div>
      <Onboarding
        key={guideOpen ? 'guide-open' : 'guide-closed'}
        open={guideOpen}
        onClose={closeGuide}
        size={sizeExample}
        result={result}
        streaks={streaks}
      />
    </div>
  )
}
