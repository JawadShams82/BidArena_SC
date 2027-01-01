import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LiveRoom } from "@/components/auction/live-room";
import { readAuctionState } from "@/lib/auction/read";
import { createPublicClient } from "@/lib/supabase/public";

export const metadata: Metadata = { title: "Live auction | BidArena_SC" };

export default async function LivePage(props: PageProps<"/live/[auctionId]">) {
  await connection(); // Never a saved copy: the auction changes all the time.
  const { auctionId } = await props.params;
  const state = await readAuctionState(createPublicClient(), auctionId);
  if (!state) notFound();

  return (
    <main>
      <LiveRoom initial={state} />
    </main>
  );
}
