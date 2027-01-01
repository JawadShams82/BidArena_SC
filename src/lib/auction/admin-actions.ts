import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { databaseErrorMessage, errorMessage } from "./error-messages";
import { points } from "./format";
import type { AuctionState } from "./state";

/** What an admin can do on the control screen, named after the function it calls. */
export type AdminAction =
  | { type: "start_auction" | "pause_auction" | "resume_auction" | "end_auction" }
  | { type: "open_lot"; playerId: string }
  | { type: "set_increment"; amount: number }
  | { type: "close_bidding" | "mark_sold" | "mark_unsold"; lotId: string }
  | { type: "undo_last_action"; actionId: number };

export type Refusal = { message: string; problems?: string[] };

const giveUpAfter = 10_000;

/** Sends an action. Returns what went wrong, in words, or undefined. */
export async function sendAdminAction(
  supabase: SupabaseClient<Database>,
  auctionId: string,
  action: AdminAction,
): Promise<Refusal | undefined> {
  const { error } = await request(supabase, auctionId, action).abortSignal(
    AbortSignal.timeout(giveUpAfter),
  );
  if (!error) return undefined;
  // Only people who are not logged in may not even ask.
  if (error.code === "42501") return { message: errorMessage("NOT_LOGGED_IN") };
  const message = databaseErrorMessage(error);
  return error.message === "SETUP_INVALID"
    ? { message, problems: setupProblems(error.details) }
    : { message };
}

function request(
  supabase: SupabaseClient<Database>,
  auction_id: string,
  action: AdminAction,
) {
  switch (action.type) {
    case "open_lot":
      return supabase.rpc("open_lot", { auction_id, player_id: action.playerId });
    case "set_increment":
      return supabase.rpc("set_increment", { auction_id, amount: action.amount });
    case "close_bidding":
    case "mark_sold":
    case "mark_unsold":
      return supabase.rpc(action.type, { lot_id: action.lotId });
    case "undo_last_action":
      return supabase.rpc("undo_last_action", {
        auction_id,
        action_id: action.actionId,
      });
    default:
      return supabase.rpc(action.type, { auction_id });
  }
}

type SetupProblem =
  | { code: "TOO_FEW_TEAMS" | "TOO_FEW_PLAYERS" | "BUDGET_TOO_LOW"; needed: number; found: number }
  | { code: "TEAMS_WITHOUT_MANAGER"; teams: string[] };

/** Puts the list that comes with SETUP_INVALID into words (R10). */
export function setupProblems(details: string) {
  return (JSON.parse(details) as SetupProblem[]).map((problem) => {
    switch (problem.code) {
      case "TOO_FEW_TEAMS":
        return `Teams: at least ${problem.needed} are needed, and you have ${problem.found}.`;
      case "TEAMS_WITHOUT_MANAGER":
        return `Teams without a manager: ${problem.teams.join(", ")}.`;
      case "TOO_FEW_PLAYERS":
        return `Players: at least ${problem.needed} are needed to fill every minimum squad, and you have ${problem.found}.`;
      case "BUDGET_TOO_LOW":
        return `Budget: each team needs at least ${points(problem.needed)} to fill a minimum squad, and has ${points(problem.found)}.`;
    }
  });
}

/**
 * Why each action is not allowed now, as an error code, or undefined if it is.
 * It only saves a useless press: the database checks every rule again.
 */
export function adminProblems({ auction, lot, last_action }: AuctionState, left: number) {
  const noLot = !lot
    ? "NO_PLAYER"
    : auction.status === "paused"
      ? "PAUSED"
      : undefined;
  const decide = noLot ?? (left > 0 ? "DECISION_NOT_READY" : undefined);

  return {
    offer: lot ? "LOT_ALREADY_OPEN" : auction.status === "paused" ? "PAUSED" : undefined,
    close: noLot ?? (left === 0 ? "BIDDING_CLOSED" : undefined),
    unsold: decide,
    sold: decide ?? (lot?.bids.length === 0 ? "NO_BIDS" : undefined),
    undo: last_action ? undefined : "NOTHING_TO_UNDO",
    end: lot ? "LOT_ALREADY_OPEN" : undefined,
  };
}
