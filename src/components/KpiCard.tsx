type Tone = 'neutral' | 'good' | 'warn' | 'bad'

type KpiCardProps = {
  label: string
  term?: string
  value: string
  detail?: string
  tone?: Tone
}

export function KpiCard({ label, term, value, detail, tone = 'neutral' }: KpiCardProps) {
  return (
    <article className={`kpi kpi-${tone}`} title={term ? `${label}. ${term}` : label}>
      <p className="kpi-label">{label}</p>
      {term ? <p className="kpi-term">{term}</p> : null}
      <p className="kpi-value">{value}</p>
      {detail ? <p className="kpi-detail">{detail}</p> : null}
    </article>
  )
}
