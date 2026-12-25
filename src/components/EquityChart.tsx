import { useEffect, useMemo, useRef, useState } from 'react'
import { formatUsd, formatUsdCompact } from '../lib/format'
import type { SimResult } from '../lib/montecarlo'

type EquityChartProps = {
  result: SimResult
}

type ChartLayout = {
  width: number
  height: number
  pad: { top: number; right: number; bottom: number; left: number }
  compact: boolean
  renderedWidth: number
}

const DESKTOP: ChartLayout = {
  width: 760,
  height: 228,
  pad: { top: 18, right: 18, bottom: 32, left: 62 },
  compact: false,
  renderedWidth: 760,
}

function layoutFor(renderedWidth: number): ChartLayout {
  if (renderedWidth > 0 && renderedWidth < 560) {
    return {
      width: 360,
      height: 280,
      pad: { top: 16, right: 10, bottom: 32, left: 54 },
      compact: true,
      renderedWidth,
    }
  }
  return { ...DESKTOP, renderedWidth: renderedWidth || DESKTOP.renderedWidth }
}

function scaleX(trade: number, trades: number, layout: ChartLayout): number {
  const inner = layout.width - layout.pad.left - layout.pad.right
  return layout.pad.left + (trade / trades) * inner
}

function scaleY(value: number, min: number, max: number, layout: ChartLayout): number {
  const inner = layout.height - layout.pad.top - layout.pad.bottom
  if (max === min) return layout.pad.top + inner / 2
  return layout.pad.top + ((max - value) / (max - min)) * inner
}

function linePath(
  values: number[],
  trades: number,
  min: number,
  max: number,
  layout: ChartLayout,
): string {
  return values
    .map((value, index) => {
      const cmd = index === 0 ? 'M' : 'L'
      return `${cmd}${scaleX(index, trades, layout).toFixed(2)},${scaleY(value, min, max, layout).toFixed(2)}`
    })
    .join(' ')
}

function bandPath(
  upper: number[],
  lower: number[],
  trades: number,
  min: number,
  max: number,
  layout: ChartLayout,
): string {
  const top = upper
    .map((value, index) => {
      const cmd = index === 0 ? 'M' : 'L'
      return `${cmd}${scaleX(index, trades, layout).toFixed(2)},${scaleY(value, min, max, layout).toFixed(2)}`
    })
    .join(' ')
  const bottom = lower
    .slice()
    .reverse()
    .map((value, reverseIndex) => {
      const index = lower.length - 1 - reverseIndex
      return `L${scaleX(index, trades, layout).toFixed(2)},${scaleY(value, min, max, layout).toFixed(2)}`
    })
    .join(' ')
  return `${top} ${bottom} Z`
}

