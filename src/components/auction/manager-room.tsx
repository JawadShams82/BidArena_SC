"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { placeBid } from "@/lib/auction/bid";
import type { Clock } from "@/lib/auction/clock";
import type { Connection } from "@/lib/auction/follow-auction";
import { points } from "@/lib/auction/format";
import type { AuctionState, TeamState } from "@/lib/auction/state";
import { useAuctionState } from "@/lib/auction/use-auction-state";
import { createClient } from "@/lib/supabase/browser";
import { BetweenPlayers } from "./between-players";
import { BidButton, type SendBid } from "./bid-button";
import { BidDisplay } from "./bid-display";
import { BidHistory } from "./bid-history";
import { PlayerCard } from "./player-card";
import { RoomHeader } from "./room-header";
import { SquadList, TeamRow } from "./team-row";
import { Timer } from "./timer";

/** Where a manager follows the auction and bids for their own team. */
export function ManagerRoom({ initial }: { initial: AuctionState }) {
  const live = useAuctionState(initial.auction.id, initial);
  return (
    <ManagerRoomView
      {...live}
      state={live.state ?? initial}
      sendBid={(lotId, amount) => placeBid(createClient(), lotId, amount)}
    />
  );
}

type ManagerRoomViewProps = {
  state: AuctionState;
  connection: Connection;
  clock: Clock;
  sendBid: SendBid;
};

const panels = ["Squad", "Teams", "History"] as const;

/** The same screen without the live connection, so that it can be tested. */
export function ManagerRoomView(props: ManagerRoomViewProps) {
  const { state, connection, clock, sendBid } = props;
  const [panel, setPanel] = useState<(typeof panels)[number]>("Squad");
  const { auction, lot, teams, my_team } = state;
  const team = teams.find(({ id }) => id === my_team?.id);
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? "";
  const highest = lot?.bids[0];
  // A phone shows one panel at a time; wider screens show all three.
  const shown = (name: typeof panel) => (panel === name ? "" : "max-md:hidden");

  return (
    <div className="mx-auto flex max-w-480 flex-col gap-3 p-4 max-md:pt-3 max-md:pb-32 md:gap-6 md:p-6">
      <RoomHeader state={state} connection={connection} />
      {!team && (
        <p className="text-danger">
          Your account has no team in this auction. Ask the admin. If you had a
          team before, log out and log in again.
        </p>
      )}

      <div className="grid items-start gap-3 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
        {lot ? (
          <>
            <Card className="flex flex-col gap-3 md:order-2 md:gap-6">
              <BidDisplay
                bid={
                  highest && {
                    amount: highest.amount,
                    team: teamName(highest.team_id),
                  }
                }
              />
              <Timer state={state} lot={lot} clock={clock} />
              {team && (
                <div
                  data-bottom-bar
                  className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-border max-md:bg-surface max-md:px-4 max-md:py-2"
                >
                  <BidButton
                    key={lot.id}
                    state={state}
                    lot={lot}
                    team={team}
                    clock={clock}
                    connection={connection}
                    sendBid={sendBid}
                  />
                </div>
              )}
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

        <div role="group" aria-label="Show" className="flex gap-2 md:hidden">
          {panels.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={panel === name}
              onClick={() => setPanel(name)}
              className={`min-h-11 flex-1 cursor-pointer rounded-control border ${
                panel === name
                  ? "border-violet bg-surface-raised text-violet"
                  : "border-border-control"
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        {/* One side column on a wide screen; separate cards on smaller ones. */}
        <div className="contents xl:order-3 xl:row-span-2 xl:flex xl:flex-col xl:gap-6">
          <Card title="Your team" className={`md:order-3 ${shown("Squad")}`}>
            {team ? (
              <OwnTeam team={team} maxSquad={auction.max_squad} />
            ) : (
              <p className="text-text-muted">No team</p>
            )}
          </Card>
          <Card
            title="Teams"
            className={`md:order-5 md:col-span-2 ${shown("Teams")}`}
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
        </div>
        <Card
          title="Bid history"
          className={`md:order-4 xl:col-span-2 ${shown("History")}`}
        >
          {lot && <BidHistory bids={lot.bids} teamName={teamName} />}
          <h3 className={`type-label mb-2 text-text-muted ${lot ? "mt-6" : ""}`}>
            Your earlier bids
          </h3>
          <BidHistory bids={my_team?.earlier_bids ?? []} teamName={teamName} />
        </Card>
      </div>
    </div>
  );
}

function OwnTeam({ team, maxSquad }: { team: TeamState; maxSquad: number }) {
  const full = team.players_owned >= maxSquad;

  return (
    <div className="flex flex-col gap-4">
      <p className="wrap-anywhere">{team.name}</p>
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <dt className="type-label text-text-muted">Points left</dt>
          <dd className="type-h2 text-gold">{points(team.budget_left)}</dd>
        </div>
        <div>
          <dt className="type-label text-text-muted">Maximum bid</dt>
          <dd className={`type-h2 ${full ? "" : "text-gold"}`}>
            {full ? "Squad full" : points(team.max_bid)}
          </dd>
        </div>
      </dl>
      <div>
        <h3 className="type-label mb-2 text-text-muted">
          Squad: {team.players_owned} of {maxSquad}
        </h3>
        <SquadList squad={team.squad} />
      </div>
    </div>
  );
}
