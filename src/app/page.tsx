import { redirect } from "next/navigation";
import { connection } from "next/server";
import { readCurrentAuctionId } from "@/lib/auction/read";
import { createPublicClient } from "@/lib/supabase/public";

/** Opens the current auction. */
export default async function HomePage() {
  await connection();
  const auctionId = await readCurrentAuctionId(createPublicClient());
  if (auctionId) redirect(`/live/${auctionId}`);

  return (
    <main className="p-4 md:p-6">
      <h1 className="type-h1">BidArena_SC</h1>
      <p>No live auction</p>
    </main>
  );
}
