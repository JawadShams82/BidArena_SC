-- Marking players Sold or Unsold (T13). All data is invented.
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
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 2, 3, 500, 100);
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000001', 'Team A', '00000000-0000-4000-8000-00000000000a'),
  ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-00000000000b');
insert into public.players (id, auction_id, name, department, base_price)
  select ('c0000000-0000-4000-8000-00000000000' || n)::uuid,
    'a0000000-0000-4000-8000-000000000001', 'Player ' || n, 'Law', 700
  from generate_series(1, 4) n;
update public.auctions set status = 'live' where name = 'One';

-- Everything below goes through the real functions, as each person would.
create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-4000-8000-00000000000' || who)::text, true);
$$;
create function pg_temp.state() returns jsonb language sql as
  $$ select public.get_auction_state('a0000000-0000-4000-8000-000000000001') $$;
create function pg_temp.lot() returns uuid language sql as
  $$ select (pg_temp.state() #>> '{lot,id}')::uuid $$;
create function pg_temp.offer(player integer) returns void language sql as $$
  select pg_temp.act_as('1');
  select public.open_lot('a0000000-0000-4000-8000-000000000001',
    ('c0000000-0000-4000-8000-00000000000' || player)::uuid);
$$;
create function pg_temp.bid(who text) returns void language sql as $$
  select pg_temp.act_as(who);
  select public.place_bid(pg_temp.lot(), (pg_temp.state() #>> '{lot,next_bid}')::integer);
$$;
create function pg_temp.close() returns void language sql as $$
  select pg_temp.act_as('1');
  select public.close_bidding(pg_temp.lot());
$$;
create function pg_temp.team(team_name text) returns jsonb language sql as $$
  select jsonb_build_object(
    'owned', t -> 'players_owned', 'left', t -> 'budget_left', 'max', t -> 'max_bid',
    'squad', jsonb_path_query_array(t, '$.squad[*].name'),
    'prices', jsonb_path_query_array(t, '$.squad[*].price'))
  from jsonb_array_elements(pg_temp.state() -> 'teams') t where t ->> 'name' = team_name;
$$;

set local role anon;
select throws_ok(
  format('select public.%s(null)', f), '42501', null, 'a visitor cannot call ' || f
) from unnest(array['mark_sold', 'mark_unsold']) f;
set local role authenticated;

-- While bidding is open
select pg_temp.offer(1);
select pg_temp.bid('a');
select pg_temp.bid('b');
select throws_ok(
  format('select public.%s(pg_temp.lot())', f), 'P0001', 'FORBIDDEN', 'a manager is refused by ' || f
) from unnest(array['mark_sold', 'mark_unsold']) f;
select pg_temp.act_as('1');
select throws_ok(
  format('select public.%s(pg_temp.lot())', f), 'P0001', 'DECISION_NOT_READY',
  f || ' waits until bidding has closed'
) from unnest(array['mark_sold', 'mark_unsold']) f;
select throws_ok(
  format('select public.%s(%L)', f, 'd0000000-0000-4000-8000-00000000000f'),
  'P0001', 'NOT_FOUND', f || ' needs a lot that exists'
) from unnest(array['mark_sold', 'mark_unsold']) f;
select is(
  pg_temp.team('Team B'),
  '{"owned": 0, "left": 10000, "max": 9500, "squad": [], "prices": []}'::jsonb,
  'leading costs nothing yet'
);

-- Sold
select pg_temp.close();
select public.pause_auction('a0000000-0000-4000-8000-000000000001');
select throws_ok($$ select public.mark_sold(pg_temp.lot()) $$, 'P0001', 'NOT_LIVE', 'no result is recorded while paused');
select public.resume_auction('a0000000-0000-4000-8000-000000000001');
create temp table before as
  select pg_temp.lot() as lot, (pg_temp.state() #>> '{auction,version}')::integer as version;
select lives_ok($$ select public.mark_sold(lot) from before $$, 'an admin can mark the player Sold');
select is(
  (pg_temp.state() #>> '{auction,version}')::integer, (select version + 1 from before),
  'screens are told once'
);
select is(
  pg_temp.team('Team B'),
  '{"owned": 1, "left": 9200, "max": 9200, "squad": ["Player 1"], "prices": [800]}'::jsonb,
  'the highest bidder gets the player and pays exactly the winning bid'
);
select is(
  pg_temp.team('Team A'),
  '{"owned": 0, "left": 10000, "max": 9500, "squad": [], "prices": []}'::jsonb,
  'the team that was outbid pays nothing'
);
select is(pg_temp.state() -> 'lot', 'null'::jsonb, 'no player is on offer after the result');
select throws_ok(
  format('select public.%s(lot) from before', f), 'P0001', 'ALREADY_DECIDED',
  f || ' cannot change a result'
) from unnest(array['mark_sold', 'mark_unsold']) f;

-- Nobody bid
select pg_temp.offer(2);
select pg_temp.close();
select throws_ok($$ select public.mark_sold(pg_temp.lot()) $$, 'P0001', 'NO_BIDS', 'Sold needs a bid');
select lives_ok($$ select public.mark_unsold(pg_temp.lot()) $$, 'a player without bids can be marked Unsold');

-- Unsold although there is a bid, after the time ran out by itself
select pg_temp.offer(3);
select pg_temp.bid('a');
reset role;
update public.lots set ends_at = clock_timestamp() where status = 'open';
set local role authenticated;
select pg_temp.act_as('1');
select lives_ok($$ select public.mark_unsold(pg_temp.lot()) $$, 'a player with a bid can be marked Unsold');
select is(
  pg_temp.team('Team A'),
  '{"owned": 0, "left": 10000, "max": 9500, "squad": [], "prices": []}'::jsonb,
  'an unsold player costs the bidder nothing'
);

reset role;
select results_eq(
  $$ select a.type::text, b.amount from public.actions a
     left join public.bids b on b.id = a.bid_id
     where a.type in ('mark_sold', 'mark_unsold') order by a.id $$,
  $$ values ('mark_sold', 800), ('mark_unsold', null), ('mark_unsold', 700) $$,
  'each result is in the log for Undo, and refusals are not'
);

select * from finish();
rollback;
