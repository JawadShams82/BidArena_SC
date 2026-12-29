begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

select has_table('public', 'auctions', 'auctions table exists');

select columns_are(
  'public', 'auctions',
  array['id', 'name', 'sport', 'status', 'budget', 'min_squad', 'max_squad',
        'min_base_price', 'increment', 'version'],
  'auctions has the columns in ARCHITECTURE.md'
);

select col_type_is('public', 'auctions', 'budget', 'integer', 'points are whole numbers');

select lives_ok(
  $$ insert into public.auctions
       (name, sport, budget, min_squad, max_squad, min_base_price, increment)
     values ('pgTAP auction', 'football', 10000, 5, 8, 500, 100) $$,
  'a complete auction is accepted'
);

select results_eq(
  $$ select status::text, version from public.auctions where name = 'pgTAP auction' $$,
  $$ values ('draft', 0) $$,
  'a new auction starts as a draft at version 0'
);

select throws_ok(
  $$ insert into public.auctions
       (name, sport, budget, min_squad, max_squad, min_base_price, increment)
     values ('pgTAP tennis', 'tennis', 10000, 5, 8, 500, 100) $$,
  '22P02', null, 'a sport other than football or cricket is refused'
);

select throws_ok(
  $$ update public.auctions set status = 'cancelled' where name = 'pgTAP auction' $$,
  '22P02', null, 'an unknown status is refused'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.auctions'::regclass),
  'row level security is on'
);

set local role anon;
select throws_ok(
  'select * from public.auctions', '42501', null, 'a visitor cannot read auctions yet'
);
select throws_ok(
  'delete from public.auctions', '42501', null, 'a visitor cannot delete auctions'
);

set local role authenticated;
select throws_ok(
  'select * from public.auctions', '42501', null, 'a logged-in user cannot read auctions yet'
);
select throws_ok(
  'delete from public.auctions', '42501', null, 'a logged-in user cannot delete auctions'
);

reset role;
select * from finish();
rollback;