export function EquityChart({ result }: EquityChartProps) {
  const trades = result.params.trades
  const wrapRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<ChartLayout>(DESKTOP)
  const [hover, setHover] = useState<number | null>(null)
  const [tip, setTip] = useState({ x: 0, y: 0 })

  useEffect(() => {
    const node = wrapRef.current
    if (!node) return
    const update = () => setLayout(layoutFor(node.clientWidth))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const { min, max, ticks } = useMemo(() => {
    let lo = result.params.startBalance
    let hi = result.params.startBalance
    for (const value of result.p10Path) lo = Math.min(lo, value)
    for (const value of result.p90Path) hi = Math.max(hi, value)
    for (const path of result.samplePaths) {
      for (const value of path) {
        lo = Math.min(lo, value)
        hi = Math.max(hi, value)
      }
    }
    const pad = Math.max((hi - lo) * 0.1, result.params.startBalance * 0.03)
    const minValue = Math.max(0, lo - pad)
    const maxValue = hi + pad
    const tickCount = layout.compact ? 3 : 4
    const nextTicks = Array.from({ length: tickCount + 1 }, (_, i) => {
      return minValue + ((maxValue - minValue) * i) / tickCount
    })
    return { min: minValue, max: maxValue, ticks: nextTicks }
  }, [result, layout.compact])

  const hoverIndex = hover
  const hoverX = hoverIndex === null ? null : scaleX(hoverIndex, trades, layout)
  const tipWidth = 168
  const tipLeft = Math.min(
    Math.max(tip.x + 14, 8),
    Math.max(8, layout.renderedWidth - tipWidth - 8),
  )

  return (
    <div className="chart-wrap" ref={wrapRef}>
      <svg
        className={`equity-chart${layout.compact ? ' is-compact' : ''}`}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        role="img"
        aria-label="Simulated account paths with the typical outcome, likely range, sample runs, and starting balance"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          const x = ((event.clientX - rect.left) / rect.width) * layout.width
          const inner = layout.width - layout.pad.left - layout.pad.right
          const t = Math.round(((x - layout.pad.left) / inner) * trades)
          const next = Math.min(trades, Math.max(0, t))
          setHover(next)
          setTip({
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          })
        }}
      >
        {ticks.map((tick) => {
          const y = scaleY(tick, min, max, layout)
          return (
            <g key={tick}>
              <line
                x1={layout.pad.left}
                x2={layout.width - layout.pad.right}
                y1={y}
                y2={y}
                className="chart-grid"
              />
              <text
                x={layout.pad.left - 8}
                y={y + 4}
                className="chart-axis"
                textAnchor="end"
              >
                {formatUsdCompact(tick)}
              </text>
            </g>
          )
        })}

        <line
          x1={layout.pad.left}
          x2={layout.width - layout.pad.right}
          y1={scaleY(result.params.startBalance, min, max, layout)}
          y2={scaleY(result.params.startBalance, min, max, layout)}
          className="chart-start"
        />

        <path
          d={bandPath(result.p90Path, result.p10Path, trades, min, max, layout)}
          className="chart-band"
        />

        {result.samplePaths.map((path, index) => (
          <path
            key={index}
            d={linePath(path, trades, min, max, layout)}
            className="chart-sample"
          />
        ))}

        <path
          d={linePath(result.medianPath, trades, min, max, layout)}
          className="chart-median"
        />

        {hoverIndex !== null && hoverX !== null ? (
          <g>
            <line
              x1={hoverX}
              x2={hoverX}
              y1={layout.pad.top}
              y2={layout.height - layout.pad.bottom}
              className="chart-hover"
            />
            <circle
              cx={hoverX}
              cy={scaleY(result.medianPath[hoverIndex], min, max, layout)}
              r={5}
              className="chart-dot"
            />
          </g>
        ) : null}

        <text x={layout.pad.left} y={layout.height - 10} className="chart-axis">
          Trade 0
        </text>
        <text
          x={layout.width - layout.pad.right}
          y={layout.height - 10}
          className="chart-axis"
          textAnchor="end"
        >
          Trade {trades}
        </text>
      </svg>

      {hoverIndex !== null ? (
        <div
          className="chart-tooltip"
          style={{
            left: tipLeft,
            top: Math.max(tip.y - 78, 8),
          }}
        >
          <p className="chart-tooltip-kicker">Trade {hoverIndex}</p>
          <p>
            <span>Typical</span>
            <strong>{formatUsd(result.medianPath[hoverIndex])}</strong>
          </p>
          <p>
            <span>Unlucky</span>
            <strong>{formatUsd(result.p10Path[hoverIndex])}</strong>
          </p>
          <p>
            <span>Lucky</span>
            <strong>{formatUsd(result.p90Path[hoverIndex])}</strong>
          </p>
        </div>
      ) : null}

      <div className="chart-legend">
        <span>
          <i className="swatch swatch-median" /> Typical Outcome (Median)
        </span>
        <span>
          <i className="swatch swatch-band" /> Likely Range (80% of runs)
        </span>
        <span>
          <i className="swatch swatch-sample" /> Sample Runs
        </span>
        <span>
          <i className="swatch swatch-start" /> Starting Balance
        </span>
      </div>
    </div>
  )
}
