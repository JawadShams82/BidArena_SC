import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

/** Opens the current auction. There is at most one (R21). */
export default async function HomePage() {
  await connection();
  const { data, error } = await createPublicClient()
    .from("auctions")
    .select("id")
    .in("status", ["live", "paused"])
    .maybeSingle();
  if (error) throw new Error(`Could not read the auctions: ${error.message}`);
  if (data) redirect(`/live/${data.id}`);

  return (
    <main className="p-4 md:p-6">
      <h1 className="type-h1">BidArena_SC</h1>
      <p>No live auction</p>
    </main>
  );
}
