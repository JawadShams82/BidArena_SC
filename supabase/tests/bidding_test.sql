-- Placing bids (T12). All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test'),
  ('00000000-0000-4000-8000-00000000000c', 'c@example.test'),
  ('00000000-0000-4000-8000-00000000000d', 'other@example.test');
insert into public.profiles (id, display_name, role)
  select id, email, case when email like 'admin%' then 'admin' else 'manager' end::public.user_role
  from auth.users where email like '%@example.test';

delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment,
   higher_from, higher_increments)
values
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 5, 6, 500, 100, '{800}', '{250}'),
  ('a0000000-0000-4000-8000-000000000002', 'Two', 'cricket', 10000, 5, 6, 500, 100, '{}', '{}');
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-000000000001', 'Team A', '00000000-0000-4000-8000-00000000000a'),
  ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-00000000000b'),
  ('a0000000-0000-4000-8000-000000000001', 'Team C', '00000000-0000-4000-8000-00000000000c'),
  ('a0000000-0000-4000-8000-000000000002', 'Other', '00000000-0000-4000-8000-00000000000d');

create function pg_temp.id(kind text, n integer) returns uuid language sql as
  $$ select (kind || '0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;
-- Puts a new player on offer, with this much time left.
create function pg_temp.offer(n integer, price integer, seconds numeric) returns void
language sql as $$
  update public.lots set status = 'unsold' where status = 'open';
  insert into public.players (id, auction_id, name, department, base_price) values
    (pg_temp.id('c', n), pg_temp.id('a', 1), 'Player ' || n, 'Law', price);
  insert into public.lots (id, auction_id, player_id, ends_at) values
    (pg_temp.id('d', n), pg_temp.id('a', 1), pg_temp.id('c', n),
     clock_timestamp() + seconds * interval '1 second');
$$;
create function pg_temp.sell(n integer, team text, price integer) returns void
language sql as $$
  select pg_temp.offer(n, 500, 30);
  insert into public.bids (id, lot_id, team_id, amount)
    select pg_temp.id('e', n), pg_temp.id('d', n), id, price
    from public.teams where name = team;
  update public.lots set status = 'sold', current_bid_id = pg_temp.id('e', n)
    where id = pg_temp.id('d', n);
$$;
-- Bids as this person, and gives back 'accepted' or the refusal.
create function pg_temp.bid(who text, n integer, amount integer) returns text
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object(
    'sub', '00000000-0000-4000-8000-00000000000' || who)::text, true);
  set local role authenticated;
  perform public.place_bid(pg_temp.id('d', n), amount);
  reset role;
  return 'accepted';
exception when raise_exception then
  return sqlerrm;
end;
$$;
create function pg_temp.seconds_left(n integer) returns numeric language sql as
  $$ select extract(epoch from ends_at - clock_timestamp())
     from public.lots where id = pg_temp.id('d', n) $$;

update public.auctions set status = 'live' where name = 'One';
select pg_temp.offer(1, 700, 30);

-- Who can bid (R17)
set local role anon;
select throws_ok(
  $$ select public.place_bid(null, 700) $$, '42501', null, 'a visitor cannot bid'
);
reset role;
select is(pg_temp.bid('1', 1, 700), 'FORBIDDEN', 'an admin cannot bid');
select is(pg_temp.bid('d', 1, 700), 'FORBIDDEN', 'a manager from another auction cannot bid');
select is(pg_temp.bid('a', 9, 700), 'FORBIDDEN', 'nobody can bid on a lot that does not exist');

-- The exact next bid (R2, R3, R6)
select is(pg_temp.bid('a', 1, 699), 'OUTBID', 'a first bid below the base price is refused');
select is(pg_temp.bid('a', 1, 800), 'OUTBID', 'a first bid above the base price is refused');
select is(pg_temp.bid('a', 1, null), 'OUTBID', 'an empty bid is refused');
create temp table before as
  select version, (select ends_at from public.lots where status = 'open') as ends_at
  from public.auctions where name = 'One';
