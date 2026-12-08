-- Consultants list (CLAUDE.md section 6a). Sales link to consultants by id, so a rename
-- shows on every past sale and a consultant with sales cannot be deleted.
-- Consultant, entered by and audited by all pick from this list.

create table consultants (
  id bigint generated always as identity primary key,
  store_id bigint not null references stores (id),
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now()
);

create unique index consultants_store_name_key on consultants (store_id, lower(name));

alter table consultants enable row level security;

create policy "authenticated full access" on consultants
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- ── Fill the list from names already on sales ───────────────────────────
-- 'Unknown' was only ever a placeholder for entered by and audited by (see 20261209000000).
insert into consultants (store_id, name)
select distinct on (store_id, lower(name)) store_id, name
from (
  select store_id, btrim(consultant) as name from orders
  union all
  select store_id, btrim(entered_by) from orders where lower(btrim(entered_by)) <> 'unknown'
  union all
  select store_id, btrim(audited_by) from orders where lower(btrim(audited_by)) <> 'unknown'
) names
where name <> ''
order by store_id, lower(name), name;

-- ── Link sales to consultants ───────────────────────────────────────────
alter table orders
  add column consultant_id bigint references consultants (id) on delete restrict,
  add column entered_by_id bigint references consultants (id) on delete restrict,
  add column audited_by_id bigint references consultants (id) on delete restrict;

update orders o set consultant_id = c.id
from consultants c
where c.store_id = o.store_id and lower(c.name) = lower(btrim(o.consultant));

update orders o set entered_by_id = c.id
from consultants c
where c.store_id = o.store_id and lower(c.name) = lower(btrim(o.entered_by));

update orders o set audited_by_id = c.id
from consultants c
where c.store_id = o.store_id and lower(c.name) = lower(btrim(o.audited_by));

-- Every sale has a consultant. Entered by and audited by stay blank on older sales
-- that only had the 'Unknown' placeholder; the form requires them from now on.
alter table orders alter column consultant_id set not null;

-- An audit always has a time; older audits may have no name.
alter table orders
  drop constraint orders_audit_pair,
  add constraint orders_audited_by_needs_time check (audited_by_id is null or audited_at is not null);

-- ── Replace the old name columns ────────────────────────────────────────
alter table orders
  drop column consultant,
  drop column entered_by,
  drop column audited_by;

create index orders_consultant_id_idx on orders (consultant_id);
create index orders_entered_by_id_idx on orders (entered_by_id);
create index orders_audited_by_id_idx on orders (audited_by_id);
