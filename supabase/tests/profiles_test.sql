begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- Invented accounts. The password column stays empty, so nobody can log in with them.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'manager@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'no-profile@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-000000000001', 'Test Admin', 'admin'),
  ('00000000-0000-4000-8000-000000000002', 'Test Manager', 'manager');

select columns_are(
  'public', 'profiles', array['id', 'display_name', 'role'],
  'profiles has the columns in ARCHITECTURE.md'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'row level security is on'
);
select throws_ok(
  $$ update public.profiles set role = 'owner' $$,
  '22P02', null, 'a role other than admin or manager is refused'
);
select throws_ok(
  $$ update public.profiles set display_name = '  ' $$,
  '23514', null, 'an empty name is refused'
);

-- Visitor
set local role anon;
select throws_ok(
  'select * from public.profiles', '42501', null, 'a visitor cannot read profiles'
);
select throws_ok(
  $$ insert into public.profiles values (gen_random_uuid(), 'Visitor', 'admin') $$,
  '42501', null, 'a visitor cannot create a profile'
);
select throws_ok(
  $$ update public.profiles set role = 'admin' $$,
  '42501', null, 'a visitor cannot change roles'
);
select throws_ok(
  'delete from public.profiles', '42501', null, 'a visitor cannot delete profiles'
);

-- Manager
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000002", "role": "authenticated"}';
select results_eq(
  'select display_name, role::text from public.profiles',
  $$ values ('Test Manager', 'manager') $$,
  'a manager reads their own profile and no other'
);
select throws_ok(
  $$ update public.profiles set role = 'admin' where id = auth.uid() $$,
  '42501', null, 'a manager cannot change their own role'
);
select throws_ok(
  $$ update public.profiles set display_name = 'New name' where id = auth.uid() $$,
  '42501', null, 'a manager cannot change their own name'
);
select throws_ok(
  $$ insert into public.profiles values (auth.uid(), 'Test Manager', 'admin')
     on conflict (id) do update set role = 'admin' $$,
  '42501', null, 'a manager cannot replace their own profile'
);
select throws_ok(
  'delete from public.profiles where id = auth.uid()',
  '42501', null, 'a manager cannot delete their own profile'
);

-- Admin
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000001", "role": "authenticated"}';
select results_eq(
  'select display_name, role::text from public.profiles order by display_name',
  $$ values ('Test Admin', 'admin'), ('Test Manager', 'manager') $$,
  'an admin reads every profile'
);
select throws_ok(
  $$ update public.profiles set role = 'manager' where id = auth.uid() $$,
  '42501', null, 'an admin cannot change their own role'
);

-- Login that was never given a role, as after an unwanted sign-up
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000003", "role": "authenticated"}';
select is_empty(
  'select * from public.profiles', 'a login without a profile sees nothing'
);
select throws_ok(
  $$ insert into public.profiles values (auth.uid(), 'Self-made admin', 'admin') $$,
  '42501', null, 'a login without a profile cannot make itself an admin'
);
-- Role claims typed into a user's own details must count for nothing.
set local request.jwt.claims = '{"sub": "00000000-0000-4000-8000-000000000003", "role": "authenticated", "user_metadata": {"role": "admin"}}';
select is_empty(
  'select * from public.profiles', 'a role in user details gives no access'
);

set local role service_role;
select lives_ok(
  $$ insert into public.profiles values
     ('00000000-0000-4000-8000-000000000003', 'New Manager', 'manager') $$,
  'the server can create a profile'
);
select throws_ok(
  $$ update public.profiles set role = 'admin' $$,
  '42501', null, 'the server cannot change a role'
);

reset role;
select lives_ok(
  $$ delete from auth.users where id = '00000000-0000-4000-8000-000000000002' $$,
  'an account can be deleted'
);
select is_empty(
  $$ select * from public.profiles where id = '00000000-0000-4000-8000-000000000002' $$,
  'deleting an account removes its profile'
);

select * from finish();
rollback;
