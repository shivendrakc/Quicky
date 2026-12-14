-- Fresh start (decided 2026-12-11). The imported spreadsheet data is not reliable, so the app starts fresh
-- from the official FY27 written sales up to 11 Dec 2026.
--
-- 1. Cleans the consultant list (merges KC into K C, sets codes): K C 952, Eusha 899, Phyu 1055,
--    Manin 1000, Imara 1086 (left).
-- 2. DESTRUCTIVE: permanently deletes every sale whose notes start with "[Imported]" (the November and
-- December seeds). Sales logged in the app by hand are kept. Consultants are kept.
-- 3. Enters the official FY27 opening balances to 11 Dec 2026 (store total $1,722,609.14):
--    K C $657,982.69, Eusha $441,137.65, Phyu $439,870.22, Manin $113,361.00, Former consultants $70,257.58.
--    Running it again replaces them with the same figures.
-- Needs migrations 20261211010000 and 20261211020000. One transaction: if anything fails, nothing changes.

begin;

-- Consultants: merge duplicates and set codes, one person at a time.
do $$
declare
  p record;
  sid bigint;
  keep bigint;
begin
  select id into strict sid from stores where name = 'Fyshwick';
  for p in
    select * from (values
      ('kc', 'k c', 'K C', '952', true),
      ('eusha', 'eusha', 'Eusha', '899', true),
      ('phyu', 'phyu', 'Phyu', '1055', true),
      ('mj', 'manin', 'Manin', '1000', true),
      ('imara', 'imara', 'Imara', '1086', false)
    ) as v (old_name, new_name, new_display, new_code, is_active)
  loop
    -- Keep the consultant already using the final name, otherwise the oldest.
    select c.id into keep
    from consultants c
    where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name)
    order by lower(c.name) = p.new_name desc, c.id
    limit 1;
    continue when keep is null;

    -- Move everything from any duplicate onto the kept consultant, then remove the empty duplicate.
    update orders set consultant_id = keep
      where consultant_id in (select c.id from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep);
    update orders set entered_by_id = keep
      where entered_by_id in (select c.id from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep);
    update orders set audited_by_id = keep
      where audited_by_id in (select c.id from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep);
    update orders set payment_received_by_id = keep
      where payment_received_by_id in (select c.id from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep);
    update consultant_shifts set consultant_id = keep
      where consultant_id in (select c.id from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep);
    delete from consultants c where c.store_id = sid and lower(c.name) in (p.old_name, p.new_name) and c.id <> keep;

    update consultants set name = p.new_display, code = p.new_code, active = p.is_active where id = keep;
  end loop;
end $$;

delete from orders where notes like '[Imported]%';

insert into opening_balances (store_id, start_year, as_of, consultant_id, amount)
select s.id, 2026, date '2026-12-11', c.id, v.amount
from (values
  ('952', 657982.69),
  ('899', 441137.65),
  ('1055', 439870.22),
  ('1000', 113361.00),
  (null, 70257.58)
) as v (code, amount)
join stores s on s.name = 'Fyshwick'
left join consultants c on c.store_id = s.id and c.code = v.code
on conflict (store_id, start_year, consultant_id) do update set as_of = excluded.as_of, amount = excluded.amount;

commit;

select
  (select count(*) from orders) as sales_left,
  (select sum(amount) from opening_balances where start_year = 2026) as fy27_opening_total,
  (select string_agg(name || ' ' || coalesce(code, 'no code') || case when active then '' else ' (left)' end, ', ' order by name)
     from consultants) as consultants;
