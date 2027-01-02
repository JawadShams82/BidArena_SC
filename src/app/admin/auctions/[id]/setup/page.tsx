import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { StatusPill } from "@/components/ui/status-pill";
import { sportLabel } from "@/lib/auction/settings";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";
import { renameAuction, updateSettings } from "../../actions";
import { SettingsForm } from "../../settings-form";
import { Managers } from "./managers";
import { Players } from "./players";
import { Teams } from "./teams";

export const metadata: Metadata = { title: "Setup | BidArena_SC" };

export default async function SetupPage(props: PageProps<"/admin/auctions/[id]/setup">) {
  const profile = await requireRole("admin");
  const { id } = await props.params;
  const supabase = await createClient();
  const { data: auction, error } = await supabase
    .from("auctions")
    .select(
      "*, teams (id, name, manager_id), players (id, name, department, photo_path, base_price, position, player_type)",
    )
    .eq("id", id)
    .order("name", { referencedTable: "teams" })
    .order("name", { referencedTable: "players" })
    .maybeSingle();
  // 22P02: the address does not hold a real id.
  if (error && error.code !== "22P02")
    throw new Error(`Could not read the auction: ${error.message}`);
  if (!auction) notFound();

  const { data: managers, error: managersError } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("role", "manager")
    .order("display_name");
  if (managersError)
    throw new Error(`Could not read the managers: ${managersError.message}`);

  const started = auction.status !== "draft";

  return (
    <>
      <AppHeader
        name={profile.display_name}
        role={profile.role}
        auction={{ id: auction.id, page: "setup" }}
      />
      <main className="mx-auto flex max-w-240 flex-col gap-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="type-h1 min-w-0 wrap-anywhere">{auction.name}</h1>
          <StatusPill status={auction.status} />
        </div>
        <Card title="Settings">
          <SettingsForm
            action={(started ? renameAuction : updateSettings).bind(
              null,
              auction.id,
            )}
            initial={{
              name: auction.name,
              sport: auction.sport,
              budget: String(auction.budget),
              min_squad: String(auction.min_squad),
              max_squad: String(auction.max_squad),
              min_base_price: String(auction.min_base_price),
              increment: String(auction.increment),
              levels: auction.higher_from.map((from, index) => ({
                from: String(from),
                increment: String(auction.higher_increments[index]),
              })),
            }}
            submitLabel={started ? "Save name" : "Save settings"}
            started={started}
          />
        </Card>
        <Card title="Teams">
          <Teams
            auctionId={auction.id}
            teams={auction.teams}
            managers={managers}
            started={started}
          />
        </Card>
        <Card title="Managers">
          <Managers managers={managers} />
        </Card>
        <Card title={`${sportLabel[auction.sport]} players`}>
          <Players
            auctionId={auction.id}
            players={auction.players}
            lowestBasePrice={auction.min_base_price}
          />
        </Card>
      </main>
    </>
  );
}
