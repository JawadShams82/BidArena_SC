-- The remaining tables in ARCHITECTURE.md section 4, with the limits and access
-- rules in section 7.
--
-- Refusals raised here use a code as the message (for example SETUP_LOCKED).
-- The app turns codes into words in src/lib/auction/error-messages.ts.

-- Who is asking ---------------------------------------------------------------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Auctions --------------------------------------------------------------------

alter table public.auctions
  add constraint auctions_name_not_blank check (btrim(name) <> ''),
  add constraint auctions_budget_positive check (budget > 0),
  add constraint auctions_min_squad_positive check (min_squad > 0),
  add constraint auctions_max_squad_not_below_min check (max_squad >= min_squad),
  add constraint auctions_min_base_price_positive check (min_base_price > 0),
  add constraint auctions_increment_positive check (increment > 0);

-- R21: at most one auction is live or paused.
create unique index auctions_one_active
  on public.auctions ((true)) where status in ('live', 'paused');

-- Teams and players -----------------------------------------------------------

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete cascade,
  name text not null constraint teams_name_not_blank check (btrim(name) <> ''),
  manager_id uuid references public.profiles (id) on delete restrict,
  constraint teams_one_per_manager unique (auction_id, manager_id)
);
create index teams_manager_id on public.teams (manager_id);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete cascade,
  name text not null constraint players_name_not_blank check (btrim(name) <> ''),
  department text not null
    constraint players_department_not_blank check (btrim(department) <> ''),
  photo_path text,
  base_price integer not null,
  -- Lets lots check that the player is in the same auction.
  unique (id, auction_id)
);
create index players_auction_id on public.players (auction_id);

-- Lots, bids and actions ------------------------------------------------------

create type public.lot_status as enum ('open', 'sold', 'unsold', 'cancelled');

create table public.lots (
  id uuid primary key default gen_random_uuid(),
  auction_id uuid not null references public.auctions (id) on delete restrict,
  player_id uuid not null,
  status public.lot_status not null default 'open',
  ends_at timestamptz,
  remaining_ms integer check (remaining_ms >= 0),
  current_bid_id uuid,
  unique (id, auction_id),
  foreign key (player_id, auction_id)
    references public.players (id, auction_id) on delete restrict,
  -- An open lot is either counting down or paused, never both or neither.
  constraint lots_open_has_one_timer
    check (status <> 'open' or num_nonnulls(ends_at, remaining_ms) = 1),
  constraint lots_sold_has_bid
    check (status <> 'sold' or current_bid_id is not null)
);
create index lots_player_id on public.lots (player_id);
create unique index lots_one_open_per_auction
  on public.lots (auction_id) where status = 'open';
create unique index lots_one_sale_per_player
  on public.lots (player_id) where status = 'sold';

create table public.bids (
  id uuid primary key default gen_random_uuid(),
  lot_id uuid not null references public.lots (id) on delete restrict,
  team_id uuid not null references public.teams (id) on delete restrict,
  amount integer not null check (amount > 0),
  created_at timestamptz not null default clock_timestamp(),
  voided_at timestamptz,
  unique (id, lot_id)
);
create index bids_team_id on public.bids (team_id);
-- A second guard behind place_bid: two bids can never hold the same amount.
create unique index bids_one_per_amount
  on public.bids (lot_id, amount) where voided_at is null;

alter table public.lots
  add constraint lots_current_bid_in_same_lot
  foreign key (current_bid_id, id) references public.bids (id, lot_id);

create type public.action_type as enum
  ('open_lot', 'bid', 'close_bidding', 'mark_sold', 'mark_unsold');

create table public.actions (
  -- A counter rather than a random id, because Undo needs the exact order.
  id bigint generated always as identity primary key,
  auction_id uuid not null references public.auctions (id) on delete restrict,
  type public.action_type not null,
  lot_id uuid not null,
  bid_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  undone_at timestamptz,
  foreign key (lot_id, auction_id)
    references public.lots (id, auction_id) on delete restrict,
  foreign key (bid_id, lot_id) references public.bids (id, lot_id),
  constraint actions_bid_has_bid check (type <> 'bid' or bid_id is not null)
);
create index actions_newest on public.actions (auction_id, id desc);

-- Rules that need more than one row -------------------------------------------

