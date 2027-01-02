-- T23: the increment follows the current bid (R12). See "Increment rule" in
-- ARCHITECTURE.md section 5. An auction without higher levels works as before.

alter table public.auctions
  add column higher_from integer[] not null default '{}',
  add column higher_increments integer[] not null default '{}';

comment on column public.auctions.increment is
  'Added to the current bid until it reaches the first value of higher_from.';
comment on column public.auctions.higher_from is
  'The current bids from which the increment at the same place in higher_increments is used.';

create function public.guard_increments() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- unnest fills the shorter list with nulls, which "is not true" also refuses.
  if exists (
    select
    from unnest(new.higher_from, new.higher_increments)
      with ordinality as level(starts, step, place)
    where (
      level.step > 0
      and level.starts > case level.place
        when 1 then new.min_base_price
        else new.higher_from[level.place - 1]
      end
    ) is not true
  ) then
    raise exception 'INCREMENT_INVALID';
  end if;
  return new;
end;
$$;

create trigger guard_increments before insert or update on public.auctions
  for each row execute function public.guard_increments();

revoke execute on function public.guard_increments()
from public, anon, authenticated, service_role;

-- The same as before, except that the increments are now locked for everyone.
create or replace function public.guard_auction() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- R12, R23 and ARCHITECTURE.md section 7, for everyone.
  if old.status <> 'draft' and
     (new.sport, new.budget, new.min_squad, new.max_squad, new.min_base_price,
      new.increment, new.higher_from, new.higher_increments)
     is distinct from
     (old.sport, old.budget, old.min_squad, old.max_squad, old.min_base_price,
      old.increment, old.higher_from, old.higher_increments)
  then
    raise exception 'SETUP_LOCKED';
  end if;

  if new.min_base_price > old.min_base_price and exists (
    select from public.players
    where auction_id = new.id and base_price < new.min_base_price
  ) then
    raise exception 'BASE_PRICE_TOO_LOW';
  end if;

  -- Every change tells browsers to refresh (R4), so no change can forget to.
  new.version := old.version + 1;
  return new;
end;
$$;

drop function public.set_increment(uuid, integer);

-- The same as before, with the increment of the highest level that was reached.
create or replace function public.next_bid(lot_id uuid) returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    b.amount::bigint + coalesce(
      (
        select level.step
        from unnest(a.higher_from, a.higher_increments) as level(starts, step)
        where level.starts <= b.amount
        order by level.starts desc
        limit 1
      ),
      a.increment
    ),
    p.base_price
  )
  from public.lots l
  join public.auctions a on a.id = l.auction_id
  join public.players p on p.id = l.player_id
  left join public.bids b on b.id = l.current_bid_id
  where l.id = next_bid.lot_id;
$$;

grant insert (higher_from, higher_increments), update (higher_from, higher_increments)
  on table public.auctions to authenticated;
