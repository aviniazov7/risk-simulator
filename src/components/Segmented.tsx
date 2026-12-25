type Option<T extends string> = {
  id: T
  label: string
}

type SegmentedProps<T extends string> = {
  label?: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  stretch?: boolean
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  stretch = false,
}: SegmentedProps<T>) {
  return (
    <div className="segmented-wrap">
      {label ? <span className="field-label">{label}</span> : null}
      <div
        className={`segmented${stretch ? ' segmented-stretch' : ''}`}
        role="tablist"
        aria-label={label}
      >
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={option.id === value}
            className={option.id === value ? 'is-active' : undefined}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
