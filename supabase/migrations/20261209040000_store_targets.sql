-- Store sales-value target per month (CLAUDE.md section 10a). The yearly target is the sum of
-- the 12 months of a financial year (1 July to 30 June); weekly targets are derived, not stored.

create table store_targets (
  id bigint generated always as identity primary key,
  store_id bigint not null references stores (id),
  year integer not null,
  month integer not null check (month between 1 and 12),
  target_value numeric(12, 2) not null check (target_value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (store_id, year, month)
);

alter table store_targets enable row level security;

create policy "authenticated full access" on store_targets
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Reuses set_updated_at() from 20261209000000.
create trigger store_targets_set_updated_at
  before update on store_targets
  for each row execute function set_updated_at();
