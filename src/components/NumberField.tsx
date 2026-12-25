import { useId, useState } from 'react'
import { parseNumber } from '../lib/format'

type NumberFieldProps = {
  label: string
  value: number
  onChange: (value: number) => void
  suffix?: string
  prefix?: string
  min?: number
  max?: number
  hint?: string
}

export function NumberField({
  label,
  value,
  onChange,
  suffix,
  prefix,
  min,
  max,
  hint,
}: NumberFieldProps) {
  const id = useId()
  const [draft, setDraft] = useState(String(value))
  const [focused, setFocused] = useState(false)
  const shown = focused ? draft : String(value)

  return (
    <label className="field" htmlFor={id}>
      <span className="field-label">{label}</span>
      <span className="field-control">
        {prefix ? <span className="field-affix">{prefix}</span> : null}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={shown}
          onFocus={() => {
            setFocused(true)
            setDraft(String(value))
          }}
          onBlur={() => {
            setFocused(false)
            const parsed = parseNumber(draft)
            if (parsed === null) {
              setDraft(String(value))
              return
            }
            let next = parsed
            if (min !== undefined) next = Math.max(min, next)
            if (max !== undefined) next = Math.min(max, next)
            onChange(next)
            setDraft(String(next))
          }}
          onChange={(event) => {
            const raw = event.target.value
            setDraft(raw)
            const parsed = parseNumber(raw)
            if (parsed === null) return
            onChange(parsed)
          }}
        />
        {suffix ? <span className="field-affix">{suffix}</span> : null}
      </span>
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}
