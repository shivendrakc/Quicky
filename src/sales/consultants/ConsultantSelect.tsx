import { inputClass } from '../ui'
import type { Consultant } from './api'

// Picks a person from the Consultants list. Value is the consultant id as a string, '' for none.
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
      {consultants.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  )
}
