import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { ManagerRoom } from "@/components/auction/manager-room";
import { readAuctionState, readCurrentAuctionId } from "@/lib/auction/read";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Auction | BidArena_SC" };

export default async function TeamPage() {
  const profile = await requireRole("manager");
  const supabase = await createClient();
  const auctionId = await readCurrentAuctionId(supabase);
  const state = auctionId && (await readAuctionState(supabase, auctionId));

  return (
    <>
      <AppHeader name={profile.display_name} role={profile.role} />
      <main>
        {state ? (
          <ManagerRoom initial={state} />
        ) : (
          <div className="p-4 md:p-6">
            <h1 className="type-h1">Auction</h1>
            <p>No live auction. Refresh this page when the admin has started it.</p>
          </div>
        )}
      </main>
    </>
  );
}
