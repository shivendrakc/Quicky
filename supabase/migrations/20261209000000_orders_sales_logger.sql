-- Reshape the live orders table to match CLAUDE.md section 8 (Sales Orders and Log Sale form).
-- Keeps existing rows: matching columns are renamed, new columns are added and backfilled,
-- and only columns with no place in the new form are dropped.

-- ── Renames ─────────────────────────────────────────────────────────────
alter table orders rename column date to sale_date;
alter table orders rename column dining to dining_table;
alter table orders rename column upholstery to sofa;
alter table orders rename column total to total_value;
alter table orders rename column checked_at to audited_at;

alter index orders_date_idx rename to orders_sale_date_idx;
alter index orders_checked_at_idx rename to orders_audited_at_idx;

-- ── New columns ─────────────────────────────────────────────────────────
alter table orders
  add column wholesale boolean not null default false,
  add column guardsman_dining_table boolean not null default false,
  add column guardsman_sofa boolean not null default false,
  add column delivery_date date,
  add column delivery_date_checked boolean not null default false,
  add column entered_by text,
  add column audited_by text;

-- Carry the old single guardsman value over to the two new flags, only where its category is set.
update orders set guardsman_dining_table = true where guardsman_category = 'dining' and dining_table;
update orders set guardsman_sofa = true where guardsman_category = 'sofa' and sofa;

-- Existing rows have no entered-by name.
update orders set entered_by = 'Unknown' where entered_by is null;
alter table orders alter column entered_by set not null;

-- Rows audited under the old schema have a time but no name.
update orders set audited_by = 'Unknown' where audited_at is not null and audited_by is null;

-- ── Dropped columns (no field for them on the new form) ─────────────────
alter table orders
  drop column guardsman_category,
  drop column decline_sku,
  drop column mto,
  drop column del_type,
  drop column payment_type,
  drop column attention_required;

drop type guardsman_category_enum;
drop type delivery_type_enum;

-- ── Money and rules ─────────────────────────────────────────────────────
alter table orders
  alter column total_value type numeric(12, 2),
  alter column deposit type numeric(12, 2),
  alter column total_value drop default,
  add constraint orders_money_non_negative check (total_value >= 0 and deposit >= 0),
  -- Guardsman only applies when its category is selected.
  add constraint orders_guardsman_dining_table check (not guardsman_dining_table or dining_table),
  add constraint orders_guardsman_sofa check (not guardsman_sofa or sofa),
  -- Audit name and time are recorded together.
  add constraint orders_audit_pair check ((audited_at is null) = (audited_by is null));

-- ── Keep updated_at current on every edit ───────────────────────────────
create or replace function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_set_updated_at
  before update on orders
  for each row execute function set_updated_at();

-- ── logged_at is set once on insert and never changes ───────────────────
create or replace function keep_logged_at() returns trigger
language plpgsql as $$
begin
  new.logged_at = old.logged_at;
  return new;
end;
$$;

create trigger orders_keep_logged_at
  before update on orders
  for each row execute function keep_logged_at();
