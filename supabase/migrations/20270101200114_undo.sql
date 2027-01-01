-- T14: Undo (R14). Each row of the undo table in ARCHITECTURE.md section 5 is one
-- branch here.

-- The newest action that is not undone yet, or no row.
create function public.last_action(auction_id uuid) returns setof public.actions
language sql stable security definer set search_path = ''
as $$
  select x.* from public.actions x
  where x.auction_id = last_action.auction_id and x.undone_at is null
  order by x.id desc limit 1;
$$;

-- The caller names the action it wants to undo. If something else has happened
-- since its screen was drawn, or Undo was pressed twice, nothing changes.
create function public.undo_last_action(auction_id uuid, action_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
  last public.actions;
  seconds integer;
begin
  if auction.status not in ('live', 'paused') then
    raise exception 'NOT_LIVE';
  end if;
  select * into last from public.last_action(auction.id);
  if not found then
    raise exception 'NOTHING_TO_UNDO';
  end if;
  if last.id is distinct from action_id then
    raise exception 'UNDO_CHANGED';
  end if;

  if last.type = 'open_lot' then
    update public.lots l set status = 'cancelled' where l.id = last.lot_id;
  else
    if last.type = 'bid' then
      update public.bids b set voided_at = clock_timestamp() where b.id = last.bid_id;
    end if;
    -- A result goes back to waiting for a decision; the others reopen bidding.
    seconds := case when last.type in ('mark_sold', 'mark_unsold') then 0 else 15 end;
    update public.lots l set
      status = 'open',
      current_bid_id = (
        select b.id from public.bids b
        where b.lot_id = l.id and b.voided_at is null
        order by b.amount desc limit 1),
      -- While paused the time is stored, and starts on Resume.
      ends_at = case when auction.status = 'live'
        then clock_timestamp() + seconds * interval '1 second' end,
      remaining_ms = case when auction.status = 'paused' then seconds * 1000 end
    where l.id = last.lot_id;
  end if;

  update public.actions x set undone_at = clock_timestamp() where x.id = last.id;
  perform public.touch_auction(auction.id);
end;
$$;

-- The same as before, with last_action added.
create or replace function public.get_auction_state(auction_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'server_now', clock_timestamp(),
    'auction', to_jsonb(a),
    -- What Undo would reverse, so that its button can name it (R14).
    'last_action', (
      select jsonb_build_object(
        'id', x.id, 'type', x.type, 'player', p.name,
        'team', t.name, 'amount', b.amount)
      from public.last_action(a.id) x
      join public.lots l on l.id = x.lot_id
      join public.players p on p.id = l.player_id
      left join public.bids b on b.id = x.bid_id
      left join public.teams t on t.id = b.team_id
      where a.status in ('live', 'paused')),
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

revoke execute on function
  public.last_action(uuid), public.undo_last_action(uuid, bigint)
from public, anon, authenticated, service_role;
-- Refuses everyone but an admin itself.
grant execute on function public.undo_last_action(uuid, bigint) to authenticated;
