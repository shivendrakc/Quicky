import { inputClass } from '../ui'
import { consultantLabel, leftSuffix, type Consultant } from './api'

// Picks a person from the Consultants list. Value is the consultant id as a string, '' for none.
// Consultants who have left (and Others) are not offered, unless one is already chosen on this sale.
export default function ConsultantSelect({
  consultants,
  value,
  onChange,
}: {
  consultants: Consultant[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Choose a consultant</option>
      {consultants
        .filter((c) => c.active || String(c.id) === value)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {consultantLabel(c)}
            {leftSuffix(c)}
          </option>
        ))}
    </select>
  )
}
