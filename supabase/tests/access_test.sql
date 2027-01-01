-- Who can read and write what (ARCHITECTURE.md section 7). All data is invented.
begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'manager@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'no-profile@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Test Manager', 'manager');

delete from public.auctions;
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-000000000001', 'Draft', 'football', 10000, 1, 8, 500, 100),
  ('a0000000-0000-4000-8000-000000000002', 'Live', 'cricket', 10000, 1, 8, 500, 100);
insert into public.teams (id, auction_id, name, manager_id) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
   'Team A', '00000000-0000-4000-8000-000000000002');
insert into public.players (id, auction_id, name, department, base_price) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
   'Player One', 'Physics', 500);
update public.auctions set status = 'live' where name = 'Live';
insert into public.lots (id, auction_id, player_id, ends_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
   'c0000000-0000-4000-8000-000000000001', now() + interval '30 seconds');

-- Every table permission that exists, so an extra one fails this test.
select bag_eq(
  $$ select r.role || ' ' || c.relname || ' ' || p.privilege
     from unnest(array['anon', 'authenticated']) as r(role)
     cross join pg_class c
     cross join unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) as p(privilege)
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
       and case p.privilege
         when 'DELETE' then has_table_privilege(r.role, c.oid, 'DELETE')
         else has_any_column_privilege(r.role, c.oid, p.privilege) end $$,
  $$ values
     ('anon auctions SELECT'),
     ('authenticated auctions DELETE'), ('authenticated auctions INSERT'),
     ('authenticated auctions SELECT'), ('authenticated auctions UPDATE'),
     ('authenticated players DELETE'), ('authenticated players INSERT'),
     ('authenticated players SELECT'), ('authenticated players UPDATE'),
     ('authenticated profiles SELECT'),
     ('authenticated teams DELETE'), ('authenticated teams INSERT'),
     ('authenticated teams SELECT'), ('authenticated teams UPDATE') $$,
  'only the expected table permissions exist'
);
select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
       and not relrowsecurity $$,
  'every table has row level security'
);
-- Every function that can be called, so an extra one fails this test.
select bag_eq(
  $$ select r.role || ' ' || p.proname
     from unnest(array['anon', 'authenticated']) as r(role)
     cross join pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and has_function_privilege(r.role, p.oid, 'EXECUTE')
       and not exists (select from pg_depend d where d.objid = p.oid and d.deptype = 'e') $$,
  $$ values
     ('anon get_auction_state'),
     ('authenticated get_auction_state'), ('authenticated is_admin'),
     ('authenticated start_auction'), ('authenticated pause_auction'),
     ('authenticated resume_auction'), ('authenticated end_auction'),
     ('authenticated open_lot'), ('authenticated set_increment'),
     ('authenticated close_bidding'), ('authenticated place_bid'),
     ('authenticated mark_sold'), ('authenticated mark_unsold'),
     ('authenticated undo_last_action') $$,
  'only the expected functions can be called'
);

select is(
  (select string_agg(schemaname || '.' || tablename, ', ') from pg_publication_tables
   where pubname = 'supabase_realtime'),
  'public.auctions', 'only changes to auctions are announced'
);

-- Visitor ---------------------------------------------------------------------
set local role anon;
select results_eq(
  'select name from public.auctions', $$ values ('Live') $$,
  'a visitor reads only auctions that are not drafts'
);
select throws_ok('select * from public.teams', '42501', null, 'a visitor cannot read teams');
select throws_ok('select * from public.players', '42501', null, 'a visitor cannot read players');
select throws_ok('select * from public.lots', '42501', null, 'a visitor cannot read lots');
select throws_ok('select * from public.bids', '42501', null, 'a visitor cannot read bids');
select throws_ok('select * from public.actions', '42501', null, 'a visitor cannot read actions');
select throws_ok(
  $$ update public.auctions set name = 'Hacked' $$, '42501', null, 'a visitor cannot edit auctions'
);

-- Manager ---------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select results_eq(
  'select name from public.auctions', $$ values ('Live') $$,
  'a manager reads only auctions that are not drafts'
);
select is_empty('select * from public.teams', 'a manager cannot read teams directly');
select is_empty('select * from public.players', 'a manager cannot read players directly');
select throws_ok(
  $$ insert into public.auctions (name, sport, budget, min_squad, max_squad, min_base_price, increment)
     values ('Mine', 'football', 1, 1, 1, 1, 1) $$,
  '42501', null, 'a manager cannot create an auction'
);
select is_empty(
  $$ update public.auctions set name = 'Hacked' returning 1 $$, 'a manager cannot edit an auction'
);
select is_empty(
  'delete from public.auctions returning 1', 'a manager cannot delete an auction'
);
select throws_ok(
  $$ insert into public.teams (auction_id, name)
     values ('a0000000-0000-4000-8000-000000000001', 'Mine') $$,
  '42501', null, 'a manager cannot create a team'
);
select is_empty(
  $$ update public.teams set name = 'Hacked' returning 1 $$, 'a manager cannot edit their team'
);
select is_empty('delete from public.teams returning 1', 'a manager cannot delete a team');
select throws_ok(
  $$ insert into public.players (auction_id, name, department, base_price)
     values ('a0000000-0000-4000-8000-000000000001', 'Friend', 'Maths', 500) $$,
  '42501', null, 'a manager cannot add a player'
);
select is_empty(
  'update public.players set base_price = 501 returning 1', 'a manager cannot edit a player'
);
select is_empty('delete from public.players returning 1', 'a manager cannot remove a player');
select throws_ok(
  $$ insert into public.bids (lot_id, team_id, amount) values
     ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 500) $$,
  '42501', null, 'a manager cannot write a bid directly'
);
select throws_ok('select * from public.bids', '42501', null, 'a manager cannot read bids directly');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('player-photos', 'manager.png') $$,
  '42501', null, 'a manager cannot upload a photo'
);

