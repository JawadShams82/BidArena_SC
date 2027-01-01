"use client";

import { Card } from "@/components/ui/card";
import type { Clock } from "@/lib/auction/clock";
import type { Connection } from "@/lib/auction/follow-auction";
import type { AuctionState } from "@/lib/auction/state";
import { useAuctionState } from "@/lib/auction/use-auction-state";
import { BetweenPlayers } from "./between-players";
import { BidDisplay } from "./bid-display";
import { BidHistory } from "./bid-history";
import { PlayerCard } from "./player-card";
import { RoomHeader } from "./room-header";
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
  const { auction, lot, teams } = state;
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? "";
  const highest = lot?.bids[0];

  return (
    <div className="mx-auto flex max-w-480 flex-col gap-4 p-4 md:gap-6 md:p-6">
      <RoomHeader state={state} connection={connection} />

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
