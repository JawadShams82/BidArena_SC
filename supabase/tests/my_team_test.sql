-- A manager's own team and earlier bids (T17, R9). All data is invented.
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
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 1, 3, 500, 100),
  ('a0000000-0000-4000-8000-000000000002', 'Other', 'football', 10000, 1, 3, 500, 100);
insert into public.teams (id, auction_id, name, manager_id) values
  ('b0000000-0000-4000-8000-00000000000a', 'a0000000-0000-4000-8000-000000000001',
   'Team A', '00000000-0000-4000-8000-00000000000a'),
  ('b0000000-0000-4000-8000-00000000000b', 'a0000000-0000-4000-8000-000000000001',
   'Team B', '00000000-0000-4000-8000-00000000000b'),
  ('b0000000-0000-4000-8000-00000000000c', 'a0000000-0000-4000-8000-000000000002',
   'A in another auction', '00000000-0000-4000-8000-00000000000a');
insert into public.players (id, auction_id, name, department, base_price)
  select ('c0000000-0000-4000-8000-00000000000' || n)::uuid,
    'a0000000-0000-4000-8000-000000000001', 'Player ' || n, 'Law', 700
  from generate_series(1, 2) n;
update public.auctions set status = 'live' where name = 'One';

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
create function pg_temp.undo() returns void language sql as $$
  select pg_temp.act_as('1');
  select public.undo_last_action('a0000000-0000-4000-8000-000000000001',
    (pg_temp.state() #>> '{last_action,id}')::bigint);
$$;
create function pg_temp.sell() returns void language sql as $$
  select pg_temp.act_as('1');
  select public.close_bidding(pg_temp.lot());
  select public.mark_sold(pg_temp.lot());
$$;
-- "player amount" of each earlier bid, as this person sees them.
create function pg_temp.earlier(who text) returns text language sql as $$
  select pg_temp.act_as(who);
  select string_agg((b ->> 'player') || ' ' || (b ->> 'amount'), ', ' order by n)
  from jsonb_array_elements(pg_temp.state() #> '{my_team,earlier_bids}')
    with ordinality as x(b, n);
$$;

set local role anon;
select is(pg_temp.state() -> 'my_team', 'null', 'a visitor has no team');
set local role authenticated;
select pg_temp.act_as('1');
select is(pg_temp.state() -> 'my_team', 'null', 'an admin has no team');
select pg_temp.act_as('a');
select is(
  pg_temp.state() -> 'my_team',
  '{"id": "b0000000-0000-4000-8000-00000000000a", "earlier_bids": []}',
  'a manager gets their team in this auction, not in another one'
);

select pg_temp.offer(1);
select pg_temp.bid('a');
select pg_temp.bid('b');
select pg_temp.bid('a');
select is(pg_temp.earlier('a'), null, 'bids on the player on offer are not earlier bids');

select pg_temp.undo();
select pg_temp.sell();
select is(pg_temp.earlier('a'), 'Player 1 700', 'undone bids and other teams'' bids are left out');
select is(pg_temp.earlier('b'), 'Player 1 800', 'each manager sees their own');

select pg_temp.undo();
select is(pg_temp.earlier('a'), null, 'undoing Sold puts the player back on offer');
select pg_temp.act_as('1');
select public.mark_sold(pg_temp.lot());
select pg_temp.offer(2);
select pg_temp.bid('a');
select pg_temp.bid('b');
select pg_temp.bid('a');
select pg_temp.sell();
select is(
  pg_temp.earlier('a'), 'Player 2 900, Player 2 700, Player 1 700', 'newest first'
);

select * from finish();
rollback;
