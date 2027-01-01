"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusPill } from "@/components/ui/status-pill";
import { adminProblems, sendAdminAction } from "@/lib/auction/admin-actions";
import type { Clock } from "@/lib/auction/clock";
import { errorMessage } from "@/lib/auction/error-messages";
import type { Connection } from "@/lib/auction/follow-auction";
import type { AuctionState } from "@/lib/auction/state";
import {
  useAdminActions,
  type AdminActions,
  type SendAction,
} from "@/lib/auction/use-admin-actions";
import { useAuctionState } from "@/lib/auction/use-auction-state";
import { createClient } from "@/lib/supabase/browser";
import { ActionBar, CloseBidding, RefusalMessage } from "./action-bar";
import { BetweenPlayers } from "./between-players";
import { BidDisplay } from "./bid-display";
import { BidHistory } from "./bid-history";
import { IncrementForm } from "./increment-form";
import { PlayerCard } from "./player-card";
import { PlayerPicker, type PickerPlayer } from "./player-picker";
import { RoomHeader } from "./room-header";
import { TeamRow } from "./team-row";
import { Timer } from "./timer";

type ControlRoomProps = {
  auction: { id: string; name: string };
  players: PickerPlayer[];
  /** Null before the auction starts. */
  initial: AuctionState | null;
};

/** Where an admin runs the whole auction, from Start to End. */
export function ControlRoom({ auction, players, initial }: ControlRoomProps) {
  const live = useAuctionState(auction.id, initial);
  return (
    <ControlRoomView
      {...live}
      auction={auction}
      players={players}
      send={(action) => sendAdminAction(createClient(), auction.id, action)}
    />
  );
}

type ControlRoomViewProps = Omit<ControlRoomProps, "initial"> & {
  state: AuctionState | null;
  connection: Connection;
  clock: Clock;
  send: SendAction;
};

/** The same screen without the live connection, so that it can be tested. */
export function ControlRoomView(props: ControlRoomViewProps) {
  const { auction, players, state, connection, clock, send } = props;
  const actions = useAdminActions(send, state?.auction.version);
  if (!state) return <NotStarted auction={auction} actions={actions} />;

  const { lot, teams } = state;
  const teamName = (id: string) => teams.find((team) => team.id === id)?.name ?? "";
  const highest = lot?.bids[0];
  const ended = state.auction.status === "ended";

  return (
    <div
      className={`mx-auto flex max-w-480 flex-col gap-4 p-4 md:gap-6 md:p-6 ${ended ? "" : "max-md:pb-56"}`}
    >
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className="min-w-0 max-md:w-full md:flex-1">
          <RoomHeader state={state} connection={connection} />
        </div>
        {!ended && <Lifecycle state={state} actions={actions} />}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6 xl:grid-cols-3">
        {/* One centre column on a wide screen; separate parts on smaller ones. */}
        <div className="contents xl:order-2 xl:flex xl:flex-col xl:gap-6">
          <div
            className={`flex flex-col gap-4 md:order-2 md:gap-6 ${ended ? "md:col-span-2" : ""}`}
          >
            <Card className="flex flex-col gap-4">
              {lot ? (
                <>
                  <BidDisplay
                    bid={
                      highest && {
                        amount: highest.amount,
                        team: teamName(highest.team_id),
                      }
                    }
                  />
                  <Timer state={state} lot={lot} clock={clock} />
                  <CloseBidding
                    state={state}
                    lot={lot}
                    clock={clock}
                    actions={actions}
                  />
                </>
              ) : (
                <BetweenPlayers state={state} />
              )}
            </Card>
            {!ended && (
              <ActionBar
                state={state}
                clock={clock}
                actions={actions}
                teamName={teamName}
              />
            )}
          </div>
          {lot && (
            <>
              <div className="md:order-1 xl:order-3">
                <PlayerCard player={lot.player} compact />
              </div>
              <Card title="Bid history" className="max-md:order-1 md:order-5">
                <BidHistory bids={lot.bids} teamName={teamName} />
              </Card>
            </>
          )}
        </div>

        {!ended && (
          <div className="contents xl:order-1 xl:flex xl:flex-col xl:gap-6">
            <Card title="Players" className="md:order-3">
              <PlayerPicker state={state} players={players} actions={actions} />
            </Card>
            <Card title="Increment" className="max-md:order-1 md:order-6">
              <IncrementForm
                key={state.auction.increment}
                current={state.auction.increment}
                actions={actions}
              />
            </Card>
          </div>
        )}
        <Card title="Teams" className="md:order-4 xl:order-3">
          <ul className="grid gap-3">
            {teams.map((team) => (
              <li key={team.id}>
                <TeamRow
                  team={team}
                  maxSquad={state.auction.max_squad}
                  leading={team.id === highest?.team_id}
                />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

type NotStartedProps = {
  auction: ControlRoomProps["auction"];
  actions: AdminActions;
};

function NotStarted({ auction, actions }: NotStartedProps) {
  const { run, waiting, refusal } = actions;

  return (
    <div className="mx-auto flex max-w-240 flex-col gap-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="type-h2 min-w-0 wrap-anywhere">{auction.name}</h1>
        <StatusPill status="draft" />
      </header>
      <Card title="Ready to start?">
        <p>
          Managers and spectators can open the auction after you start it. The
          settings and the number of teams cannot change after that.
        </p>
        <Button
          variant="primary"
          size="large"
          className="mt-4"
          pending={waiting?.type === "start_auction"}
          onClick={() => run({ type: "start_auction" })}
        >
          Start auction
        </Button>
        <RefusalMessage refusal={refusal} />
        {refusal?.problems && (
          <Link
            href={`/admin/auctions/${auction.id}/setup`}
            className="inline-flex min-h-11 items-center text-violet underline"
          >
            Go to Setup
          </Link>
        )}
      </Card>
    </div>
  );
}

function Lifecycle({ state, actions }: { state: AuctionState; actions: AdminActions }) {
  const { run, waiting } = actions;
  const [ending, setEnding] = useState(false);
  const change = state.auction.status === "paused" ? "resume_auction" : "pause_auction";
  // End does not depend on the time left.
  const problem = adminProblems(state, 0).end;

  return (
    <div className="flex flex-wrap items-start gap-3">
      <Button
        pending={waiting?.type === change}
        onClick={() => run({ type: change })}
      >
        {change === "resume_auction" ? "Resume" : "Pause"}
      </Button>
      <Button
        disabledReason={problem && errorMessage(problem)}
        onClick={() => setEnding(true)}
      >
        End auction
      </Button>
      <ConfirmDialog
        open={ending}
        title="End this auction?"
        confirmLabel="End auction"
        pending={waiting?.type === "end_auction"}
        onCancel={() => setEnding(false)}
        onConfirm={async () => {
          await run({ type: "end_auction" });
          setEnding(false);
        }}
      >
        Squads and prices are kept. You cannot start this auction again or undo
        anything in it.
      </ConfirmDialog>
    </div>
  );
}
