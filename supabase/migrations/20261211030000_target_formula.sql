-- The real target formula from "Commission Target-FYSHWICK.xlsx" (CLAUDE.md section 10b), replacing the
-- placeholder shift weights.

-- ── Store settings ──────────────────────────────────────────────────────
-- weekend_ratio: one weekend day is worth this many weekdays when the store budget is split (2.5).
-- hurdle: every individual target is raised by this share (0.07 = 7%) to cover B2B and telephone sales.
-- The placeholder weights are no longer used. DESTRUCTIVE: drops weekday_weight and weekend_weight.
alter table target_settings
  drop column weekday_weight,
  drop column weekend_weight,
  add column weekend_ratio numeric(6, 2) not null default 2.5 check (weekend_ratio > 0),
  add column hurdle numeric(6, 4) not null default 0.07 check (hurdle >= 0);

-- ── Loading ─────────────────────────────────────────────────────────────
-- Raises one consultant's target for one month by this share (0.2 = 20%). 0 for none.
alter table consultant_shifts
  add column loading numeric(6, 4) not null default 0 check (loading >= 0);

-- ── Day counts ──────────────────────────────────────────────────────────
-- Weekday (Mon-Fri) and weekend (Sat-Sun) days in a month come from the calendar. A row here replaces
-- them for one month, for example to count a public holiday as a weekend day.
create table month_day_counts (
  id bigint generated always as identity primary key,
  store_id bigint not null references stores (id),
  year integer not null,
  month integer not null check (month between 1 and 12),
  weekday_days integer not null check (weekday_days >= 0),
  weekend_days integer not null check (weekend_days >= 0),
  updated_at timestamptz not null default now(),
  unique (store_id, year, month),
  check (weekday_days + weekend_days between 1 and 31)
);

alter table month_day_counts enable row level security;

create policy "authenticated full access" on month_day_counts
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Reuses set_updated_at() from 20261209000000.
create trigger month_day_counts_set_updated_at
  before update on month_day_counts
  for each row execute function set_updated_at();
