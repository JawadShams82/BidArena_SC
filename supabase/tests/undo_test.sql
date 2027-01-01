-- Undo (T14): every row of the table in ARCHITECTURE.md section 5, while live and
-- while paused. All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin'),
  ('00000000-0000-4000-8000-00000000000a', 'Manager A', 'manager'),
  ('00000000-0000-4000-8000-00000000000b', 'Manager B', 'manager');

delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 1, 3, 500, 100);
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000001', 'Team A', '00000000-0000-4000-8000-00000000000a'),
  ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-00000000000b');
insert into public.players (id, auction_id, name, department, base_price)
  select ('c0000000-0000-4000-8000-00000000000' || n)::uuid,
    'a0000000-0000-4000-8000-000000000001', 'Player ' || n, 'Law', 700
  from generate_series(1, 2) n;

-- Everything below goes through the real functions, as each person would.
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-4000-8000-00000000000' || who)::text, true);
$$;
create function pg_temp.state() returns jsonb language sql as
  $$ select public.get_auction_state('a0000000-0000-4000-8000-000000000001') $$;
create function pg_temp.lot() returns uuid language sql as
  $$ select (pg_temp.state() #>> '{lot,id}')::uuid $$;
create function pg_temp.bid(who text) returns void language sql as $$
  select pg_temp.act_as(who);
  select public.place_bid(pg_temp.lot(), (pg_temp.state() #>> '{lot,next_bid}')::integer);
  select pg_temp.act_as('1');
$$;
create function pg_temp.offer(player integer) returns void language sql as $$
  select public.open_lot('a0000000-0000-4000-8000-000000000001',
    ('c0000000-0000-4000-8000-00000000000' || player)::uuid);
$$;
create function pg_temp.undo() returns void language sql as $$
  select public.undo_last_action('a0000000-0000-4000-8000-000000000001',
    (pg_temp.state() #>> '{last_action,id}')::bigint);
$$;
-- What every screen shows: the player, bids, time left, points and next undo.
create function pg_temp.screen() returns jsonb language sql as $$
  select jsonb_build_object(
    'player', s #> '{lot,player,name}',
    'bids', jsonb_path_query_array(s, '$.lot.bids[*].amount'),
    'seconds', case when s #>> '{lot,remaining_ms}' is not null
      then to_jsonb('paused ' || round((s #>> '{lot,remaining_ms}')::numeric / 1000))
      else to_jsonb(greatest(0, round(extract(epoch from
        (s #>> '{lot,ends_at}')::timestamptz - (s ->> 'server_now')::timestamptz)))) end,
    'points', jsonb_path_query_array(s, '$.teams[*].budget_left'),
    'squads', jsonb_path_query_array(s, '$.teams[*].players_owned'),
    'undo', s #> '{last_action,type}')
  from pg_temp.state() s;
$$;

select pg_temp.act_as('1');
set local role anon;
select throws_ok(
  $$ select public.undo_last_action('a0000000-0000-4000-8000-000000000001', 1) $$,
  '42501', null, 'a visitor cannot undo'
);
set local role authenticated;
select throws_ok('select pg_temp.undo()', 'P0001', 'NOT_LIVE', 'nothing can be undone in a draft');
select public.start_auction('a0000000-0000-4000-8000-000000000001');
select throws_ok('select pg_temp.undo()', 'P0001', 'NOTHING_TO_UNDO', 'Start is not undone');

-- While live: one whole sale, undone step by step -------------------------------
select pg_temp.offer(1), pg_temp.bid('a'), pg_temp.bid('b');
select public.set_increment('a0000000-0000-4000-8000-000000000001', 200);
select public.close_bidding(pg_temp.lot());
create temp table first_lot as select pg_temp.lot() as id;
select public.mark_sold(pg_temp.lot());
select is(
  (select s #- '{last_action,id}' -> 'last_action' from pg_temp.state() s),
  '{"type": "mark_sold", "player": "Player 1", "team": "Team B", "amount": 800}'::jsonb,
  'the state names what Undo will reverse'
);
select pg_temp.act_as('a');
select throws_ok('select pg_temp.undo()', 'P0001', 'FORBIDDEN', 'a manager cannot undo');
select pg_temp.act_as('1');

create temp table before as
  select (pg_temp.state() #>> '{auction,version}')::integer as version,
    (pg_temp.state() #>> '{last_action,id}')::bigint as action;
select lives_ok('select pg_temp.undo()', 'a sale can be undone');
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [800, 700], "seconds": 0, "points": [10000, 10000],
    "squads": [0, 0], "undo": "close_bidding"}'::jsonb,
  'undoing Sold returns to the decision and gives back the points'
);
select is(
  (pg_temp.state() #>> '{auction,version}')::integer, (select version + 1 from before),
  'screens are told once'
);
select throws_ok(
  $$ select public.undo_last_action('a0000000-0000-4000-8000-000000000001', action) from before $$,
  'P0001', 'UNDO_CHANGED', 'a second press of the same button undoes nothing more'
);
select throws_ok(
  $$ select public.undo_last_action('a0000000-0000-4000-8000-000000000001', null) $$,
  'P0001', 'UNDO_CHANGED', 'an undo must name its action'
);

select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [800, 700], "seconds": 15, "points": [10000, 10000],
    "squads": [0, 0], "undo": "bid"}'::jsonb,
  'undoing an early close reopens bidding for 15 seconds'
);
select is(
  pg_temp.state() #> '{auction,increment}', '200'::jsonb, 'an increment change is not undone'
);
select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [700], "seconds": 15, "points": [10000, 10000],
    "squads": [0, 0], "undo": "bid"}'::jsonb,
  'undoing a bid makes the earlier one current, with 15 seconds'
);
select is(pg_temp.state() #> '{lot,next_bid}', '900'::jsonb, 'the next bid follows the earlier bid');
select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [], "seconds": 15, "points": [10000, 10000],
    "squads": [0, 0], "undo": "open_lot"}'::jsonb,
  'undoing the only bid leaves no bids'
);
select is(pg_temp.state() #> '{lot,next_bid}', '700'::jsonb, 'the next bid is the base price again');
select pg_temp.undo();
select is(
  pg_temp.screen() - 'seconds',
  '{"player": null, "bids": [], "points": [10000, 10000],
    "squads": [0, 0], "undo": null}'::jsonb,
  'undoing the choice of player takes the player off'
);
select throws_ok('select pg_temp.undo()', 'P0001', 'NOTHING_TO_UNDO', 'then there is nothing left to undo');
reset role;
select is(
  (select status::text from public.lots where id = (select id from first_lot)), 'cancelled',
  'the lot is kept as cancelled'
);
select is(
  (select count(*) from public.bids where voided_at is not null), 2::bigint,
  'undone bids are kept, marked as undone'
);
set local role authenticated;

-- A new bid between drawing the button and pressing it
select lives_ok('select pg_temp.offer(1)', 'the player is available again');
select pg_temp.bid('a');
update before set action = (pg_temp.state() #>> '{last_action,id}')::bigint;
select pg_temp.bid('b');
select throws_ok(
  $$ select public.undo_last_action('a0000000-0000-4000-8000-000000000001', action) from before $$,
  'P0001', 'UNDO_CHANGED', 'a button that names an older bid does not remove the new one'
);
select is(
  jsonb_path_query_array(pg_temp.state(), '$.lot.bids[*].amount'), '[900, 700]'::jsonb,
  'both bids are still there'
);
select pg_temp.undo();
select lives_ok($$ select pg_temp.bid('b') $$, 'the same amount can be bid again after an undo');

-- While paused: the same steps, with the time stored ----------------------------
select public.close_bidding(pg_temp.lot());
select public.mark_unsold(pg_temp.lot());
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [900, 700], "seconds": "paused 0", "points": [10000, 10000],
    "squads": [0, 0], "undo": "close_bidding"}'::jsonb,
  'paused: undoing Unsold returns to the decision'
);
select public.resume_auction('a0000000-0000-4000-8000-000000000001');
select lives_ok('select public.mark_sold(pg_temp.lot())', 'after Resume the other result can be chosen');
select is(
  pg_temp.screen() - 'seconds',
  '{"player": null, "bids": [], "points": [10000, 9100], "squads": [0, 1], "undo": "mark_sold"}'::jsonb,
  'the corrected result counts'
);
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [900, 700], "seconds": "paused 0", "points": [10000, 10000],
    "squads": [0, 0], "undo": "close_bidding"}'::jsonb,
  'paused: undoing Sold returns to the decision and gives back the points'
);
select pg_temp.undo();
select is(pg_temp.screen() -> 'seconds', '"paused 15"'::jsonb, 'paused: undoing an early close stores 15 seconds');
select pg_temp.undo();
select is(
  pg_temp.screen() - 'points' - 'squads',
  '{"player": "Player 1", "bids": [700], "seconds": "paused 15", "undo": "bid"}'::jsonb,
  'paused: undoing a bid stores 15 seconds'
);
select public.resume_auction('a0000000-0000-4000-8000-000000000001');
select is(pg_temp.screen() -> 'seconds', '15'::jsonb, 'the 15 seconds start on Resume');
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
select pg_temp.undo();
select pg_temp.undo();
select is(pg_temp.screen() -> 'player', 'null'::jsonb, 'paused: the choice of player can be undone');

-- Back past the current player to the one before --------------------------------
select public.resume_auction('a0000000-0000-4000-8000-000000000001');
select pg_temp.offer(1), pg_temp.bid('a');
select public.close_bidding(pg_temp.lot());
select public.mark_sold(pg_temp.lot());
select pg_temp.offer(2);
select pg_temp.undo();
select pg_temp.undo();
select is(
  pg_temp.screen(),
  '{"player": "Player 1", "bids": [700], "seconds": 0, "points": [10000, 10000],
    "squads": [0, 0], "undo": "close_bidding"}'::jsonb,
  'two undos go back from the next player to the earlier sale'
);

-- After the end
select public.mark_sold(pg_temp.lot());
update before set action = (pg_temp.state() #>> '{last_action,id}')::bigint;
select public.end_auction('a0000000-0000-4000-8000-000000000001');
select throws_ok(
  $$ select public.undo_last_action('a0000000-0000-4000-8000-000000000001', action) from before $$,
  'P0001', 'NOT_LIVE', 'nothing can be undone after End'
);
select is(pg_temp.state() -> 'last_action', 'null'::jsonb, 'and no Undo is offered');

select * from finish();
rollback;
