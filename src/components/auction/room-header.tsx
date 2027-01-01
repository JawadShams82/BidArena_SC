import { useState } from "react";
import { StatusPill } from "@/components/ui/status-pill";
import type { Connection } from "@/lib/auction/follow-auction";
import { undoneBetween } from "@/lib/auction/format";
import type { AuctionState } from "@/lib/auction/state";

type RoomHeaderProps = { state: AuctionState; connection: Connection };

/** The auction's name and status, and a lost connection or an undo in words. */
export function RoomHeader({ state, connection }: RoomHeaderProps) {
  const undone = useUndone(state);

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="type-h2 min-w-0 wrap-anywhere">{state.auction.name}</h1>
        <div className="flex flex-wrap gap-2">
          <StatusPill status={state.auction.status} />
          {connection === "reconnecting" && (
            <StatusPill status="reconnecting" />
          )}
        </div>
      </header>
      {/* Always on the page: screen readers can miss a message area that
          appears together with its message. */}
      <div role="status">
        {connection === "reconnecting" && (
          <p className="mt-3 text-danger">
            Connection lost. What you see may be old. Trying again…
          </p>
        )}
        {undone && <p className="mt-3">Undone: {undone}</p>}
      </div>
    </div>
  );
}

/** What was just undone. The message goes away with the next change. */
function useUndone(state: AuctionState) {
  const [seen, setSeen] = useState(state);
  const [undone, setUndone] = useState<string>();
  if (state !== seen) {
    setSeen(state);
    // The same version again is only a reload, not a change.
    if (state.auction.version !== seen.auction.version)
      setUndone(undoneBetween(seen, state));
  }
  return undone;
}
