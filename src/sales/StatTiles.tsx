import { attachRate, formatPercent, type SalesStats } from './stats'

// The six count tiles shared by the consultant profile and store achievement pages.

function Tile({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-h)]">{value}</div>
      {detail && <div className="mt-0.5 text-xs text-[var(--text)]/60">{detail}</div>}
    </div>
  )
}

function guardsmanDetail(guardsman: number, categoryOrders: number, category: string): string {
  const rate = attachRate(guardsman, categoryOrders)
  return rate === null ? `No ${category} orders` : `${guardsman} of ${categoryOrders} ${category} orders (${formatPercent(rate)})`
}

export default function StatTiles({ stats }: { stats: SalesStats }) {
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
      <Tile label="Orders" value={stats.orders} />
      <Tile label="Sofa orders" value={stats.sofa} />
      <Tile label="Dining Table orders" value={stats.diningTable} />
      <Tile label="Casegoods orders" value={stats.casegoods} />
      <Tile
        label="Guardsman Dining"
        value={stats.guardsmanDining}
        detail={guardsmanDetail(stats.guardsmanDining, stats.diningTable, 'dining table')}
      />
      <Tile label="Guardsman Sofa" value={stats.guardsmanSofa} detail={guardsmanDetail(stats.guardsmanSofa, stats.sofa, 'sofa')} />
    </div>
  )
}
