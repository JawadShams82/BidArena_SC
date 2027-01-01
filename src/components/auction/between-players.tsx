import { points } from "@/lib/auction/format";
import type { AuctionState } from "@/lib/auction/state";

const waiting = {
  draft: "",
  live: "Waiting for the next player",
  paused: "The auction is paused",
  ended: "The auction has ended",
};

/** Shown while no player is on offer: the last result, and what comes next. */
export function BetweenPlayers({ state }: { state: AuctionState }) {
  const last = state.last_action;

  return (
    <div className="flex flex-col gap-4 text-center">
      <div role="status">
        {last?.type === "mark_sold" && (
          <div
            key={last.id}
            className="animate-result rounded-card bg-green p-4 text-on-accent md:p-6"
          >
            <p className="type-h1">Sold</p>
            <p className="type-h2 wrap-anywhere">
              {last.player} to {last.team}
            </p>
            <p className="type-h2">{points(last.amount ?? 0)}</p>
          </div>
        )}
        {last?.type === "mark_unsold" && (
          <div className="rounded-card border border-border-control bg-surface-raised p-4 md:p-6">
            <p className="type-h1">Unsold</p>
            <p className="type-h2 wrap-anywhere">{last.player}</p>
          </div>
        )}
      </div>
      <p className="type-h2 py-4">{waiting[state.auction.status]}</p>
    </div>
  );
}
