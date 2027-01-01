-- Says who each account belongs to and what they may do (R19).
-- A login without a row here has no role, so it can open nothing.

create type public.user_role as enum ('admin', 'manager');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  role public.user_role not null
);

alter table public.profiles enable row level security;

-- Nobody using the app can write here, so nobody can change their own role.
-- Accounts are created by the server (T08) or in the Supabase dashboard.
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));
