import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRoom } from "@/components/auction/live-room";
import type { AuctionState } from "@/lib/auction/state";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Live auction | BidArena_SC" };

export default async function LivePage(props: PageProps<"/live/[auctionId]">) {
  await connection(); // Never a saved copy: the auction changes all the time.
  const { auctionId } = await props.params;
  const { data, error } = await createPublicClient().rpc("get_auction_state", {
    auction_id: auctionId,
  });
  // 22P02: the address does not hold a real id.
  if (error && error.code !== "22P02")
    throw new Error(`Could not read the auction: ${error.message}`);
  const state = data as AuctionState | null;
  if (!state) notFound();

  return (
    <main>
      <LiveRoom initial={state} />
    </main>
  );
}
