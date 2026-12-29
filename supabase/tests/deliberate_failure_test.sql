-- Temporary: proves that a failing pgTAP test fails CI. Removed in the next commit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
select is(1, 2, 'deliberate failure');
select * from finish();
rollback;
