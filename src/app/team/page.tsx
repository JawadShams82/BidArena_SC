import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import { requireRole } from "@/lib/auth/profile";

export const metadata: Metadata = { title: "Auction | BidArena_SC" };

export default async function TeamPage() {
  const profile = await requireRole("manager");

  return (
    <>
      <AppHeader name={profile.display_name} role={profile.role} />
      <main className="p-4 md:p-6">
        <h1 className="type-h1">Auction</h1>
        <p>No live auction</p>
      </main>
    </>
  );
}
