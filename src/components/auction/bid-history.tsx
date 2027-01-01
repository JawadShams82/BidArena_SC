import { points, timeOfDay } from "@/lib/auction/format";
import type { Bid, EarlierBid } from "@/lib/auction/state";

type BidHistoryProps = {
  bids: (Bid | EarlierBid)[];
  teamName: (id: string) => string;
};

/** Bids, newest first. Earlier bids also name their player (R9). */
export function BidHistory({ bids, teamName }: BidHistoryProps) {
  if (bids.length === 0) return <p className="text-text-muted">No bids yet</p>;
  return (
    <ol className="flex flex-col gap-2">
      {bids.map((bid) => (
        <li
          key={bid.id}
          className="flex flex-wrap items-baseline gap-x-4 rounded-control border border-border px-3 py-2"
        >
          <span className="min-w-0 flex-1 wrap-anywhere">
            {"player" in bid && <span className="block">{bid.player}</span>}
            <span className={"player" in bid ? "type-label text-text-muted" : ""}>
              {teamName(bid.team_id)}
            </span>
          </span>
          <span className="text-gold">{points(bid.amount)}</span>
          <time
            dateTime={bid.created_at}
            className="type-label text-text-muted"
          >
            {timeOfDay(bid.created_at)}
          </time>
        </li>
      ))}
    </ol>
  );
}