-- Login without a role --------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000003", "role": "authenticated"}';
select is(public.is_admin(), false, 'a login without a profile is not an admin');
select throws_ok(
  $$ insert into public.teams (auction_id, name)
     values ('a0000000-0000-4000-8000-000000000001', 'Mine') $$,
  '42501', null, 'a login without a profile cannot create a team'
);

-- Admin -----------------------------------------------------------------------
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select results_eq(
  'select name from public.auctions order by name', $$ values ('Draft'), ('Live') $$,
  'an admin reads drafts too'
);
select lives_ok(
  $$ insert into public.auctions (name, sport, budget, min_squad, max_squad, min_base_price, increment)
     values ('New', 'football', 10000, 5, 8, 500, 100) $$,
  'an admin can create an auction'
);
select isnt_empty(
  $$ update public.auctions set budget = 12000 where name = 'Draft' returning 1 $$,
  'an admin can edit a draft'
);
select isnt_empty(
  $$ delete from public.auctions where name = 'New' returning 1 $$, 'an admin can delete a draft'
);
select is_empty(
  $$ delete from public.auctions where name = 'Live' returning 1 $$,
  'an admin cannot delete an auction that has started'
);
select throws_ok(
  $$ update public.auctions set status = 'live' $$, '42501', null,
  'an admin cannot change the status directly'
);
select throws_ok(
  'update public.auctions set version = 0', '42501', null, 'an admin cannot change the version'
);
select throws_ok(
  $$ insert into public.auctions (name, sport, status, budget, min_squad, max_squad, min_base_price, increment)
     values ('Skip', 'football', 'ended', 1, 1, 1, 1, 1) $$,
  '42501', null, 'an admin cannot choose the status of a new auction'
);
select lives_ok(
  $$ insert into public.teams (auction_id, name)
     values ('a0000000-0000-4000-8000-000000000001', 'Team B') $$,
  'an admin can create a team'
);
select isnt_empty(
  $$ update public.teams set name = 'Team C' where name = 'Team B' returning 1 $$,
  'an admin can edit a team'
);
select throws_ok(
  $$ update public.teams set auction_id = 'a0000000-0000-4000-8000-000000000002' $$,
  '42501', null, 'an admin cannot move a team to another auction'
);
select isnt_empty(
  $$ delete from public.teams where name = 'Team C' returning 1 $$, 'an admin can delete a team'
);
select lives_ok(
  $$ insert into public.players (auction_id, name, department, base_price)
     values ('a0000000-0000-4000-8000-000000000001', 'Player Two', 'Maths', 500) $$,
  'an admin can add a player'
);
select isnt_empty(
  $$ update public.players set department = 'History' where name = 'Player Two' returning 1 $$,
  'an admin can edit a player'
);
select isnt_empty(
  $$ delete from public.players where name = 'Player Two' returning 1 $$,
  'an admin can remove a player'
);
select throws_ok(
  $$ insert into public.lots (auction_id, player_id, ends_at) values
     ('a0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', now()) $$,
  '42501', null, 'an admin cannot write lots directly'
);
select throws_ok(
  'delete from public.bids', '42501', null, 'an admin cannot delete bids'
);
select throws_ok(
  'update public.actions set undone_at = now()', '42501', null, 'an admin cannot edit the action log'
);
select throws_ok(
  $$ select public.touch_auction('a0000000-0000-4000-8000-000000000002') $$,
  '42501', null, 'nobody can call the internal functions'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('player-photos', 'admin.png') $$,
  'an admin can upload a photo'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('other', 'admin.png') $$,
  '42501', null, 'an admin can upload only to the photo bucket'
);

-- Server key ------------------------------------------------------------------
set local role service_role;
select throws_ok(
  'delete from public.bids', '42501', null, 'the server key cannot write bids directly'
);

-- Photos ----------------------------------------------------------------------
set local role anon;
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('player-photos', 'visitor.png') $$,
  '42501', null, 'a visitor cannot upload a photo'
);
select is_empty('select * from storage.objects', 'a visitor cannot list photos');
reset role;
select results_eq(
  $$ select public, file_size_limit::bigint, allowed_mime_types
     from storage.buckets where id = 'player-photos' $$,
  $$ values (true, 2097152::bigint, array['image/jpeg', 'image/png', 'image/webp']) $$,
  'photos are public, at most 2 MB, and JPEG, PNG or WebP'
);

select * from finish();
rollback;
