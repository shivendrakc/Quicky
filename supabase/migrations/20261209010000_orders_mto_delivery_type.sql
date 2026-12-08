-- Follow-up to 20261209000000: remove Wholesale, add Sofa MTO and delivery type.

alter table orders drop column wholesale;

-- The old delivery_type_enum was dropped by 20261209000000, so the name is free again.
create type delivery_type_enum as enum ('metro', 'service_area', 'out_of_metro', 'pick_up');

alter table orders
  -- Required by the form for every new or edited sale. Existing rows stay blank until edited.
  add column delivery_type delivery_type_enum,
  -- Made to order applies to sofas only.
  add column sofa_mto boolean not null default false,
  add constraint orders_sofa_mto check (not sofa_mto or sofa);
