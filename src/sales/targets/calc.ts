import { daysInMonth, quarterMonths, splitMonth } from '../months'
import { dayCountsMonth, shiftsMonth, type ConsultantShifts, type MonthDayCounts, type TargetSettings } from './api'

// Consultant targets and commission (CLAUDE.md section 10b), from "Commission Target-FYSHWICK.xlsx".
// Every rule lives in this file.
//
// Monthly target:
//   1. The store's monthly budget is split between weekdays and weekend days. A weekend day counts as
//      `weekend_ratio` weekdays (2.5): weekday pool = budget x W / (W + ratio x E), weekend pool = the rest.
//   2. Each pool is shared over the shifts the team works that month: $ per weekday shift = weekday pool
//      / total weekday shifts, and the same for weekend shifts.
//   3. A consultant's target = (their weekday shifts x $ per weekday shift + their weekend shifts x $ per
//      weekend shift) x (1 + hurdle) x (1 + their loading). The hurdle (7%) covers B2B and telephone sales,
//      so the team's targets add up to the store budget plus 7%.
// Commission:
//   - Monthly: 1% of the month's sales when the monthly target is reached, plus $10 per Guardsman sale.
//   - Quarterly stretch: 0.5% / 1% / 1.5% of the quarter's sales at 125% / 150% / 175% of the quarterly
//     target (the sum of the three monthly targets). Only the highest level reached is paid.

export type TargetInputs = {
  storeTargets: Map<string, number>
  shifts: ConsultantShifts[]
  settings: TargetSettings
  dayCounts: MonthDayCounts[]
}

export type DayCounts = { weekday: number; weekend: number; adjusted: boolean }

// Mon-Fri and Sat-Sun days in a month (YYYY-MM).
export function calendarDayCounts(month: string): { weekday: number; weekend: number } {
  const { year, month: m } = splitMonth(month)
  let weekend = 0
  for (let day = 1; day <= daysInMonth(month); day++) {
    const weekdayIndex = new Date(Date.UTC(year, m - 1, day)).getUTCDay()
    if (weekdayIndex === 0 || weekdayIndex === 6) weekend += 1
  }
  return { weekday: daysInMonth(month) - weekend, weekend }
}

// The month's day counts: the adjusted ones if saved, otherwise the calendar's.
export function dayCounts(inputs: TargetInputs, month: string): DayCounts {
  const saved = inputs.dayCounts.find((d) => dayCountsMonth(d) === month)
  return saved ? { weekday: saved.weekday_days, weekend: saved.weekend_days, adjusted: true } : { ...calendarDayCounts(month), adjusted: false }
}

export type ShiftValues = {
  budget: number
  weekdayPool: number
  weekendPool: number
  weekdayShifts: number
  weekendShifts: number
  // Null when nobody works that kind of shift this month.
  perWeekdayShift: number | null
  perWeekendShift: number | null
}

// What one weekday and one weekend shift are worth this month. Null without a store target.
export function shiftValues(inputs: TargetInputs, month: string): ShiftValues | null {
  const budget = inputs.storeTargets.get(month)
  if (budget === undefined) return null
  const days = dayCounts(inputs, month)
  const ratio = Number(inputs.settings.weekend_ratio)
  const weightedDays = days.weekday + ratio * days.weekend
  if (weightedDays === 0) return null
  const monthShifts = inputs.shifts.filter((s) => shiftsMonth(s) === month)
  const weekdayShifts = monthShifts.reduce((sum, s) => sum + s.weekday_shifts, 0)
  const weekendShifts = monthShifts.reduce((sum, s) => sum + s.weekend_shifts, 0)
  const weekdayPool = (budget * days.weekday) / weightedDays
  const weekendPool = (budget * ratio * days.weekend) / weightedDays
  return {
    budget,
    weekdayPool,
    weekendPool,
    weekdayShifts,
    weekendShifts,
    perWeekdayShift: weekdayShifts > 0 ? weekdayPool / weekdayShifts : null,
    perWeekendShift: weekendShifts > 0 ? weekendPool / weekendShifts : null,
  }
}

// A consultant's monthly target. Null when the store target or their shifts are missing.
export function monthlyTarget(inputs: TargetInputs, consultantId: number, month: string): number | null {
  const own = inputs.shifts.find((s) => s.consultant_id === consultantId && shiftsMonth(s) === month)
  const values = shiftValues(inputs, month)
  if (!own || !values) return null
  const base = own.weekday_shifts * (values.perWeekdayShift ?? 0) + own.weekend_shifts * (values.perWeekendShift ?? 0)
  const target = base * (1 + Number(inputs.settings.hurdle)) * (1 + Number(own.loading))
  return Math.round(target * 100) / 100
}

// The quarterly target is the sum of the quarter's three monthly targets.
export function quarterTarget(inputs: TargetInputs, consultantId: number, month: string): { target: number; missing: string[] } {
  let cents = 0
  const missing: string[] = []
  for (const m of quarterMonths(month)) {
    const target = monthlyTarget(inputs, consultantId, m)
    if (target === null) missing.push(m)
    else cents += Math.round(target * 100)
  }
  return { target: cents / 100, missing }
}

export const MONTHLY_RATE = 0.01
export const GUARDSMAN_BONUS = 10

export type MonthlyCommission = { reached: boolean; sales: number; guardsman: number; total: number }

// Paid monthly: 1% of the month's sales once the target is reached, plus $10 per Guardsman sale either way.
export function monthlyCommission(sales: number, target: number | null, guardsmanSales: number): MonthlyCommission {
  const reached = target !== null && target > 0 && sales >= target
  const salesPart = reached ? Math.round(sales * MONTHLY_RATE * 100) / 100 : 0
  const guardsman = guardsmanSales * GUARDSMAN_BONUS
  return { reached, sales: salesPart, guardsman, total: salesPart + guardsman }
}

// Quarterly stretch levels: reaching a share of the quarterly target earns a rate on the quarter's sales.
export const STRETCH_TIERS = [
  { name: 'Stretch', reach: 1.25, rate: 0.005 },
  { name: 'Stretch +', reach: 1.5, rate: 0.01 },
  { name: 'Super Stretch', reach: 1.75, rate: 0.015 },
] as const

export type StretchTier = (typeof STRETCH_TIERS)[number]

// Paid quarterly. Stretch payments do not stack: only the highest level reached applies.
export function stretchCommission(sales: number, target: number): { tier: StretchTier | null; amount: number; next: StretchTier | null } {
  const ratio = target > 0 ? sales / target : 0
  const reached = STRETCH_TIERS.filter((t) => ratio >= t.reach)
  const tier = reached[reached.length - 1] ?? null
  return {
    tier,
    amount: tier ? Math.round(sales * tier.rate * 100) / 100 : 0,
    next: STRETCH_TIERS.find((t) => ratio < t.reach) ?? null,
  }
}

export function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`
}
