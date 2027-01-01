-- Limits that hold no matter who makes the change. All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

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
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 5, 8, 500, 100),
  ('a0000000-0000-4000-8000-000000000002', 'Two', 'cricket', 10000, 5, 8, 500, 100);

-- Settings
select throws_ok($$ update public.auctions set name = ' ' $$, '23514', null, 'a blank auction name is refused');
select throws_ok('update public.auctions set budget = 0', '23514', null, 'a budget of 0 is refused');
select throws_ok('update public.auctions set min_squad = 0', '23514', null, 'a minimum squad of 0 is refused');
select throws_ok('update public.auctions set max_squad = 4', '23514', null, 'a maximum squad below the minimum is refused');
select lives_ok('update public.auctions set max_squad = 5', 'a maximum squad equal to the minimum is accepted');
select throws_ok('update public.auctions set min_base_price = 0', '23514', null, 'a lowest base price of 0 is refused');
select throws_ok('update public.auctions set increment = 0', '23514', null, 'an increment of 0 is refused');

-- Teams
select lives_ok(
  $$ insert into public.teams (id, auction_id, name, manager_id) values
     ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Team A',
      '00000000-0000-4000-8000-000000000002') $$,
  'a team can have a manager'
);
select throws_ok(
  $$ insert into public.teams (auction_id, name, manager_id) values
     ('a0000000-0000-4000-8000-000000000001', 'Team B', '00000000-0000-4000-8000-000000000002') $$,
  '23505', null, 'a manager cannot have two teams in one auction'
);
select lives_ok(
  $$ insert into public.teams (auction_id, name, manager_id) values
     ('a0000000-0000-4000-8000-000000000002', 'Team A', '00000000-0000-4000-8000-000000000002') $$,
  'a manager can have a team in another auction'
);
select lives_ok(
  $$ insert into public.teams (id, auction_id, name) values
     ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Team B'),
     ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Team C') $$,
  'teams can wait for their managers'
);
select throws_ok(
  $$ update public.teams set manager_id = '00000000-0000-4000-8000-000000000001' where name = 'Team B' $$,
  'P0001', 'NOT_A_MANAGER', 'an admin cannot be a team manager'
);
select throws_ok(
  $$ delete from auth.users where id = '00000000-0000-4000-8000-000000000002' $$,
  '23503', null, 'an account that manages a team cannot be deleted'
);

-- Players
select throws_ok(
  $$ insert into public.players (auction_id, name, department, base_price) values
     ('a0000000-0000-4000-8000-000000000001', 'Cheap', 'Physics', 499) $$,
  'P0001', 'BASE_PRICE_TOO_LOW', 'a base price one point below the lowest is refused'
);
select lives_ok(
  $$ insert into public.players (id, auction_id, name, department, base_price) values
     ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Player One', 'Physics', 500),
     ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Player Two', 'Maths', 600),
     ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000002', 'Player Three', 'Law', 500) $$,
  'a base price equal to the lowest is accepted'
);
select throws_ok(
  $$ update public.auctions set min_base_price = 501 where name = 'One' $$,
  'P0001', 'BASE_PRICE_TOO_LOW', 'the lowest base price cannot rise above a player'
);

-- Version
update public.auctions set version = 40 where name = 'One';
select ok((select version < 40 from public.auctions where name = 'One'), 'the version only counts up, whatever it is set to');
create temp table before as select version from public.auctions where name = 'One';
update public.players set department = 'Chemistry' where name = 'Player One';
select is(
  (select version from public.auctions where name = 'One'), (select version + 1 from before),
  'changing a player increases the version by one'
);
update public.teams set name = 'Team Bee' where name = 'Team B';
select is(
  (select version from public.auctions where name = 'One'), (select version + 2 from before),
  'changing a team increases the version by one'
);

