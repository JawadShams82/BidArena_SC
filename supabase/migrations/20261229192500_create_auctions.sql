-- First table of the data model in ARCHITECTURE.md section 4.
-- Limits, access policies and the "one active auction" rule are added in T06.

create type public.sport as enum ('football', 'cricket');
create type public.auction_status as enum ('draft', 'live', 'paused', 'ended');

create table public.auctions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sport public.sport not null,
  status public.auction_status not null default 'draft',
  budget integer not null,
  min_squad integer not null,
  max_squad integer not null,
  min_base_price integer not null,
  increment integer not null,
  version integer not null default 0
);

comment on column public.auctions.version is
  'Increases with every successful change, so that browsers know when to refresh.';

-- Closed to everyone using the app until T06 opens what each role needs.
alter table public.auctions enable row level security;
revoke all on table public.auctions from anon, authenticated;
