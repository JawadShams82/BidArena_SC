-- Start, pause, resume, end and the live state (T10). All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'one@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'two@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Manager One', 'manager'),
  ('00000000-0000-4000-8000-000000000003', 'Manager Two', 'manager');

delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 2499, 5, 6, 500, 100),
  ('a0000000-0000-4000-8000-000000000002', 'Two', 'cricket', 10000, 1, 2, 500, 100);

-- Auction Two is ready to start.
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000002', 'X', '00000000-0000-4000-8000-000000000002'),
  ('a0000000-0000-4000-8000-000000000002', 'Y', '00000000-0000-4000-8000-000000000003');
insert into public.players (auction_id, name, department, base_price)
  select 'a0000000-0000-4000-8000-000000000002', 'P' || n, 'Law', 500
  from generate_series(1, 2) n;

create function pg_temp.start_problems(auction uuid) returns jsonb
language plpgsql as $$
declare
  problems text;
begin
  perform public.start_auction(auction);
  return null;
exception when raise_exception then
  get stacked diagnostics problems = pg_exception_detail;
  return jsonb_build_object('code', sqlerrm, 'problems', problems::jsonb);
end;
$$;

-- Only an admin ---------------------------------------------------------------
set local role anon;
select throws_ok(
  format('select public.%s(%L)', f, 'a0000000-0000-4000-8000-000000000002'),
  '42501', null, 'a visitor cannot call ' || f
) from unnest(array['start_auction', 'pause_auction', 'resume_auction', 'end_auction']) f;
select is(
  public.get_auction_state('a0000000-0000-4000-8000-000000000002'), null,
  'a draft shows nothing'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select throws_ok(
  format('select public.%s(%L)', f, 'a0000000-0000-4000-8000-000000000002'),
  'P0001', 'FORBIDDEN', 'a manager is refused by ' || f
) from unnest(array['start_auction', 'pause_auction', 'resume_auction', 'end_auction']) f;
select throws_ok(
  $$ select * from public.team_budgets('a0000000-0000-4000-8000-000000000002') $$,
  '42501', null, 'the internal functions cannot be called'
);

-- Start: every problem is listed ----------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(
  format('select public.%s(%L)', f, 'a0000000-0000-4000-8000-00000000000f'),
  'P0001', 'NOT_FOUND', f || ' needs an auction that exists'
) from unnest(array['start_auction', 'pause_auction', 'resume_auction', 'end_auction']) f;

insert into public.teams (auction_id, name) values
  ('a0000000-0000-4000-8000-000000000001', 'Team A');
select is(
  pg_temp.start_problems('a0000000-0000-4000-8000-000000000001'),
  '{"code": "SETUP_INVALID", "problems": [
    {"code": "TOO_FEW_TEAMS", "needed": 2, "found": 1},
    {"code": "TEAMS_WITHOUT_MANAGER", "teams": ["Team A"]},
    {"code": "TOO_FEW_PLAYERS", "needed": 5, "found": 0},
    {"code": "BUDGET_TOO_LOW", "needed": 2500, "found": 2499}]}'::jsonb,
  'Start lists everything that is wrong at once'
);

-- Fix them one at a time, to the exact limit.
update public.auctions set budget = 2500 where name = 'One';
update public.teams set manager_id = '00000000-0000-4000-8000-000000000002' where name = 'Team A';
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-000000000003');
insert into public.players (auction_id, name, department, base_price)
  select 'a0000000-0000-4000-8000-000000000001', 'Player ' || n, 'Physics', 500
  from generate_series(1, 9) n;
select is(
  pg_temp.start_problems('a0000000-0000-4000-8000-000000000001') -> 'problems',
  '[{"code": "TOO_FEW_PLAYERS", "needed": 10, "found": 9}]'::jsonb,
  'one player short is refused, and a budget that is exactly enough is not'
);
insert into public.players (auction_id, name, department, base_price) values
  ('a0000000-0000-4000-8000-000000000001', 'Player 10', 'Physics', 500);

