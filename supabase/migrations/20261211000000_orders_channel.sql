-- Sales channel: was the sale made in the store or online?
-- Online sales count for the consultant (profile, targets and commission)
-- but not towards the store's budget (Store Achievement).
-- Every existing sale was made in the store, so existing rows become 'store'.

alter table public.orders
  add column channel text not null default 'store'
  check (channel in ('store', 'online'));