-- One active auction (R21)
update public.auctions set status = 'live' where name = 'One';
select throws_ok(
  $$ update public.auctions set status = 'live' where name = 'Two' $$,
  '23505', null, 'a second live auction is refused'
);
select throws_ok(
  $$ update public.auctions set status = 'paused' where name = 'Two' $$,
  '23505', null, 'a paused auction beside a live one is refused'
);
update public.auctions set status = 'paused' where name = 'One';
select throws_ok(
  $$ update public.auctions set status = 'live' where name = 'Two' $$,
  '23505', null, 'a live auction beside a paused one is refused'
);
update public.auctions set status = 'live' where name = 'One';

-- After Start
select throws_ok($$ update public.auctions set budget = 20000 where name = 'One' $$, 'P0001', 'SETUP_LOCKED', 'the budget is locked after Start');
select throws_ok($$ update public.auctions set min_squad = 4 where name = 'One' $$, 'P0001', 'SETUP_LOCKED', 'the minimum squad is locked after Start');
select throws_ok($$ update public.auctions set max_squad = 9 where name = 'One' $$, 'P0001', 'SETUP_LOCKED', 'the maximum squad is locked after Start');
select throws_ok($$ update public.auctions set min_base_price = 400 where name = 'One' $$, 'P0001', 'SETUP_LOCKED', 'the lowest base price is locked after Start');
select throws_ok($$ update public.auctions set sport = 'cricket' where name = 'One' $$, 'P0001', 'SETUP_LOCKED', 'the sport is locked after Start');
select throws_ok(
  $$ insert into public.teams (auction_id, name) values ('a0000000-0000-4000-8000-000000000001', 'Late') $$,
  'P0001', 'SETUP_LOCKED', 'a team cannot join after Start'
);
select throws_ok($$ delete from public.teams where name = 'Team C' $$, 'P0001', 'SETUP_LOCKED', 'a team cannot leave after Start');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select throws_ok(
  $$ update public.auctions set increment = 200 where name = 'One' $$,
  'P0001', 'SETUP_LOCKED', 'an admin cannot edit the increment directly after Start'
);
reset role;
select lives_ok($$ update public.auctions set increment = 200 where name = 'One' $$, 'a database function can change the increment after Start');

-- Lots and bids
insert into public.lots (id, auction_id, player_id, ends_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', now());
select throws_ok(
  $$ insert into public.lots (auction_id, player_id, ends_at) values
     ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', now()) $$,
  '23505', null, 'a second open lot is refused'
);
select throws_ok(
  $$ insert into public.lots (auction_id, player_id, ends_at) values
     ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', now()) $$,
  '23503', null, 'a player from another auction is refused'
);
select throws_ok('update public.lots set remaining_ms = 5', '23514', null, 'an open lot cannot be both running and paused');
select throws_ok($$ update public.lots set status = 'sold' $$, '23514', null, 'a sale needs a bid');
insert into public.bids (id, lot_id, team_id, amount) values
  ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 500);
select throws_ok(
  $$ insert into public.bids (lot_id, team_id, amount) values
     ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 500) $$,
  '23505', null, 'two bids of the same amount are refused'
);
update public.lots set status = 'sold', current_bid_id = 'e0000000-0000-4000-8000-000000000001';
select throws_ok(
  $$ insert into public.lots (auction_id, player_id, status, current_bid_id, id) values
     ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'sold',
      'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000009') $$,
  '23505', null, 'a player cannot be sold twice'
);

-- Offered players (R20)
select throws_ok($$ delete from public.players where name = 'Player One' $$, 'P0001', 'PLAYER_ALREADY_OFFERED', 'an offered player cannot be removed');
select throws_ok($$ update public.players set base_price = 700 where name = 'Player One' $$, 'P0001', 'PLAYER_ALREADY_OFFERED', 'an offered player keeps their base price');
select lives_ok($$ update public.players set name = 'Player 1' where name = 'Player One' $$, 'an offered player''s name can be corrected');

select lives_ok($$ delete from public.auctions where name = 'Two' $$, 'deleting a draft removes its teams and players');

select * from finish();
rollback;
