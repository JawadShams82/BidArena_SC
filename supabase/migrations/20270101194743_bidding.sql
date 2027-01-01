-- T12: placing a bid (R2, R3, R6, R17, R24, R25).

-- The only amount that place_bid accepts now. The screens show this same value.
-- A bigint, because a very large bid plus the increment may not fit an integer.
create function public.next_bid(lot_id uuid) returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(b.amount::bigint + a.increment, p.base_price)
  from public.lots l
  join public.auctions a on a.id = l.auction_id
  join public.players p on p.id = l.player_id
  left join public.bids b on b.id = l.current_bid_id
  where l.id = next_bid.lot_id;
$$;

create function public.place_bid(lot_id uuid, amount integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions;
  lot public.lots;
  bidder uuid;
  budget record;
  moment timestamptz;
  new_bid uuid;
begin
  -- The team comes from the login, never from the request (R17). Its row is
  -- locked before the auction, in the same order as when an admin edits a team,
  -- so that the two can never wait for each other.
  select t.id into bidder
  from public.lots l
  join public.teams t on t.auction_id = l.auction_id
  where l.id = place_bid.lot_id and t.manager_id = (select auth.uid())
  for key share of t;
  if not found then
    raise exception 'FORBIDDEN';
  end if;

  -- From here one bid is handled at a time, and the next one sees its result.
  select a.* into auction from public.auctions a
  where a.id = (select l.auction_id from public.lots l where l.id = place_bid.lot_id)
  for update;
  if auction.status <> 'live' then
    raise exception 'NOT_LIVE';
  end if;

  select l.* into lot from public.lots l where l.id = place_bid.lot_id;
  -- Read only now: a bid that had to wait may have run out of time.
  moment := clock_timestamp();
  if lot.status <> 'open' or lot.ends_at <= moment then
    raise exception 'BIDDING_CLOSED';
  end if;
  if exists (
    select from public.bids b where b.id = lot.current_bid_id and b.team_id = bidder
  ) then
    raise exception 'ALREADY_HIGHEST';
  end if;

  select * into budget from public.team_budgets(auction.id) t where t.team_id = bidder;
  if budget.players_owned >= auction.max_squad then
    raise exception 'SQUAD_FULL';
  end if;
  if amount is distinct from public.next_bid(lot.id) then
    raise exception 'OUTBID';
  end if;
  if amount > budget.max_bid then
    raise exception 'OVER_MAX_BID';
  end if;

  insert into public.bids (lot_id, team_id, amount, created_at)
  values (lot.id, bidder, place_bid.amount, moment)
  returning id into new_bid;
  -- R24: with less than 15 seconds left, the timer goes back to 15.
  update public.lots l set
    current_bid_id = new_bid,
    ends_at = greatest(l.ends_at, moment + interval '15 seconds')
  where l.id = lot.id;
  insert into public.actions (auction_id, type, lot_id, bid_id)
  values (auction.id, 'bid', lot.id, new_bid);
  perform public.touch_auction(auction.id);
end;
$$;

-- The same as before, with next_bid added.
create or replace function public.get_auction_state(auction_id uuid) returns jsonb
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
        'next_bid', public.next_bid(l.id),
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

revoke execute on function public.next_bid(uuid), public.place_bid(uuid, integer)
from public, anon, authenticated, service_role;
-- Refuses everyone without a team in the auction itself.
grant execute on function public.place_bid(uuid, integer) to authenticated;
