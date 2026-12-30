import { useEffect, useId, useRef, useState } from 'react'
import type { SimResult } from '../lib/montecarlo'
import type { StreakStats } from '../lib/streaks'
import { MathExplainer, type SizeExample } from './CalcExplainer'
import { Segmented } from './Segmented'

const STEPS = [
  {
    title: 'What is this app?',
    body: 'This app calculates your trade size and tests if your trading strategy survives losing streaks. Enter your account, entry, and stop, and it shows the size to trade so a stop-out is planned around 1%. Fees, slippage, and gaps can make the loss larger.',
  },
  {
    title: 'See your real odds',
    body: 'Test your win rate and Reward:Risk across 1,000 simulated runs of 10 to 250 trades each, and see the losing streaks you should expect before they happen.',
  },
  {
    title: 'Compare and share',
    body: 'Compare 1% vs 2% vs 5% risk side-by-side and share your strategy reality check on X (@aviniazov7).',
  },
] as const

type HelpTab = 'guide' | 'math'

type OnboardingProps = {
  open: boolean
  onClose: () => void
  size: SizeExample
  result: SimResult
  streaks: StreakStats
}

export function Onboarding({ open, onClose, size, result, streaks }: OnboardingProps) {
  const titleId = useId()
  const sheetRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const onCloseRef = useRef(onClose)
  const [tab, setTab] = useState<HelpTab>('guide')
  const [step, setStep] = useState(0)
  const current = STEPS[step]
  const last = step === STEPS.length - 1

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    if (sheetRef.current) sheetRef.current.scrollTop = 0
    primaryRef.current?.focus({ preventScroll: true })
  }, [open, step, tab])

  if (!open) return null

  return (
    <div className="guide-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="guide-sheet help-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <Segmented
          label="How it works"
          value={tab}
          stretch
          options={[
            { id: 'guide', label: 'Quick Guide' },
            { id: 'math', label: 'The Math' },
          ]}
          onChange={setTab}
        />

        {tab === 'guide' ? (
          <>
            <p className="guide-step">
              Step {step + 1} of {STEPS.length}
            </p>
            <h2 id={titleId}>{current.title}</h2>
            <p className="guide-body">{current.body}</p>
            <div className="guide-dots" aria-hidden="true">
              {STEPS.map((item, index) => (
                <span key={item.title} className={index === step ? 'is-active' : undefined} />
              ))}
            </div>
            <div className="guide-actions">
              <button type="button" className="btn" onClick={onClose}>
                Skip
              </button>
              {step > 0 ? (
                <button type="button" className="btn" onClick={() => setStep(step - 1)}>
                  Back
                </button>
              ) : null}
              {last ? (
                <button
                  ref={primaryRef}
                  type="button"
                  className="btn btn-primary"
                  onClick={onClose}
                >
                  Start Using App
                </button>
              ) : (
                <button
                  ref={primaryRef}
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setStep(step + 1)}
                >
                  Next
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <MathExplainer titleId={titleId} size={size} result={result} streaks={streaks} />
            <div className="guide-actions">
              <button ref={primaryRef} type="button" className="btn btn-primary" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
