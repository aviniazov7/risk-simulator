import { useId } from 'react'

type SliderFieldProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  display: string
  hint?: string
}

export function SliderField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  display,
  hint,
}: SliderFieldProps) {
  const id = useId()
  const clamped = Math.min(max, Math.max(min, value))
  const progress = ((clamped - min) / (max - min)) * 100

  return (
    <div className="slider-field">
      <div className="slider-head">
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        <span className="slider-badge">{display}</span>
      </div>
      <input
        id={id}
        className="slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={clamped}
        style={{ ['--progress' as string]: `${progress}%` }}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  )
}
