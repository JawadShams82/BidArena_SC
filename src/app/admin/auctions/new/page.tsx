import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/profile";
import { createAuction } from "../actions";
import { SettingsForm } from "../settings-form";

export const metadata: Metadata = { title: "New auction | BidArena_SC" };

const empty = {
  name: "",
  sport: "",
  budget: "",
  min_squad: "",
  max_squad: "",
  min_base_price: "",
  increment: "",
  levels: [],
};

export default async function NewAuctionPage() {
  const profile = await requireRole("admin");

  return (
    <>
      <AppHeader name={profile.display_name} role={profile.role} />
      <main className="mx-auto flex max-w-240 flex-col gap-6 p-4 md:p-6">
        <h1 className="type-h1">New auction</h1>
        <Card title="Settings">
          <SettingsForm
            action={createAuction}
            initial={empty}
            submitLabel="Create auction"
            main
          />
        </Card>
      </main>
    </>
  );
}
