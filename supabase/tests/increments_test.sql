-- Increments that follow the current bid (T23, R12), with the levels planned for
-- the event. All people and teams are invented.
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

create function pg_temp.act_as(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-4000-8000-00000000000' || who)::text, true);
$$;
-- Saves these levels, as the person who is logged in.
create function pg_temp.levels(starts text, steps text) returns text language sql as $$
  select format('update public.auctions set higher_from = %L, higher_increments = %L',
    starts, steps);
$$;

-- Setup -----------------------------------------------------------------------
select pg_temp.act_as('1');
set local role authenticated;
select lives_ok(
  $$ insert into public.auctions
       (name, sport, budget, min_squad, max_squad, min_base_price, increment)
     values ('One', 'football', 6000, 1, 12, 20, 5) $$,
  'an auction can have a single increment'
);
select results_eq(
  'select higher_from, higher_increments from public.auctions',
  $$ values ('{}'::integer[], '{}'::integer[]) $$, 'and then has no higher levels'
);
select throws_ok(pg_temp.levels('{50,150}', '{10}'), 'P0001', 'INCREMENT_INVALID', 'a level without an increment is refused');
select throws_ok(pg_temp.levels('{50}', '{10,30}'), 'P0001', 'INCREMENT_INVALID', 'an increment without a level is refused');
select throws_ok(pg_temp.levels('{50,null}', '{10,30}'), 'P0001', 'INCREMENT_INVALID', 'an empty start is refused');
select throws_ok(pg_temp.levels('{50}', '{0}'), 'P0001', 'INCREMENT_INVALID', 'an increment of 0 is refused');
select throws_ok(pg_temp.levels('{20}', '{10}'), 'P0001', 'INCREMENT_INVALID', 'a level at the lowest base price is refused');
select lives_ok(pg_temp.levels('{21}', '{1}'), 'a level one point above it is accepted');
select throws_ok(pg_temp.levels('{50,50}', '{10,30}'), 'P0001', 'INCREMENT_INVALID', 'two levels with the same start are refused');
select throws_ok(pg_temp.levels('{150,50}', '{30,10}'), 'P0001', 'INCREMENT_INVALID', 'levels in the wrong order are refused');
select lives_ok(pg_temp.levels('{50,150,350,500}', '{10,30,50,100}'), 'an admin can save the levels of the event');
select throws_ok(
  'update public.auctions set min_base_price = 50', 'P0001', 'INCREMENT_INVALID',
  'the lowest base price cannot rise to the first level'
);
select throws_ok(
  $$ insert into public.auctions
       (name, sport, budget, min_squad, max_squad, min_base_price, increment,
        higher_from, higher_increments)
     values ('Two', 'football', 6000, 1, 12, 20, 5, '{10}', '{10}') $$,
  'P0001', 'INCREMENT_INVALID', 'a new auction is checked too'
);
reset role;
update public.auctions set id = 'a0000000-0000-4000-8000-000000000001';

insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000001', 'Team A', '00000000-0000-4000-8000-00000000000a'),
  ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-00000000000b');
insert into public.players (id, auction_id, name, department, base_price) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Player 1', 'Law', 45),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Player 2', 'Law', 500);

-- Nobody can change them after Start ------------------------------------------
set local role authenticated;
select public.start_auction('a0000000-0000-4000-8000-000000000001');
select throws_ok(pg_temp.levels('{}', '{}'), 'P0001', 'SETUP_LOCKED', 'an admin cannot change the levels after Start');
select throws_ok('update public.auctions set increment = 6', 'P0001', 'SETUP_LOCKED', 'nor the first increment');
select pg_temp.act_as('a');
select is_empty(
  'update public.auctions set increment = 6 returning 1', 'a manager cannot change them at all'
);
reset role;
select throws_ok(
  $$ update public.auctions set higher_increments = '{10,30,50,200}' $$,
  'P0001', 'SETUP_LOCKED', 'not even a database function can'
);

-- Around every boundary -------------------------------------------------------
insert into public.lots (id, auction_id, player_id, ends_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001',
   'c0000000-0000-4000-8000-000000000001', clock_timestamp());
insert into public.bids (id, lot_id, team_id, amount)
  select 'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', id, 20
  from public.teams where name = 'Team A';
update public.lots set current_bid_id = 'e0000000-0000-4000-8000-000000000001';
create function pg_temp.next_after(current integer) returns bigint language sql as $$
  update public.bids set amount = current where id = 'e0000000-0000-4000-8000-000000000001';
  select public.next_bid('d0000000-0000-4000-8000-000000000001');
$$;
select is(
  pg_temp.next_after(bid), (bid + step)::bigint, format('a bid of %s is followed by %s', bid, bid + step)
)
from (values
  (20, 5), (49, 5),
  (50, 10), (51, 10), (149, 10),
  (150, 30), (151, 30), (349, 30),
  (350, 50), (351, 50), (499, 50),
  (500, 100), (501, 100), (5900, 100)
) as expected(bid, step);
update public.lots set status = 'cancelled';

-- Real bids and undo across boundaries ----------------------------------------
create function pg_temp.state() returns jsonb language sql as
  $$ select public.get_auction_state('a0000000-0000-4000-8000-000000000001') $$;
create function pg_temp.bid(who text, amount integer) returns text language plpgsql as $$
begin
  perform pg_temp.act_as(who);
  perform public.place_bid((pg_temp.state() #>> '{lot,id}')::uuid, amount);
  return 'accepted';
exception when raise_exception then
  return sqlerrm;
end;
$$;
create function pg_temp.undo() returns integer language plpgsql as $$
begin
  perform pg_temp.act_as('1');
  perform public.undo_last_action('a0000000-0000-4000-8000-000000000001',
    (pg_temp.state() #>> '{last_action,id}')::bigint);
  return (pg_temp.state() #>> '{lot,next_bid}')::integer;
end;
$$;

set local role authenticated;
select pg_temp.act_as('1');
select public.open_lot('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001');
select is(pg_temp.bid('a', 45), 'accepted', 'the first bid is the base price');
select is(pg_temp.bid('b', 55), 'OUTBID', 'the next level is not used before it is reached');
select is(pg_temp.bid('b', 50), 'accepted', 'the first increment leads exactly to the next level');
select is(pg_temp.bid('a', 55), 'OUTBID', 'from there the first increment no longer works');
select is(pg_temp.state() #> '{lot,next_bid}', '60'::jsonb, 'the screens show the new increment');
select is(pg_temp.bid('a', 60), 'accepted', 'and the same amount is accepted');
select is(pg_temp.undo(), 60, 'after an undo within a level the increment stays');
select is(pg_temp.undo(), 50, 'after an undo across a boundary the lower increment is back');
select is(pg_temp.bid('b', 50), 'accepted', 'and that amount is accepted again');
select pg_temp.undo(), pg_temp.undo(), pg_temp.undo();
select public.open_lot('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002');
select is(pg_temp.bid('a', 500), 'accepted', 'an expensive player starts at their own base price');
select is(pg_temp.bid('b', 600), 'accepted', 'and in the level of that price');

select * from finish();
rollback;
