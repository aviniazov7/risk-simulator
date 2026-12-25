import { useState } from 'react'
import { buildShareText, xIntentUrl, type ShareStats } from '../lib/share'

type ShareBarProps = {
  stats: ShareStats
  onNext: () => void
}

export function ShareBar({ stats, onNext }: ShareBarProps) {
  const [copied, setCopied] = useState(false)
  const text = buildShareText(stats)

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="panel share-panel" id="share">
      <header className="panel-head">
        <div>
          <p className="eyebrow">Share</p>
          <h2>Post your reality check</h2>
          <p className="lede">
            Share these numbers on X, or copy the summary. The post credits @aviniazov7 and uses the results from the 100-Trade Sim.
          </p>
        </div>
      </header>
      <pre className="share-preview">{text}</pre>
      <div className="share-actions">
        <a
          className="btn btn-primary"
          href={xIntentUrl(text)}
          target="_blank"
          rel="noreferrer"
        >
          Share Result on X
        </a>
        <button type="button" className="btn" onClick={copySummary}>
          {copied ? 'Copied' : 'Copy Summary'}
        </button>
      </div>
      <button type="button" className="btn next-step" onClick={onNext}>
        Start over: trade size
      </button>
    </section>
  )
}
