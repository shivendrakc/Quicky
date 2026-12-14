-- Consultant codes and "left" status, and payment method on sales.

-- ── Consultants ─────────────────────────────────────────────────────────
-- Each consultant has a code (for example 952), unique per store. Left blank only on
-- consultants added before codes existed, until someone fills it in.
-- A consultant who has left keeps their sales but is no longer offered on the sale form.
alter table public.consultants
  add column code text check (code is null or btrim(code) <> ''),
  add column active boolean not null default true;

create unique index consultants_store_code_key on public.consultants (store_id, code);

-- ── Payment method ──────────────────────────────────────────────────────
-- Cash, EFTPOS, payment link, or other (typed in). Blank only on older sales.
-- A payment link sale is flagged 24 hours after it is logged until someone confirms the
-- payment arrived (payment_received_at and payment_received_by_id).
alter table public.orders
  add column payment_method text check (payment_method in ('cash', 'eftpos', 'payment_link', 'other')),
  add column payment_other text,
  add column payment_link text,
  add column payment_received_at timestamptz,
  add column payment_received_by_id bigint references public.consultants (id) on delete restrict,
  add constraint orders_payment_other check (payment_method = 'other' or payment_other is null),
  add constraint orders_payment_link check (payment_method = 'payment_link' or payment_link is null),
  add constraint orders_payment_received_by_needs_time check (payment_received_by_id is null or payment_received_at is not null);
