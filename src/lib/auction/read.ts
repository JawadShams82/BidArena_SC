import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { AuctionState } from "./state";

type Client = SupabaseClient<Database>;

/** The auction that is live or paused. There is at most one (R21). */
export async function readCurrentAuctionId(supabase: Client) {
  const { data, error } = await supabase
    .from("auctions")
    .select("id")
    .in("status", ["live", "paused"])
    .maybeSingle();
  if (error) throw new Error(`Could not read the auctions: ${error.message}`);
  return data?.id;
}

/** What a page shows first, or null if there is no such auction to show. */
export async function readAuctionState(supabase: Client, auctionId: string) {
  const { data, error } = await supabase.rpc("get_auction_state", {
    auction_id: auctionId,
  });
  // 22P02: the address does not hold a real id.
  if (error && error.code !== "22P02")
    throw new Error(`Could not read the auction: ${error.message}`);
  return data as AuctionState | null;
}