select is(pg_temp.bid('a', 1, 700), 'accepted', 'the first bid equals the base price');
select results_eq(
  $$ select a.version, l.ends_at from public.auctions a
     join public.lots l on l.auction_id = a.id where l.status = 'open' $$,
  $$ select version + 1, ends_at from before $$,
  'screens are told once, and an early bid leaves the timer alone'
);
select is(pg_temp.bid('a', 1, 800), 'ALREADY_HIGHEST', 'the highest bidder cannot bid again');
select is(pg_temp.bid('b', 1, 700), 'OUTBID', 'the same amount again is refused');
select is(pg_temp.bid('b', 1, 900), 'OUTBID', 'a step cannot be skipped');
select is(pg_temp.bid('b', 1, 800), 'accepted', 'the next bid adds the increment');
select is(
  public.get_auction_state(pg_temp.id('a', 1)) #> '{lot,next_bid}', '1050'::jsonb,
  'the state shows the next bid with the increment of the level reached'
);
select is(pg_temp.bid('a', 1, 900), 'OUTBID', 'the lower increment no longer works');
select is(pg_temp.bid('a', 1, 1050), 'accepted', 'a team can bid again after being outbid');
select results_eq(
  $$ select t.name, b.amount, l.current_bid_id = b.id, a.type::text
     from public.bids b join public.teams t on t.id = b.team_id
     join public.lots l on l.id = b.lot_id
     join public.actions a on a.bid_id = b.id and a.lot_id = l.id
     order by a.id $$,
  $$ values ('Team A', 700, false, 'bid'), ('Team B', 800, false, 'bid'),
            ('Team A', 1050, true, 'bid') $$,
  'each bid belongs to the team of its manager and is in the log for Undo'
);

-- The timer (R24)
select pg_temp.offer(2, 500, 15.5);
select pg_temp.bid('a', 2, 500);
select ok(pg_temp.seconds_left(2) between 15 and 15.5, 'a bid above 15 seconds does not add time');
update public.lots set ends_at = clock_timestamp() + interval '5 seconds' where status = 'open';
select pg_temp.bid('b', 2, 600);
select ok(pg_temp.seconds_left(2) between 14.5 and 15, 'a late bid sets the timer to 15 seconds');
update public.lots set ends_at = clock_timestamp() where status = 'open';
select is(pg_temp.bid('a', 2, 1000), 'BIDDING_CLOSED', 'no bid is accepted at zero');
update public.lots set status = 'unsold' where status = 'open';
select is(pg_temp.bid('a', 2, 1000), 'BIDDING_CLOSED', 'no bid is accepted after the result');

-- While paused or ended
select pg_temp.offer(3, 500, 30);
update public.lots set ends_at = null, remaining_ms = 9000 where status = 'open';
update public.auctions set status = 'paused' where name = 'One';
select is(pg_temp.bid('a', 3, 500), 'NOT_LIVE', 'no bid is accepted while paused');
update public.auctions set status = 'live' where name = 'One';

-- Budgets (R25), with the example in ARCHITECTURE.md: the limit is 5,000
select pg_temp.sell(11, 'Team A', 1500), pg_temp.sell(12, 'Team A', 2500);
select pg_temp.offer(4, 5001, 30);
select is(pg_temp.bid('a', 4, 5001), 'OVER_MAX_BID', 'one point above the maximum bid is refused');
select is(pg_temp.bid('b', 4, 5001), 'accepted', 'a team with more points can make the same bid');
select pg_temp.offer(5, 5000, 30);
select is(pg_temp.bid('a', 5, 5000), 'accepted', 'a bid of exactly the maximum is accepted');

-- Full squad (R25)
select pg_temp.sell(20 + n, 'Team C', 500) from generate_series(1, 5) n;
select pg_temp.offer(6, 500, 30);
select is(pg_temp.bid('c', 6, 500), 'accepted', 'a team with one place left can bid');
select pg_temp.sell(26, 'Team C', 500);
select pg_temp.offer(7, 500, 30);
select is(pg_temp.bid('c', 7, 500), 'SQUAD_FULL', 'a full squad cannot bid');

select * from finish();
rollback;
