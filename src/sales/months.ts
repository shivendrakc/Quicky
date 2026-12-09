// Calendar months as "YYYY-MM" keys (CLAUDE.md section 10: periods are by sale date).

const shortMonth = new Intl.DateTimeFormat('en-AU', { month: 'short' })
const longMonth = new Intl.DateTimeFormat('en-AU', { month: 'long', year: 'numeric' })

function toDate(key: string): Date {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1)
}

function toKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function currentMonth(): string {
  return toKey(new Date())
}

export function addMonths(key: string, count: number): string {
  const date = toDate(key)
  date.setMonth(date.getMonth() + count)
  return toKey(date)
}

// The month keys from `count - 1` months before `last` up to `last`, oldest first.
export function monthsEnding(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(last, i - count + 1))
}

export function monthStart(key: string): string {
  return `${key}-01`
}

export function daysInMonth(key: string): number {
  const date = toDate(key)
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

export function monthEnd(key: string): string {
  return `${key}-${String(daysInMonth(key)).padStart(2, '0')}`
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function splitMonth(key: string): { year: number; month: number } {
  const [year, month] = key.split('-').map(Number)
  return { year, month }
}

export function shortMonthLabel(key: string): string {
  return shortMonth.format(toDate(key))
}

export function longMonthLabel(key: string): string {
  return longMonth.format(toDate(key))
}

// Financial year runs 1 July to 30 June (CLAUDE.md section 3), named by the year it starts in.
export function financialYearOf(key: string): number {
  const { year, month } = splitMonth(key)
  return month >= 7 ? year : year - 1
}

export function financialYearMonths(startYear: number): string[] {
  return monthsEnding(monthKey(startYear + 1, 6), 12)
}

export function financialYearLabel(startYear: number): string {
  return `FY ${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`
}

// A Monday to Sunday week, cut at the month's edges so a month's weeks add up to the month.
export type WeekPart = { start: string; end: string; days: number }

export function weeksInMonth(key: string): WeekPart[] {
  const { year, month } = splitMonth(key)
  const weeks: WeekPart[] = []
  for (let day = 1; day <= daysInMonth(key); day++) {
    const iso = `${key}-${String(day).padStart(2, '0')}`
    const isMonday = new Date(year, month - 1, day).getDay() === 1
    if (weeks.length === 0 || isMonday) weeks.push({ start: iso, end: iso, days: 0 })
    const week = weeks[weeks.length - 1]
    week.end = iso
    week.days += 1
  }
  return weeks
}

// For example "1-7 Dec", or "29 Dec" for a single day.
export function weekLabel(week: WeekPart): string {
  const first = Number(week.start.slice(8))
  const last = Number(week.end.slice(8))
  const monthName = shortMonthLabel(week.start.slice(0, 7))
  return first === last ? `${first} ${monthName}` : `${first}-${last} ${monthName}`
}

// Financial quarters: Q1 Jul-Sep, Q2 Oct-Dec, Q3 Jan-Mar, Q4 Apr-Jun.
function quarterIndex(key: string): number {
  return Math.floor(((splitMonth(key).month - 7 + 12) % 12) / 3)
}

export function quarterMonths(key: string): string[] {
  const first = addMonths(key, -(((splitMonth(key).month - 7 + 12) % 12) % 3))
  return [first, addMonths(first, 1), addMonths(first, 2)]
}

// For example "Q2 FY 2026-27 (Oct-Dec)".
export function quarterLabel(key: string): string {
  const [first, , last] = quarterMonths(key)
  return `Q${quarterIndex(key) + 1} ${financialYearLabel(financialYearOf(key))} (${shortMonthLabel(first)}-${shortMonthLabel(last)})`
}
