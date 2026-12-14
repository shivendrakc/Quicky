import { attachRate, formatPercent, type SalesStats } from './stats'

// The six tiles shared by the consultant profile and store achievement pages: four order counts,
// then Guardsman conversion for sofa and dining table (Guardsman orders over orders in that category).

function Tile({ label, value, detail }: { label: string; value: number | string; detail?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-[var(--text)]/60">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-h)]">{value}</div>
      {detail && <div className="mt-0.5 text-xs text-[var(--text)]/60">{detail}</div>}
    </div>
  )
}

function ConversionTile({ label, guardsman, categoryOrders, category }: { label: string; guardsman: number; categoryOrders: number; category: string }) {
  const rate = attachRate(guardsman, categoryOrders)
  return (
    <Tile
      label={label}
      value={rate === null ? 'n/a' : formatPercent(rate)}
      detail={rate === null ? `No ${category} orders` : `${guardsman} Guardsman of ${categoryOrders} ${category} orders`}
    />
  )
}

export default function StatTiles({ stats }: { stats: SalesStats }) {
  return (
    <div className="grid gap-3 grid-cols-2 lg:grid-cols-3">
      <Tile label="Orders" value={stats.orders} />
      <Tile label="Sofa orders" value={stats.sofa} />
      <Tile label="Dining Table orders" value={stats.diningTable} />
      <Tile label="Casegoods orders" value={stats.casegoods} />
      <ConversionTile label="Sofa Guardsman conversion" guardsman={stats.guardsmanSofa} categoryOrders={stats.sofa} category="sofa" />
      <ConversionTile
        label="Dining Guardsman conversion"
        guardsman={stats.guardsmanDining}
        categoryOrders={stats.diningTable}
        category="dining table"
      />
    </div>
  )
}
