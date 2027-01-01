import type { Tables } from "@/lib/supabase/database.types";

// What get_auction_state returns. The generated types only say "Json" for it, so
// its shape is written here, from the table types where there is one.

export type Bid = Pick<Tables<"bids">, "id" | "team_id" | "amount" | "created_at">;

/** A bid on a player whose bidding is over. */
export type EarlierBid = Bid & { player: string };

export type Lot = Pick<Tables<"lots">, "id" | "ends_at" | "remaining_ms"> & {
  next_bid: number;
  player: Pick<
    Tables<"players">,
    | "id"
    | "name"
    | "department"
    | "photo_path"
    | "base_price"
    | "position"
    | "player_type"
  >;
  /** Newest first. The first one is the highest. */
  bids: Bid[];
};

export type TeamState = Pick<Tables<"teams">, "id" | "name"> & {
  players_owned: number;
  budget_left: number;
  max_bid: number;
  squad: { id: string; name: string; price: number }[];
};

export type AuctionState = {
  server_now: string;
  auction: Tables<"auctions">;
  /** The player on offer, or waiting for a decision. */
  lot: Lot | null;
  teams: TeamState[];
  /** The logged-in manager's team. Null for everyone else. */
  my_team: { id: string; earlier_bids: EarlierBid[] } | null;
  /** What Undo would reverse. */
  last_action: {
    id: number;
    type: Tables<"actions">["type"];
    player: string;
    team: string | null;
    amount: number | null;
  } | null;
};

/** Milliseconds left to bid. 0 means the lot waits for the admin's decision. */
export function timeLeft(lot: Pick<Lot, "ends_at" | "remaining_ms">, now: number) {
  if (lot.remaining_ms !== null) return lot.remaining_ms;
  return lot.ends_at ? Math.max(0, Date.parse(lot.ends_at) - now) : 0;
}