-- Runs as the caller, so that current_user tells an admin's direct edit apart
-- from a database function.
create function public.guard_auction() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.status <> 'draft' then
    -- R23 and ARCHITECTURE.md section 7, for everyone.
    if (new.sport, new.budget, new.min_squad, new.max_squad, new.min_base_price)
       is distinct from
       (old.sport, old.budget, old.min_squad, old.max_squad, old.min_base_price)
    then
      raise exception 'SETUP_LOCKED';
    end if;
    -- After Start the increment changes only through set_increment (R12).
    if new.increment <> old.increment and current_user = 'authenticated' then
      raise exception 'SETUP_LOCKED';
    end if;
  end if;

  if new.min_base_price > old.min_base_price and exists (
    select from public.players
    where auction_id = new.id and base_price < new.min_base_price
  ) then
    raise exception 'BASE_PRICE_TOO_LOW';
  end if;

  -- Every change tells browsers to refresh (R4), so no change can forget to.
  new.version := old.version + 1;
  return new;
end;
$$;

create trigger guard_auction before update on public.auctions
  for each row execute function public.guard_auction();

-- Locks the auction, so a change to a team or player cannot slip past Start or
-- a price change happening at the same moment. It also increases the version.
create function public.touch_auction(auction_id uuid) returns public.auctions
language sql security definer set search_path = ''
as $$
  update public.auctions set version = version
  where id = touch_auction.auction_id
  returning *;
$$;

create function public.guard_team() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions;
begin
  auction := public.touch_auction(coalesce(new.auction_id, old.auction_id));

  -- Start checks the setup against the number of teams, so that number is fixed.
  -- The auction is already gone when a draft is deleted with its teams.
  if tg_op <> 'UPDATE' and auction.status <> 'draft' then
    raise exception 'SETUP_LOCKED';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.manager_id is not null and not exists (
    select from public.profiles where id = new.manager_id and role = 'manager'
  ) then
    raise exception 'NOT_A_MANAGER';
  end if;
  return new;
end;
$$;

create trigger guard_team before insert or update or delete on public.teams
  for each row execute function public.guard_team();

create function public.guard_player() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions;
begin
  auction := public.touch_auction(coalesce(new.auction_id, old.auction_id));

  -- R20: once offered, a player stays, at the same base price.
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and new.base_price <> old.base_price) then
    if exists (select from public.lots where player_id = old.id) then
      raise exception 'PLAYER_ALREADY_OFFERED';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;

  if new.base_price < auction.min_base_price then
    raise exception 'BASE_PRICE_TOO_LOW';
  end if;
  return new;
end;
$$;

create trigger guard_player before insert or update or delete on public.players
  for each row execute function public.guard_player();

revoke execute on function
  public.guard_auction(), public.touch_auction(uuid),
  public.guard_team(), public.guard_player()
from public, anon, authenticated;

-- Access ----------------------------------------------------------------------

alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.lots enable row level security;
alter table public.bids enable row level security;
alter table public.actions enable row level security;

-- Start from nothing, then open only what section 7 allows.
revoke all on table
  public.auctions, public.teams, public.players,
  public.lots, public.bids, public.actions
from anon, authenticated;
-- Lots, bids and actions change only through functions, so not even the server
-- key may write them directly.
revoke insert, update, delete, truncate on table
  public.lots, public.bids, public.actions
from service_role;

grant select on table public.auctions to anon, authenticated;
-- No grant covers status or version, so only functions can change those.
grant insert (name, sport, budget, min_squad, max_squad, min_base_price, increment),
      update (name, sport, budget, min_squad, max_squad, min_base_price, increment),
      delete
  on table public.auctions to authenticated;
grant select, delete,
      insert (auction_id, name, manager_id),
      update (name, manager_id)
  on table public.teams to authenticated;
grant select, delete,
      insert (auction_id, name, department, photo_path, base_price),
      update (name, department, photo_path, base_price)
  on table public.players to authenticated;

create policy "Anyone can read auctions that are not drafts"
  on public.auctions for select to anon, authenticated
  using (status <> 'draft');
create policy "Admins can read every auction"
  on public.auctions for select to authenticated
  using ((select public.is_admin()));
create policy "Admins can create auctions"
  on public.auctions for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins can edit auctions"
  on public.auctions for update to authenticated
  using ((select public.is_admin()));
create policy "Admins can delete drafts"
  on public.auctions for delete to authenticated
  using (status = 'draft' and (select public.is_admin()));

create policy "Admins can manage teams"
  on public.teams for all to authenticated
  using ((select public.is_admin()));
create policy "Admins can manage players"
  on public.players for all to authenticated
  using ((select public.is_admin()));

-- Player photos ---------------------------------------------------------------

-- Public means anyone with a photo's address can see it. Nobody can list them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'player-photos', 'player-photos', true, 2097152,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "Admins can manage player photos"
  on storage.objects for all to authenticated
  using (bucket_id = 'player-photos' and (select public.is_admin()));
