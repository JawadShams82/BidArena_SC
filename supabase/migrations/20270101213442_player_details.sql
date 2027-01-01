-- T22: what a player plays, and the group the organiser put them in (R29).

alter table public.players
  add column position text
    constraint players_position_not_blank check (btrim(position) <> ''),
  add column player_type text
    constraint players_player_type_not_blank check (btrim(player_type) <> '');

-- The same as before, with both added to the player on offer.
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
    -- The caller's own team, or null. Bids on the player on offer are in "lot".
    'my_team', (
      select jsonb_build_object(
        'id', t.id,
        'earlier_bids', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', b.id, 'team_id', b.team_id, 'player', p.name,
            'amount', b.amount, 'created_at', b.created_at
          ) order by b.created_at desc), '[]')
          from public.bids b
          join public.lots l on l.id = b.lot_id
          join public.players p on p.id = l.player_id
          where b.team_id = t.id and b.voided_at is null and l.status <> 'open'))
      from public.teams t
      where t.auction_id = a.id and t.manager_id = (select auth.uid())),
    'lot', (
      select jsonb_build_object(
        'id', l.id,
        'ends_at', l.ends_at,
        'remaining_ms', l.remaining_ms,
        'next_bid', public.next_bid(l.id),
        'player', jsonb_build_object(
          'id', p.id, 'name', p.name, 'department', p.department,
          'position', p.position, 'player_type', p.player_type,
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

grant insert (position, player_type), update (position, player_type)
  on table public.players to authenticated;
