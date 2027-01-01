-- Two managers acting at the same moment (R3). All data is invented.
--
-- Real collisions need separate connections, which see only saved data. So,
-- unlike the other tests, this one saves its data and deletes it at the end.
create extension if not exists pgtap with schema extensions;
create extension if not exists dblink with schema extensions;

create function pg_temp.clean() returns void language sql as $$
  update public.lots set current_bid_id = null, status = 'cancelled'
    where auction_id = 'a0000000-0000-4000-8000-0000000000ff';
  delete from public.actions where auction_id = 'a0000000-0000-4000-8000-0000000000ff';
  delete from public.bids where lot_id = 'd0000000-0000-4000-8000-0000000000ff';
  delete from public.lots where auction_id = 'a0000000-0000-4000-8000-0000000000ff';
  delete from public.auctions where id = 'a0000000-0000-4000-8000-0000000000ff';
  delete from auth.users where email in ('race-a@example.test', 'race-b@example.test');
$$;
select pg_temp.clean(); -- in case an earlier run was interrupted

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000fa', 'race-a@example.test'),
  ('00000000-0000-4000-8000-0000000000fb', 'race-b@example.test');
insert into public.profiles (id, display_name, role) values
  ('00000000-0000-4000-8000-0000000000fa', 'Race A', 'manager'),
  ('00000000-0000-4000-8000-0000000000fb', 'Race B', 'manager');
insert into public.auctions
  (id, name, sport, budget, min_squad, max_squad, min_base_price, increment)
values
  ('a0000000-0000-4000-8000-0000000000ff', 'Race', 'football', 10000, 1, 2, 500, 100);
insert into public.teams (auction_id, name, manager_id) values
  ('a0000000-0000-4000-8000-0000000000ff', 'Team A', '00000000-0000-4000-8000-0000000000fa'),
  ('a0000000-0000-4000-8000-0000000000ff', 'Team B', '00000000-0000-4000-8000-0000000000fb');
insert into public.players (id, auction_id, name, department, base_price) values
  ('c0000000-0000-4000-8000-0000000000ff', 'a0000000-0000-4000-8000-0000000000ff',
   'Player', 'Law', 500);
update public.auctions set status = 'live' where name = 'Race';
insert into public.lots (id, auction_id, player_id, ends_at) values
  ('d0000000-0000-4000-8000-0000000000ff', 'a0000000-0000-4000-8000-0000000000ff',
   'c0000000-0000-4000-8000-0000000000ff', clock_timestamp() + interval '30 seconds');

-- One connection for each manager. The password is the local database's default.
create function pg_temp.connect(who text) returns void language plpgsql as $$
begin
  perform extensions.dblink_connect(who, format(
    'host=%s port=%s dbname=%s user=postgres password=postgres',
    host(inet_server_addr()), inet_server_port(), current_database()));
  perform extensions.dblink_exec(who, format(
    'set request.jwt.claims = %L; set role authenticated',
    json_build_object('sub', '00000000-0000-4000-8000-0000000000f' || who)));
end;
$$;
create function pg_temp.send(who text, amount integer) returns void language sql as $$
  select extensions.dblink_send_query(who, format(
    'select public.place_bid(''d0000000-0000-4000-8000-0000000000ff'', %s)', amount));
$$;
-- Waits until this many bids are queued behind the lock held by this test.
create function pg_temp.wait_for_queue(size integer) returns boolean
language plpgsql as $$
begin
  for i in 1..200 loop
    perform pg_stat_clear_snapshot();
    if (select count(*) from pg_stat_activity
        where wait_event_type = 'Lock' and query like '%place_bid%') = size then
      return true;
    end if;
    perform pg_sleep(0.05);
  end loop;
  return false;
end;
$$;
create function pg_temp.result(who text) returns text language plpgsql as $$
declare
  problem text;
begin
  perform * from extensions.dblink_get_result(who, false) as r(answer text);
  problem := extensions.dblink_error_message(who);
  perform * from extensions.dblink_get_result(who, false) as r(answer text);
  return case when problem = 'OK' then 'ok'
    else regexp_replace(problem, '^ERROR:\s+(\S+)[\s\S]*$', '\1') end;
end;
$$;

select plan(9);
select pg_temp.connect('a'), pg_temp.connect('b');

-- Both bids are waiting when the lock opens, so they truly arrive together.
begin;
select from public.auctions where name = 'Race' for update;
select pg_temp.send('a', 500), pg_temp.send('b', 500);
select ok(pg_temp.wait_for_queue(2), 'two equal bids wait at the same moment');
commit;
create temp table answers as select pg_temp.result('a') as a, pg_temp.result('b') as b;
select results_eq(
  'select least(a, b), greatest(a, b) from answers',
  $$ select least('ok', 'OUTBID'), greatest('ok', 'OUTBID') $$,
  'exactly one of them wins and the other is outbid'
);
select is(
  (select count(*)::integer from public.bids
   where lot_id = 'd0000000-0000-4000-8000-0000000000ff'),
  1, 'only the winning bid is saved'
);
select is(
  (select t.name from public.lots l
   join public.bids b on b.id = l.current_bid_id
   join public.teams t on t.id = b.team_id
   where l.id = 'd0000000-0000-4000-8000-0000000000ff'),
  (select case when a = 'ok' then 'Team A' else 'Team B' end from answers),
  'the team that was told it won is the highest bidder'
);

-- A bid sent in time that has to wait past zero is too late (R24).
update public.lots set ends_at = clock_timestamp() + interval '1 second'
  where id = 'd0000000-0000-4000-8000-0000000000ff';
begin;
select from public.auctions where name = 'Race' for update;
select pg_temp.send(case when a = 'ok' then 'b' else 'a' end, 600) from answers;
select ok(pg_temp.wait_for_queue(1), 'a bid waits while time is left');
select pg_sleep(1.1);
commit;
select is(
  (select pg_temp.result(case when a = 'ok' then 'b' else 'a' end) from answers),
  'BIDDING_CLOSED', 'it is refused if the time ran out while it waited'
);
select is(
  (select count(*)::integer from public.bids
   where lot_id = 'd0000000-0000-4000-8000-0000000000ff'),
  1, 'and it is not saved'
);

-- An admin's edit locks the team and then the auction. A bid that held the auction
-- while waiting for the team would block it, and the database would cancel one.
begin;
select from public.teams where name = 'Team A' and auction_id = 'a0000000-0000-4000-8000-0000000000ff' for update;
select pg_temp.send('a', 600);
select ok(pg_temp.wait_for_queue(1), 'a bid waits while an admin edits the team');
select lives_ok(
  $$ select from public.auctions where name = 'Race' for update nowait $$,
  'the waiting bid does not block the admin''s edit'
);
commit;
select pg_temp.result('a') as finished;

select extensions.dblink_disconnect('a'), extensions.dblink_disconnect('b');
select pg_temp.clean();
drop extension dblink;
select * from finish();
