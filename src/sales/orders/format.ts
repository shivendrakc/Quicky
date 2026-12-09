const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' })
const shortMoney = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', notation: 'compact', maximumFractionDigits: 1 })
const dateTime = new Intl.DateTimeFormat('en-AU', { dateStyle: 'short', timeStyle: 'short' })

export function formatMoney(value: number): string {
  return money.format(Number(value))
}

// For chart axes, for example "$12.5K".
export function formatMoneyShort(value: number): string {
  return shortMoney.format(value)
}

// Accepts "1234", "1,234.5" or "$1234.50". Returns NaN for anything else.
export function parseMoney(text: string): number {
  const cleaned = text.replace(/[$,\s]/g, '')
  return /^\d+(\.\d{1,2})?$/.test(cleaned) ? Number(cleaned) : NaN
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
