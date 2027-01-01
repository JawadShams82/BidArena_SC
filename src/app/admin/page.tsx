import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/app-header";
import { ButtonLink } from "@/components/ui/button-link";
import { StatusPill } from "@/components/ui/status-pill";
import { sportLabel } from "@/lib/auction/settings";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Auctions | BidArena_SC" };

export default async function AdminPage() {
  const profile = await requireRole("admin");
  const supabase = await createClient();
  const { data: auctions, error } = await supabase
    .from("auctions")
    .select("id, name, sport, status")
    .order("name");
  if (error) throw new Error(`Could not read the auctions: ${error.message}`);

  return (
    <>
      <AppHeader name={profile.display_name} role={profile.role} />
      <main className="mx-auto flex max-w-240 flex-col gap-6 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="type-h1">Auctions</h1>
          <ButtonLink href="/admin/auctions/new" variant="primary">
            New auction
          </ButtonLink>
        </div>
        {auctions.length === 0 ? (
          <p>No auctions yet. Create the first one.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {auctions.map((auction) => (
              <li
                key={auction.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-control border border-border bg-surface px-4 py-2"
              >
                <div className="min-w-0">
                  <Link
                    href={`/admin/auctions/${auction.id}/setup`}
                    className="inline-flex min-h-11 items-center text-violet underline wrap-anywhere"
                  >
                    {auction.name}
                  </Link>
                  <p className="type-label text-text-muted">
                    {sportLabel[auction.sport]}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <StatusPill status={auction.status} />
                  <Link
                    href={`/admin/auctions/${auction.id}/control`}
                    className="inline-flex min-h-11 items-center text-violet underline"
                  >
                    Control<span className="sr-only"> {auction.name}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
