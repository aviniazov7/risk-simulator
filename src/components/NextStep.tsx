type NextStepProps = {
  label: string
  onClick: () => void
}

export function NextStep({ label, onClick }: NextStepProps) {
  return (
    <button type="button" className="btn btn-primary next-step" onClick={onClick}>
      {label}
    </button>
  )
}
