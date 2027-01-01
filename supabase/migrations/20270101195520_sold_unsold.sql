-- T13: recording the result of a lot (R13). Budgets and squads follow by
-- themselves, because they are calculated from the sold lots (R7, R8).

-- The part that Sold and Unsold share. Only those two functions call it.
create function public.decide_lot(
  lot_id uuid, result public.lot_status, action public.action_type
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  auction public.auctions := public.lock_auction_as_admin(
    (select l.auction_id from public.lots l where l.id = decide_lot.lot_id));
  lot public.lots;
begin
  if auction.status <> 'live' then
    raise exception 'NOT_LIVE';
  end if;
  select l.* into lot from public.lots l where l.id = decide_lot.lot_id;
  if lot.status <> 'open' then
    raise exception 'ALREADY_DECIDED';
  end if;
  if lot.ends_at > clock_timestamp() then
    raise exception 'DECISION_NOT_READY';
  end if;
  if result = 'sold' and lot.current_bid_id is null then
    raise exception 'NO_BIDS';
  end if;

  -- The bid and the end time stay as they are, so that Undo can return here.
  update public.lots l set status = result where l.id = lot.id;
  insert into public.actions (auction_id, type, lot_id, bid_id)
  values (auction.id, action, lot.id, lot.current_bid_id);
  perform public.touch_auction(auction.id);
end;
$$;

create function public.mark_sold(lot_id uuid) returns void
language sql security definer set search_path = ''
as $$
  select public.decide_lot(lot_id, 'sold', 'mark_sold');
$$;

create function public.mark_unsold(lot_id uuid) returns void
language sql security definer set search_path = ''
as $$
  select public.decide_lot(lot_id, 'unsold', 'mark_unsold');
$$;

revoke execute on function
  public.decide_lot(uuid, public.lot_status, public.action_type),
  public.mark_sold(uuid), public.mark_unsold(uuid)
from public, anon, authenticated, service_role;
-- These refuse everyone but an admin themselves.
grant execute on function public.mark_sold(uuid), public.mark_unsold(uuid)
to authenticated;
