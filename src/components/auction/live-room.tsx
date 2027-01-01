"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import type { Clock } from "@/lib/auction/clock";
import type { Connection } from "@/lib/auction/follow-auction";
import { undoneBetween } from "@/lib/auction/format";
import type { AuctionState } from "@/lib/auction/state";
import { useAuctionState } from "@/lib/auction/use-auction-state";
import { BetweenPlayers } from "./between-players";
import { BidDisplay } from "./bid-display";
import { BidHistory } from "./bid-history";
import { PlayerCard } from "./player-card";
import { TeamRow } from "./team-row";
import { Timer } from "./timer";

/** What spectators see (R18). Nothing here can change the auction. */
export function LiveRoom({ initial }: { initial: AuctionState }) {
  const live = useAuctionState(initial.auction.id, initial);
  return <LiveRoomView {...live} state={live.state ?? initial} />;
}

type LiveRoomViewProps = {
  state: AuctionState;
  connection: Connection;
  clock: Clock;
};

/** The same screen without the live connection, so that it can be tested. */
export function LiveRoomView({ state, connection, clock }: LiveRoomViewProps) {
  const undone = useUndone(state);
  const { auction, lot, teams } = state;
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? "";
  const highest = lot?.bids[0];

  return (
    <div className="mx-auto flex max-w-480 flex-col gap-4 p-4 md:gap-6 md:p-6">
      <div>
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="type-h2 min-w-0 wrap-anywhere">{auction.name}</h1>
          <div className="flex flex-wrap gap-2">
            <StatusPill status={auction.status} />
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

      <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
        {lot ? (
          <>
            <Card className="flex flex-col gap-6 md:order-2">
              <BidDisplay
                bid={
                  highest && {
                    amount: highest.amount,
                    team: teamName(highest.team_id),
                  }
                }
              />
              <Timer state={state} lot={lot} clock={clock} />
            </Card>
            <div className="md:order-1">
              <PlayerCard player={lot.player} />
            </div>
          </>
        ) : (
          <Card className="md:order-1 md:col-span-2">
            <BetweenPlayers state={state} />
          </Card>
        )}
        <Card
          title="Teams"
          className="md:order-3 md:col-span-2 xl:col-span-1 xl:row-span-2"
        >
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            {teams.map((team) => (
              <li key={team.id}>
                <TeamRow
                  team={team}
                  maxSquad={auction.max_squad}
                  leading={team.id === highest?.team_id}
                />
              </li>
            ))}
          </ul>
        </Card>
        {lot && (
          <Card title="Bid history" className="md:order-4 md:col-span-2">
            <BidHistory bids={lot.bids} teamName={teamName} />
          </Card>
        )}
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