-- The example in ARCHITECTURE.md section 5 uses a budget of 10,000.
update public.auctions set budget = 10000 where name = 'One';
create temp table before as select version from public.auctions where name = 'One';
select lives_ok(
  $$ select public.start_auction('a0000000-0000-4000-8000-000000000001') $$,
  'exactly enough players is accepted'
);
select results_eq(
  $$ select status::text, version from public.auctions where name = 'One' $$,
  $$ select 'live', version + 1 from before $$,
  'the auction is live and its version went up by one'
);
select throws_ok(
  $$ select public.start_auction('a0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'ALREADY_STARTED', 'an auction starts only once'
);
select throws_ok(
  $$ select public.start_auction('a0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'AUCTION_ALREADY_ACTIVE', 'a second auction cannot start while one is live'
);
select throws_ok(
  $$ select public.resume_auction('a0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'NOT_PAUSED', 'a live auction cannot be resumed'
);
select throws_ok(
  $$ select public.pause_auction('a0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'NOT_LIVE', 'a draft cannot be paused'
);
select throws_ok(
  $$ select public.end_auction('a0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'NOT_LIVE', 'a draft cannot be ended'
);

-- Budgets ---------------------------------------------------------------------
reset role;
create function pg_temp.id(kind text, n integer) returns uuid language sql as
  $$ select (kind || '0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
-- Sells player n to a team, as the later tasks will.
create function pg_temp.sell(n integer, team text, price integer) returns void
language sql as $$
  insert into public.lots (id, auction_id, player_id, status)
    select pg_temp.id('d', n), auction_id, id, 'unsold'
    from public.players where name = 'Player ' || n;
  insert into public.bids (id, lot_id, team_id, amount)
    select pg_temp.id('e', n), pg_temp.id('d', n), id, price
    from public.teams where name = team;
  update public.lots set status = 'sold', current_bid_id = pg_temp.id('e', n)
    where id = pg_temp.id('d', n);
$$;
create function pg_temp.team_a() returns jsonb language sql as $$
  select team - 'id' - 'squad' from jsonb_array_elements(
    public.get_auction_state('a0000000-0000-4000-8000-000000000001') -> 'teams') team
  where team ->> 'name' = 'Team A';
$$;

select is(
  pg_temp.team_a(),
  '{"name": "Team A", "players_owned": 0, "budget_left": 10000, "max_bid": 8000}'::jsonb,
  'a new team keeps back enough for four more players'
);
select pg_temp.sell(1, 'Team A', 1500), pg_temp.sell(2, 'Team A', 2500);
select is(
  pg_temp.team_a(),
  '{"name": "Team A", "players_owned": 2, "budget_left": 6000, "max_bid": 5000}'::jsonb,
  'the budget example in ARCHITECTURE.md'
);
select pg_temp.sell(3, 'Team A', 500), pg_temp.sell(4, 'Team A', 500);
select is(
  pg_temp.team_a() -> 'max_bid', '5000'::jsonb,
  'the last player of the minimum squad can take all the points left'
);
select pg_temp.sell(5, 'Team A', 500);
select is(
  pg_temp.team_a() -> 'max_bid', '4500'::jsonb,
  'past the minimum squad nothing is kept back'
);
select pg_temp.sell(6, 'Team A', 500);
select is(
  pg_temp.team_a(),
  '{"name": "Team A", "players_owned": 6, "budget_left": 4000, "max_bid": 0}'::jsonb,
  'a full squad cannot bid'
);

-- Pause and resume ------------------------------------------------------------
insert into public.lots (id, auction_id, player_id, ends_at)
  select pg_temp.id('d', 7), auction_id, id, clock_timestamp() + interval '20 seconds'
  from public.players where name = 'Player 7';
insert into public.bids (id, lot_id, team_id, amount, voided_at)
  select pg_temp.id('e', 70 + n), pg_temp.id('d', 7), t.id, 400 + n * 100,
    case when n = 3 then now() end
  from generate_series(1, 3) n
  join public.teams t on t.name = case when n = 2 then 'Team A' else 'Team B' end
  where t.auction_id = 'a0000000-0000-4000-8000-000000000001';
update public.lots set current_bid_id = pg_temp.id('e', 72) where id = pg_temp.id('d', 7);

set local role authenticated;
select lives_ok(
  $$ select public.pause_auction('a0000000-0000-4000-8000-000000000001') $$,
  'a live auction can be paused'
);
reset role;
select ok(
  (select ends_at is null and remaining_ms between 19000 and 20000
   from public.lots where id = pg_temp.id('d', 7)),
  'pausing stores the time left'
);
create temp table paused as select remaining_ms from public.lots where id = pg_temp.id('d', 7);
select pg_sleep(1.2);
set local role authenticated;
select throws_ok(
  $$ select public.pause_auction('a0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'NOT_LIVE', 'a paused auction cannot be paused again'
);
select throws_ok(
  $$ select public.start_auction('a0000000-0000-4000-8000-000000000002') $$,
  'P0001', 'AUCTION_ALREADY_ACTIVE', 'a second auction cannot start while one is paused'
);
select lives_ok(
  $$ select public.resume_auction('a0000000-0000-4000-8000-000000000001') $$,
  'a paused auction can be resumed'
);
reset role;
select ok(
  (select l.remaining_ms is null and abs(
     extract(epoch from l.ends_at - clock_timestamp()) * 1000 - p.remaining_ms) < 500
   from public.lots l, paused p where l.id = pg_temp.id('d', 7)),
  'resuming continues with the same time left, however long the pause was'
);

-- The state a visitor sees ----------------------------------------------------
set local role anon;
create temp table seen as
  select public.get_auction_state('a0000000-0000-4000-8000-000000000001') as state;
select is(
  (select array_agg(key order by key) from seen, jsonb_object_keys(state) key),
  array['auction', 'last_action', 'lot', 'my_team', 'server_now', 'teams'],
  'the state has its six parts'
);
select ok(
  (select abs(extract(epoch from (state ->> 'server_now')::timestamptz - clock_timestamp())) < 1
   from seen),
  'the state carries the database''s own time'
);
select is(
  (select (state -> 'lot') #- '{ends_at}' #- '{bids}' #- '{player,id}' from seen),
  '{"id": "d0000000-0000-4000-8000-000000000007", "remaining_ms": null, "next_bid": 700, "player":
    {"name": "Player 7", "department": "Physics", "photo_path": null, "base_price": 500,
      "position": null, "player_type": null}}'::jsonb,
  'the state shows the player on offer'
);
select is(
  (select jsonb_path_query_array(state, '$.lot.bids[*].amount') from seen),
  '[600, 500]'::jsonb, 'bids are newest first, without undone ones'
);
select is(
  (select jsonb_path_query_array(
     state, '$.teams[*] ? (@.name == "Team A").squad[*].price') from seen),
  '[1500, 2500, 500, 500, 500, 500]'::jsonb, 'a squad lists the price of each player'
);
select is(
  (select jsonb_path_query_first(state, '$.teams[*] ? (@.name == "Team B").budget_left')
   from seen),
  '10000'::jsonb, 'bids that have not won cost nothing'
);
select ok(
  (select state::text !~* '@example|manager' from seen),
  'the state holds no email or manager'
);
reset role;

-- End -------------------------------------------------------------------------
update public.lots set ends_at = clock_timestamp() - interval '5 seconds'
  where id = pg_temp.id('d', 7);
set local role authenticated;
select throws_ok(
  $$ select public.end_auction('a0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'LOT_ALREADY_OPEN', 'an auction cannot end while a player waits for a decision'
);
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
reset role;
select is(
  (select remaining_ms from public.lots where id = pg_temp.id('d', 7)), 0,
  'a player waiting for a decision keeps 0 ms'
);
set local role authenticated;
select public.resume_auction('a0000000-0000-4000-8000-000000000001');
reset role;
select ok(
  (select ends_at <= clock_timestamp() from public.lots where id = pg_temp.id('d', 7)),
  'and still waits for a decision after Resume'
);
update public.lots set status = 'unsold' where id = pg_temp.id('d', 7);
set local role authenticated;
select lives_ok(
  $$ select public.end_auction('a0000000-0000-4000-8000-000000000001') $$,
  'an auction can end once no player is open'
);
select throws_ok(
  $$ select public.end_auction('a0000000-0000-4000-8000-000000000001') $$,
  'P0001', 'NOT_LIVE', 'an auction ends only once'
);
select is(
  public.get_auction_state('a0000000-0000-4000-8000-000000000001') #>> '{auction,status}',
  'ended', 'the results stay visible after the end'
);
select lives_ok(
  $$ select public.start_auction('a0000000-0000-4000-8000-000000000002') $$,
  'the next auction can then start'
);
select public.pause_auction('a0000000-0000-4000-8000-000000000002');
select lives_ok(
  $$ select public.end_auction('a0000000-0000-4000-8000-000000000002') $$,
  'a paused auction can be ended'
);

select * from finish();
rollback;
