const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' })
const dateTime = new Intl.DateTimeFormat('en-AU', { dateStyle: 'short', timeStyle: 'short' })

export function formatMoney(value: number): string {
  return money.format(Number(value))
}

// Date columns come back as YYYY-MM-DD. Split rather than parse, so the timezone cannot shift the day.
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  return `${day}/${month}/${year}`
}

export function formatDateTime(isoTimestamp: string): string {
  return dateTime.format(new Date(isoTimestamp))
}

// Today's local date as YYYY-MM-DD (toISOString would give the UTC date).
export function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
