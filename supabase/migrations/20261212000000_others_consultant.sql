-- "Others": where a departed consultant's history goes when they are deleted (decided 2026-12-12).
-- Deleting a consultant who has left moves their sales, opening balance and shifts onto Others, so the
-- store's numbers keep everything. Each later departure adds onto Others. A deleted consultant cannot
-- be brought back.

-- ── The Others consultant ───────────────────────────────────────────────
-- One per store. Never offered on the sale form (active = false), never edited or deleted.
alter table consultants
  add column is_others boolean not null default false;

create unique index consultants_one_others_per_store on consultants (store_id) where is_others;

insert into consultants (store_id, name, active, is_others)
select s.id, 'Others', false, true
from stores s
where not exists (select 1 from consultants c where c.store_id = s.id and c.is_others);

-- ── Opening balances belong to Others instead of a blank row ────────────
-- The "Former consultants" row (blank consultant) becomes Others' opening balance.
update opening_balances ob
set consultant_id = c.id
from consultants c
where ob.consultant_id is null and c.store_id = ob.store_id and c.is_others;

alter table opening_balances alter column consultant_id set not null;

-- ── Retire a consultant ─────────────────────────────────────────────────
-- Moves everything a consultant who has left holds onto Others, then deletes them. One transaction:
-- if any step fails, nothing changes. Runs with the caller's rights, so row level security applies.
create or replace function retire_consultant(p_consultant_id bigint) returns void
language plpgsql
as $$
declare
  leaver consultants%rowtype;
  others_id bigint;
begin
  select * into leaver from consultants where id = p_consultant_id for update;
  if not found then
    raise exception 'Consultant not found.';
  end if;
  if leaver.is_others then
    raise exception 'Others cannot be deleted.';
  end if;
  if leaver.active then
    raise exception 'Mark % as left before deleting them.', leaver.name;
  end if;

  select id into strict others_id from consultants where store_id = leaver.store_id and is_others;

  -- Sales, and who entered, audited or checked payment on them.
  update orders set consultant_id = others_id where consultant_id = leaver.id;
  update orders set entered_by_id = others_id where entered_by_id = leaver.id;
  update orders set audited_by_id = others_id where audited_by_id = leaver.id;
  update orders set payment_received_by_id = others_id where payment_received_by_id = leaver.id;

  -- Opening balances add onto Others' for the same year.
  insert into opening_balances (store_id, start_year, as_of, consultant_id, amount)
  select store_id, start_year, as_of, others_id, amount from opening_balances where consultant_id = leaver.id
  on conflict (store_id, start_year, consultant_id)
  do update set amount = opening_balances.amount + excluded.amount, as_of = greatest(opening_balances.as_of, excluded.as_of);
  delete from opening_balances where consultant_id = leaver.id;

  -- Shifts add onto Others' for the same month, so everyone else's past targets stay the same.
  insert into consultant_shifts (store_id, consultant_id, year, month, weekday_shifts, weekend_shifts)
  select store_id, others_id, year, month, weekday_shifts, weekend_shifts from consultant_shifts where consultant_id = leaver.id
  on conflict (consultant_id, year, month)
  do update set weekday_shifts = consultant_shifts.weekday_shifts + excluded.weekday_shifts,
                weekend_shifts = consultant_shifts.weekend_shifts + excluded.weekend_shifts;
  delete from consultant_shifts where consultant_id = leaver.id;

  -- The old manual targets table (unused since 2026-12-09) may still reference them.
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'consultant_targets' and column_name = 'consultant_id'
  ) then
    execute 'delete from consultant_targets where consultant_id = $1' using leaver.id;
  end if;

  delete from consultants where id = leaver.id;
end;
$$;
