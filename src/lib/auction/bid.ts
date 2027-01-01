import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { databaseErrorMessage, errorMessage } from "./error-messages";
import type { Connection } from "./follow-auction";
import type { AuctionState, TeamState } from "./state";

/**
 * Why this team cannot bid now, as an error code, or undefined if it can. It only
 * saves a useless press: place_bid checks every rule again, in the same order.
 */
export function bidProblem(
  state: AuctionState,
  team: TeamState,
  left: number,
  connection: Connection,
) {
  const { auction, lot } = state;
  if (connection === "reconnecting") return "DISCONNECTED";
  if (auction.status === "paused") return "PAUSED";
  if (auction.status !== "live") return "NOT_LIVE";
  if (!lot || left === 0) return "BIDDING_CLOSED";
  if (lot.bids[0]?.team_id === team.id) return "ALREADY_HIGHEST";
  if (team.players_owned >= auction.max_squad) return "SQUAD_FULL";
  if (lot.next_bid > team.max_bid) return "OVER_MAX_BID";
  return undefined;
}

const giveUpAfter = 10_000;

/** Sends a bid. Returns what went wrong, in words, or undefined. */
export async function placeBid(
  supabase: SupabaseClient<Database>,
  lotId: string,
  amount: number,
) {
  const { error } = await supabase
    .rpc("place_bid", { lot_id: lotId, amount })
    .abortSignal(AbortSignal.timeout(giveUpAfter));
  if (!error) return undefined;
  // Only people who are not logged in may not even ask.
  if (error.code === "42501") return errorMessage("NOT_LOGGED_IN");
  return databaseErrorMessage(error);
}
