-- T11: offering a player (R11, R24) and controlling the bidding (R12).

create function public.open_lot(auction_id uuid, player_id uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
  new_lot uuid;
begin
  if auction.status <> 'live' then
    raise exception 'NOT_LIVE';
  end if;
  if exists (
    select from public.lots l where l.auction_id = auction.id and l.status = 'open'
  ) then
    raise exception 'LOT_ALREADY_OPEN';
  end if;
  -- An unsold player, or one whose lot was undone, can be offered again.
  if not exists (
    select from public.players p
    where p.id = open_lot.player_id and p.auction_id = auction.id
  ) or exists (
    select from public.lots l
    where l.player_id = open_lot.player_id and l.status = 'sold'
  ) then
    raise exception 'PLAYER_UNAVAILABLE';
  end if;

  insert into public.lots (auction_id, player_id, ends_at)
  values (auction.id, open_lot.player_id, clock_timestamp() + interval '30 seconds')
  returning id into new_lot;
  insert into public.actions (auction_id, type, lot_id)
  values (auction.id, 'open_lot', new_lot);
  perform public.touch_auction(auction.id);
  return new_lot;
end;
$$;

-- Not in the action log, because Undo does not cover it (R14).
create function public.set_increment(auction_id uuid, amount integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(auction_id);
begin
  if auction.status not in ('live', 'paused') then
    raise exception 'NOT_LIVE';
  end if;
  if amount is null or amount < 1 then
    raise exception 'INCREMENT_INVALID';
  end if;
  update public.auctions set increment = amount where id = auction.id;
end;
$$;

create function public.close_bidding(lot_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(
    (select l.auction_id from public.lots l where l.id = close_bidding.lot_id));
begin
  if auction.status <> 'live' then
    raise exception 'NOT_LIVE';
  end if;
  update public.lots l set ends_at = clock_timestamp()
  where l.id = close_bidding.lot_id and l.status = 'open'
    and l.ends_at > clock_timestamp();
  if not found then
    raise exception 'BIDDING_CLOSED';
  end if;
  insert into public.actions (auction_id, type, lot_id)
  values (auction.id, 'close_bidding', close_bidding.lot_id);
  perform public.touch_auction(auction.id);
end;
$$;

revoke execute on function
  public.open_lot(uuid, uuid), public.set_increment(uuid, integer),
  public.close_bidding(uuid)
from public, anon, authenticated, service_role;
-- These refuse everyone but an admin themselves.
grant execute on function
  public.open_lot(uuid, uuid), public.set_increment(uuid, integer),
  public.close_bidding(uuid)
to authenticated;
