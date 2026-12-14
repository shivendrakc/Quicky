-- Opening balances: official written sales for a financial year up to a cut-off date, entered by hand
-- because the app started part way through the year (decided 2026-12-11).
-- One row per consultant, plus one row with no consultant for consultants who have left
-- ("Former consultants"). The store's opening total is the sum of the rows.
-- Sales logged in the app count only after as_of, so nothing is counted twice.

create table opening_balances (
  id bigint generated always as identity primary key,
  store_id bigint not null references stores (id),
  -- Financial year starting 1 July of this year (2026 = FY27).
  start_year integer not null,
  as_of date not null,
  -- Blank for the "Former consultants" row.
  consultant_id bigint references consultants (id) on delete restrict,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique nulls not distinct (store_id, start_year, consultant_id)
);

alter table opening_balances enable row level security;

create policy "authenticated full access" on opening_balances
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
