import { points } from "@/lib/auction/format";

type BidDisplayProps = { bid?: { amount: number; team: string } };

/** The highest bid and its team (R3). Read out whenever it changes. */
export function BidDisplay({ bid }: BidDisplayProps) {
  return (
    <div role="status" aria-atomic="true">
      <p className="type-label text-text-muted">Current bid</p>
      {bid ? (
        // The key draws a new amount as new, which plays its short movement.
        <div key={bid.amount} className="animate-new-bid">
          <p className="type-display text-gold">{points(bid.amount)}</p>
          <p className="type-h2 mt-1 wrap-anywhere">{bid.team}</p>
        </div>
      ) : (
        <p className="type-h1">No bids yet</p>
      )}
    </div>
  );
}
