import { quarterMonths } from '../months'
import { shiftsMonth, type ConsultantShifts, type TargetSettings } from './api'

// Consultant targets and quarterly commission (CLAUDE.md section 10b).
//
// PLACEHOLDER: the target formula and the commission base below are stand-ins until the user
// supplies the exact formula. Keep every rule in this file so it can be replaced in one place.

export type TargetInputs = {
  storeTargets: Map<string, number>
  shifts: ConsultantShifts[]
  settings: TargetSettings
}

export function weightedShifts(shifts: Pick<ConsultantShifts, 'weekday_shifts' | 'weekend_shifts'>, settings: TargetSettings): number {
  return shifts.weekday_shifts * Number(settings.weekday_weight) + shifts.weekend_shifts * Number(settings.weekend_weight)
}

// PLACEHOLDER formula: the store's monthly target split between consultants by weighted shifts.
// Null when the store target, this consultant's shifts, or any weighted shifts are missing.
export function monthlyTarget(inputs: TargetInputs, consultantId: number, month: string): number | null {
  const storeTarget = inputs.storeTargets.get(month)
  const monthShifts = inputs.shifts.filter((s) => shiftsMonth(s) === month)
  const own = monthShifts.find((s) => s.consultant_id === consultantId)
  const total = monthShifts.reduce((sum, s) => sum + weightedShifts(s, inputs.settings), 0)
  if (storeTarget === undefined || !own || total === 0) return null
  return Math.round((storeTarget * weightedShifts(own, inputs.settings) * 100) / total) / 100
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

// Quarterly commission tiers: reaching a share of the quarterly target earns a rate.
export const COMMISSION_TIERS = [
  { reach: 1.25, rate: 0.005 },
  { reach: 1.5, rate: 0.01 },
  { reach: 1.75, rate: 0.015 },
] as const

export type CommissionTier = (typeof COMMISSION_TIERS)[number]

// PLACEHOLDER base: the highest tier reached applies to the whole quarterly sales value.
export function commission(sales: number, target: number): { tier: CommissionTier | null; amount: number; next: CommissionTier | null } {
  const ratio = target > 0 ? sales / target : 0
  const reached = COMMISSION_TIERS.filter((t) => ratio >= t.reach)
  const tier = reached[reached.length - 1] ?? null
  return {
    tier,
    amount: tier ? Math.round(sales * tier.rate * 100) / 100 : 0,
    next: COMMISSION_TIERS.find((t) => ratio < t.reach) ?? null,
  }
}

export function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`
}
