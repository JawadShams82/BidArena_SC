import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ControlRoom } from "@/components/auction/control-room";
import { readAuctionState } from "@/lib/auction/read";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Control | BidArena_SC" };

export default async function ControlPage(props: PageProps<"/admin/auctions/[id]/control">) {
  const profile = await requireRole("admin");
  const { id } = await props.params;
  const supabase = await createClient();
  const { data: auction, error } = await supabase
    .from("auctions")
    .select("id, name, players (id, name, department, base_price, position, player_type)")
    .eq("id", id)
    .order("name", { referencedTable: "players" })
    .maybeSingle();
  // 22P02: the address does not hold a real id.
  if (error && error.code !== "22P02")
    throw new Error(`Could not read the auction: ${error.message}`);
  if (!auction) notFound();

  return (
    <>
      <AppHeader
        name={profile.display_name}
        role={profile.role}
        auction={{ id: auction.id, page: "control" }}
      />
      <main>
        <ControlRoom
          auction={auction}
          players={auction.players}
          initial={await readAuctionState(supabase, auction.id)}
        />
      </main>
    </>
  );
}
