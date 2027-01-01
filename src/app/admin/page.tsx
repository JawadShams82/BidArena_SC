import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { requireRole } from "@/lib/auth/profile";

export const metadata: Metadata = { title: "Auctions | BidArena_SC" };

export default async function AdminPage() {
  const profile = await requireRole("admin");

  return (
    <>
      <AppHeader name={profile.display_name} role={profile.role} />
      <main className="p-4 md:p-6">
        <h1 className="type-h1">Auctions</h1>
        <p>Auction setup is not ready yet.</p>
      </main>
    </>
  );
}
