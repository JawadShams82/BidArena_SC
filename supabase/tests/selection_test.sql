-- Offering players and controlling the bidding (T11). All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'manager@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Test Manager', 'manager');

delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 1, 2, 500, 100),
  ('a0000000-0000-4000-8000-000000000002', 'Two', 'cricket', 10000, 1, 2, 500, 100);
insert into public.teams (id, auction_id, name) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Team A');
insert into public.players (id, auction_id, name, department, base_price) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Player 1', 'Law', 500),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Player 2', 'Law', 500),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'Player 3', 'Law', 500);

create function pg_temp.open(player integer) returns text language sql as $$
  select format('select public.open_lot(%L, %L)', 'a0000000-0000-4000-8000-000000000001',
    'c0000000-0000-4000-8000-00000000000' || player);
$$;
create function pg_temp.step(amount integer) returns text language sql as $$
  select format('select public.set_increment(%L, %L)',
    'a0000000-0000-4000-8000-000000000001', amount);
$$;
-- The lot on offer, found without reading the table (admins cannot).
create function pg_temp.lot() returns uuid language sql as $$
  select (public.get_auction_state('a0000000-0000-4000-8000-000000000001')
    #>> '{lot,id}')::uuid;
$$;
create function pg_temp.seconds_left() returns numeric language sql as $$
  select extract(epoch from (state #>> '{lot,ends_at}')::timestamptz
    - (state ->> 'server_now')::timestamptz)
  from public.get_auction_state('a0000000-0000-4000-8000-000000000001') state;
$$;
create function pg_temp.version() returns integer language sql as
  $$ select version from public.auctions where name = 'One' $$;

-- Before Start
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(pg_temp.open(1), 'P0001', 'NOT_LIVE', 'no player can be offered before Start');
select throws_ok(pg_temp.step(200), 'P0001', 'NOT_LIVE', 'before Start the increment is part of the settings');
reset role;
update public.auctions set status = 'live' where name = 'One';

-- Only an admin
set local role anon;
select throws_ok(pg_temp.open(1), '42501', null, 'a visitor cannot offer a player');
select throws_ok(pg_temp.step(200), '42501', null, 'a visitor cannot change the increment');
select throws_ok($$ select public.close_bidding(null) $$, '42501', null, 'a visitor cannot close bidding');
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select throws_ok(pg_temp.open(1), 'P0001', 'FORBIDDEN', 'a manager cannot offer a player');
select throws_ok(pg_temp.step(200), 'P0001', 'FORBIDDEN', 'a manager cannot change the increment');

-- Offering a player
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(pg_temp.open(3), 'P0001', 'PLAYER_UNAVAILABLE', 'a player from another auction is refused');
select throws_ok(pg_temp.open(9), 'P0001', 'PLAYER_UNAVAILABLE', 'a player who does not exist is refused');
create temp table before as select pg_temp.version() as version;
select lives_ok(pg_temp.open(1), 'an admin can offer a player');
select is(pg_temp.version(), (select version + 1 from before), 'screens are told once');
select ok(pg_temp.seconds_left() between 29 and 30, 'a lot starts at 30 seconds');
select throws_ok(pg_temp.open(2), 'P0001', 'LOT_ALREADY_OPEN', 'a second open lot is refused');

-- Changing the increment
select lives_ok(pg_temp.step(250), 'the increment can change while a player is on offer');
select is((select increment from public.auctions where name = 'One'), 250, 'the new increment is saved');
select throws_ok(pg_temp.step(0), 'P0001', 'INCREMENT_INVALID', 'an increment of 0 is refused');
select throws_ok(pg_temp.step(null), 'P0001', 'INCREMENT_INVALID', 'an empty increment is refused');

-- While paused
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.close_bidding(pg_temp.lot()) $$, 'P0001', 'NOT_LIVE', 'bidding cannot be closed while paused');
select lives_ok(pg_temp.step(1), 'the increment can change while paused, down to 1');
select public.resume_auction('a0000000-0000-4000-8000-000000000001');

-- Closing early
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select throws_ok($$ select public.close_bidding(pg_temp.lot()) $$, 'P0001', 'FORBIDDEN', 'a manager cannot close bidding');
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(
  $$ select public.close_bidding('d0000000-0000-4000-8000-00000000000f') $$,
  'P0001', 'NOT_FOUND', 'only a lot that exists can be closed'
);
update before set version = pg_temp.version();
select lives_ok($$ select public.close_bidding(pg_temp.lot()) $$, 'an admin can close bidding early');
select is(pg_temp.version(), (select version + 1 from before), 'screens are told once about the close');
select ok(pg_temp.seconds_left() <= 0, 'no time is left after closing');
select throws_ok($$ select public.close_bidding(pg_temp.lot()) $$, 'P0001', 'BIDDING_CLOSED', 'bidding closes only once');
select throws_ok(pg_temp.open(2), 'P0001', 'LOT_ALREADY_OPEN', 'the next player waits for the decision');

-- Offering again after each result
reset role;
select results_eq(
  'select type::text from public.actions where undone_at is null order by id',
  $$ values ('open_lot'), ('close_bidding') $$,
  'both steps are in the log for Undo, and refusals and increments are not'
);
update public.lots set status = 'unsold' where status = 'open';
set local role authenticated;
select lives_ok(pg_temp.open(1), 'an unsold player can be offered again');
reset role;
update public.lots set status = 'cancelled' where status = 'open';
set local role authenticated;
select lives_ok(pg_temp.open(1), 'a player whose lot was undone can be offered again');
reset role;
insert into public.bids (id, lot_id, team_id, amount)
  select 'e0000000-0000-4000-8000-000000000001', id, 'b0000000-0000-4000-8000-000000000001', 500
  from public.lots where status = 'open';
update public.lots set status = 'sold', current_bid_id = 'e0000000-0000-4000-8000-000000000001'
  where status = 'open';
set local role authenticated;
select throws_ok(pg_temp.open(1), 'P0001', 'PLAYER_UNAVAILABLE', 'a sold player is refused');
select lives_ok(pg_temp.open(2), 'the next player can then be offered');

select * from finish();
rollback;
