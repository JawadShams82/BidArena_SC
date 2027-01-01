-- T10: starting, pausing, resuming and ending an auction (R10), and the state
-- every live screen shows. Rules are in ARCHITECTURE.md sections 5 and 6.

-- Shared by every admin action on an auction: checks the caller, then locks the
-- auction row, so that two actions can never run at the same moment.
create function public.lock_auction_as_admin(auction_id uuid) returns public.auctions
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  select * into auction from public.auctions
  where id = lock_auction_as_admin.auction_id for update;
  if not found then
    raise exception 'NOT_FOUND';
  end if;
  return auction;
end;
$$;

-- Everything that stops this auction from starting, as a JSON list (R23, R25).
create function public.setup_problems(auction_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with found as (
    select a.budget, a.min_squad,
      a.min_squad::bigint * a.min_base_price as cheapest_squad,
      (select count(*) from public.teams t where t.auction_id = a.id) as teams,
      (select count(*) from public.players p where p.auction_id = a.id) as players,
      (select jsonb_agg(t.name order by t.name) from public.teams t
       where t.auction_id = a.id and t.manager_id is null) as no_manager
    from public.auctions a where a.id = setup_problems.auction_id
  ), problems (position, problem) as (
    select 1, jsonb_build_object('code', 'TOO_FEW_TEAMS', 'needed', 2, 'found', teams)
      from found where teams < 2
    union all
    select 2, jsonb_build_object('code', 'TEAMS_WITHOUT_MANAGER', 'teams', no_manager)
      from found where no_manager is not null
    union all
    select 3, jsonb_build_object(
        'code', 'TOO_FEW_PLAYERS', 'needed', teams * min_squad, 'found', players)
      from found where players < teams * min_squad
    union all
    select 4, jsonb_build_object(
        'code', 'BUDGET_TOO_LOW', 'needed', cheapest_squad, 'found', budget)
      from found where budget < cheapest_squad
  )
  select coalesce(jsonb_agg(problem order by position), '[]') from problems;
$$;

create function public.start_auction(auction_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
  problems jsonb;
begin
  if auction.status <> 'draft' then
    raise exception 'ALREADY_STARTED';
  end if;
  problems := public.setup_problems(auction.id);
  if problems <> '[]' then
    raise exception 'SETUP_INVALID' using detail = problems::text;
  end if;

  -- The index auctions_one_active decides, even if two auctions start at once.
  begin
    update public.auctions set status = 'live' where id = auction.id;
  exception when unique_violation then
    raise exception 'AUCTION_ALREADY_ACTIVE';
  end;
end;
$$;

-- Time is read only after the lock is held: now() would be the moment this
-- request began, which is too early if it had to wait.
create function public.pause_auction(auction_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
begin
  if auction.status <> 'live' then
    raise exception 'NOT_LIVE';
  end if;
  update public.lots l set
    remaining_ms = greatest(
      0, ceil(extract(epoch from l.ends_at - clock_timestamp()) * 1000)),
    ends_at = null
  where l.auction_id = auction.id and l.status = 'open';
  update public.auctions set status = 'paused' where id = auction.id;
end;
$$;

create function public.resume_auction(auction_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
begin
  if auction.status <> 'paused' then
    raise exception 'NOT_PAUSED';
  end if;
  update public.lots l set
    ends_at = clock_timestamp() + l.remaining_ms * interval '1 millisecond',
    remaining_ms = null
  where l.auction_id = auction.id and l.status = 'open';
  update public.auctions set status = 'live' where id = auction.id;
end;
$$;

create function public.end_auction(auction_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
begin
  if auction.status not in ('live', 'paused') then
    raise exception 'NOT_LIVE';
  end if;
  if exists (
    select from public.lots l where l.auction_id = auction.id and l.status = 'open'
  ) then
    raise exception 'LOT_ALREADY_OPEN';
  end if;
  update public.auctions set status = 'ended' where id = auction.id;
end;
$$;

-- The budget rule (R7, R25). The only place it is written, so the screens and
-- place_bid can never disagree.
create function public.team_budgets(auction_id uuid)
returns table (team_id uuid, players_owned integer, budget_left integer, max_bid integer)
language sql stable security definer set search_path = ''
as $$
  select t.id, bought.players::integer, left_over.points::integer,
    case when bought.players >= a.max_squad then 0
    else greatest(0, left_over.points
      - greatest(0, a.min_squad - bought.players - 1) * a.min_base_price)
    end::integer
  from public.auctions a
  join public.teams t on t.auction_id = a.id
  cross join lateral (
    select count(*) as players, coalesce(sum(b.amount), 0) as spent
    from public.bids b
    join public.lots l on l.current_bid_id = b.id and l.status = 'sold'
    where b.team_id = t.id
  ) bought
  cross join lateral (select a.budget - bought.spent as points) left_over
  where a.id = team_budgets.auction_id;
$$;

-- One query, so every part describes the same moment. Drafts give null, the same
-- as an auction that does not exist.
create function public.get_auction_state(auction_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'server_now', clock_timestamp(),
    'auction', to_jsonb(a),
    'lot', (
      select jsonb_build_object(
        'id', l.id,
        'ends_at', l.ends_at,
        'remaining_ms', l.remaining_ms,
        'player', jsonb_build_object(
          'id', p.id, 'name', p.name, 'department', p.department,
          'photo_path', p.photo_path, 'base_price', p.base_price),
        'bids', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', b.id, 'team_id', b.team_id,
            'amount', b.amount, 'created_at', b.created_at
          ) order by b.amount desc), '[]')
          from public.bids b where b.lot_id = l.id and b.voided_at is null))
      from public.lots l
      join public.players p on p.id = l.player_id
      where l.auction_id = a.id and l.status = 'open'),
    'teams', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id,
        'name', t.name,
        'players_owned', budget.players_owned,
        'budget_left', budget.budget_left,
        'max_bid', budget.max_bid,
        'squad', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', p.id, 'name', p.name, 'price', b.amount
          ) order by p.name, p.id), '[]')
          from public.lots l
          join public.bids b on b.id = l.current_bid_id
          join public.players p on p.id = l.player_id
          where b.team_id = t.id and l.status = 'sold')
      ) order by t.name, t.id), '[]')
      from public.teams t
      join public.team_budgets(a.id) budget on budget.team_id = t.id))
  from public.auctions a
  where a.id = get_auction_state.auction_id and a.status <> 'draft';
$$;

-- Who can call what. Supabase opens new functions to everyone, so close first.
revoke execute on function
  public.lock_auction_as_admin(uuid), public.setup_problems(uuid),
  public.team_budgets(uuid), public.get_auction_state(uuid),
  public.start_auction(uuid), public.pause_auction(uuid),
  public.resume_auction(uuid), public.end_auction(uuid)
from public, anon, authenticated, service_role;
grant execute on function public.get_auction_state(uuid) to anon, authenticated;
-- These refuse everyone but an admin themselves.
grant execute on function
  public.start_auction(uuid), public.pause_auction(uuid),
  public.resume_auction(uuid), public.end_auction(uuid)
to authenticated;
