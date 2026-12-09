-- Shift-based consultant targets (CLAUDE.md section 10b). Shifts are recorded per consultant per
-- month; the monthly target is calculated from them, not stored.

create table consultant_shifts (
  id bigint generated always as identity primary key,
  store_id bigint not null references stores (id),
  consultant_id bigint not null references consultants (id) on delete cascade,
  year integer not null,
  month integer not null check (month between 1 and 12),
  weekday_shifts integer not null default 0 check (weekday_shifts >= 0),
  weekend_shifts integer not null default 0 check (weekend_shifts >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (consultant_id, year, month)
);

-- One row per store: how much a weekday and a weekend shift count for.
create table target_settings (
  id bigint generated always as identity primary key,
  store_id bigint not null unique references stores (id),
  weekday_weight numeric(6, 2) not null default 1 check (weekday_weight >= 0),
  weekend_weight numeric(6, 2) not null default 1 check (weekend_weight >= 0),
  updated_at timestamptz not null default now()
);

insert into target_settings (store_id) select id from stores;

alter table consultant_shifts enable row level security;
alter table target_settings enable row level security;

create policy "authenticated full access" on consultant_shifts
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "authenticated full access" on target_settings
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- Reuses set_updated_at() from 20261209000000.
create trigger consultant_shifts_set_updated_at
  before update on consultant_shifts
  for each row execute function set_updated_at();
create trigger target_settings_set_updated_at
  before update on target_settings
  for each row execute function set_updated_at();
