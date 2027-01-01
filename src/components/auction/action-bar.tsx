import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { adminProblems, type Refusal } from "@/lib/auction/admin-actions";
import type { Clock } from "@/lib/auction/clock";
import { errorMessage } from "@/lib/auction/error-messages";
import { describeAction, points } from "@/lib/auction/format";
import { timeLeft, type AuctionState, type Lot } from "@/lib/auction/state";
import type { AdminActions } from "@/lib/auction/use-admin-actions";
import { useServerTime } from "@/lib/auction/use-auction-state";

type ActionBarProps = {
  state: AuctionState;
  clock: Clock;
  actions: AdminActions;
  teamName: (id: string) => string;
};

/** Undo, Unsold and Sold. Always in reach: it stays at the bottom of the window. */
export function ActionBar({ state, clock, actions, teamName }: ActionBarProps) {
  const { run, waiting, refusal } = actions;
  const [confirming, setConfirming] = useState(false);
  const reasonId = useId();
  const now = useServerTime(clock, state);
  const { lot, last_action } = state;
  const problems = adminProblems(state, lot ? timeLeft(lot, now) : 0);
  const reason = (problem?: string) => problem && errorMessage(problem);
  const highest = lot?.bids[0];

  async function unsold() {
    if (lot) await run({ type: "mark_unsold", lotId: lot.id });
    setConfirming(false);
  }

  return (
    <div
      role="group"
      aria-label="Actions"
      data-bottom-bar
      className="flex flex-col gap-2 border-border bg-surface max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:px-4 max-md:py-2 md:sticky md:bottom-4 md:rounded-card md:border md:p-4"
    >
      <RefusalMessage refusal={refusal} />
      <Button
        disabledReason={reason(problems.undo)}
        pending={waiting?.type === "undo_last_action"}
        onClick={() =>
          last_action && run({ type: "undo_last_action", actionId: last_action.id })
        }
      >
        {last_action ? `Undo: ${describeAction(last_action)}` : "Undo"}
      </Button>
      <div className="grid grid-cols-2 gap-3">
        <Button
          size="large"
          disabledReason={reason(problems.unsold)}
          reasonShownIn={reasonId}
          pending={waiting?.type === "mark_unsold"}
          onClick={() => (highest ? setConfirming(true) : unsold())}
        >
          Unsold
        </Button>
        <Button
          variant="primary"
          size="large"
          disabledReason={reason(problems.sold)}
          reasonShownIn={reasonId}
          pending={waiting?.type === "mark_sold"}
          onClick={() => lot && run({ type: "mark_sold", lotId: lot.id })}
        >
          Sold
        </Button>
      </div>
      {/* One reason for both. Only Sold can have a reason of its own. */}
      <p id={reasonId} className="type-label text-text-muted empty:hidden">
        {reason(problems.sold)}
      </p>

      <ConfirmDialog
        open={confirming}
        title={`Mark ${lot?.player.name} unsold?`}
        confirmLabel="Mark unsold"
        pending={waiting?.type === "mark_unsold"}
        onCancel={() => setConfirming(false)}
        onConfirm={unsold}
      >
        {highest &&
          `${teamName(highest.team_id)} bid ${points(highest.amount)}. They will not get this player.`}
      </ConfirmDialog>
    </div>
  );
}

type CloseBiddingProps = Omit<ActionBarProps, "teamName"> & { lot: Lot };

/** Kept apart from Sold and Unsold, so that it is not pressed by mistake. */
export function CloseBidding({ state, lot, clock, actions }: CloseBiddingProps) {
  const left = timeLeft(lot, useServerTime(clock, state));
  const problem = adminProblems(state, left).close;

  return (
    <Button
      className="self-start"
      disabledReason={problem && errorMessage(problem)}
      pending={actions.waiting?.type === "close_bidding"}
      onClick={() => actions.run({ type: "close_bidding", lotId: lot.id })}
    >
      Close bidding
    </Button>
  );
}

/** Why the last action was refused. Read out when it appears. */
export function RefusalMessage({ refusal }: { refusal?: Refusal }) {
  return (
    <div role="alert" className="text-danger empty:sr-only">
      {refusal && <p>{refusal.message}</p>}
      {refusal?.problems && (
        <ul className="list-disc pl-6">
          {refusal.problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
