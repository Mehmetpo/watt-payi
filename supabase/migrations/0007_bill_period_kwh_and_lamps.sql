-- What the bill itself said, so two bills can be compared fairly (price change vs. usage change).
alter table public.bills add column if not exists period_days smallint check (period_days between 1 and 100);
alter table public.bills add column if not exists kwh numeric(10,2) check (kwh > 0);

-- Lighting is counted in lamps, which needs more room than other appliances.
alter table public.bill_items drop constraint if exists bill_items_quantity_check;
alter table public.bill_items add constraint bill_items_quantity_check check (quantity between 1 and 100);
