-- T08: the admin needs the managers' names to assign them to teams (R19).
-- Nobody using the app can write profiles, as before.
create policy "Admins can read every profile"
  on public.profiles for select to authenticated
  using ((select public.is_admin()));

-- The server creates a profile with each new account, and checks the role before
-- a password reset. It never changes or deletes one.
revoke all on table public.profiles from service_role;
grant select, insert on table public.profiles to service_role;
