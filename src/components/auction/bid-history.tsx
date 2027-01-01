import { points, timeOfDay } from "@/lib/auction/format";
import type { Bid } from "@/lib/auction/state";

type BidHistoryProps = { bids: Bid[]; teamName: (id: string) => string };

/** The bids on the current player, newest first. */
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
            {teamName(bid.team_id)}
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
