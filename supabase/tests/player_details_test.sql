-- Position and player type (T22, R29). All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin');
delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-000000000001', 'One', 'football', 10000, 1, 3, 500, 100);

select set_config('request.jwt.claims',
  '{"sub": "00000000-0000-4000-8000-000000000001"}', true);
set local role authenticated;

select lives_ok($$
  insert into public.players
    (auction_id, name, department, base_price, position, player_type)
  select 'a0000000-0000-4000-8000-000000000001', 'Player ' || n, 'Law', 500,
    'GK', 'Gold'
  from generate_series(1, 250) n
$$, 'an admin adds many players together');
select throws_ok($$
  insert into public.players (auction_id, name, department, base_price) values
    ('a0000000-0000-4000-8000-000000000001', 'Good', 'Law', 500),
    ('a0000000-0000-4000-8000-000000000001', 'Too cheap', 'Law', 499)
$$, 'BASE_PRICE_TOO_LOW', 'one wrong player stops the whole list');
select is((select count(*)::integer from public.players), 250, 'nothing of it is kept');
select lives_ok($$
  insert into public.players (auction_id, name, department, base_price) values
    ('a0000000-0000-4000-8000-000000000001', 'No details', 'Law', 500)
$$, 'both details can be left out');
select throws_ok($$ update public.players set position = ' ' $$, '23514', null,
  'a position is never blank');

reset role;
update public.auctions set status = 'live';
insert into public.lots (auction_id, player_id, ends_at)
  select auction_id, id, now() + interval '30 seconds'
  from public.players where name = 'Player 1';
set local role anon;
select is(
  (select jsonb_build_array(p -> 'position', p -> 'player_type')
   from (select public.get_auction_state('a0000000-0000-4000-8000-000000000001')
     #> '{lot,player}' as p) x),
  '["GK", "Gold"]', 'a visitor sees both for the player on offer');

select * from finish();
rollback;
