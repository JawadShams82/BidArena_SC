import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logOut } from "@/lib/auth/actions";
import { homeFor, type Role } from "@/lib/auth/profile";

const homeLabel: Record<Role, string> = { admin: "Auctions", manager: "Auction" };

/** The menu for logged-in people. Spectators see no menu (DESIGN.md section 7). */
export function AppHeader({ name, role }: { name: string; role: Role }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border bg-surface px-4 py-2 md:px-6">
      <nav aria-label="Main">
        <Link
          href={homeFor[role]}
          className="inline-flex min-h-11 items-center text-violet underline"
        >
          {homeLabel[role]}
        </Link>
      </nav>
      <div className="flex min-w-0 items-center gap-4">
        <span className="type-label min-w-0 truncate text-text-muted">
          {name}
        </span>
        <form action={logOut}>
          <Button type="submit">Log out</Button>
        </form>
      </div>
    </header>
  );
}
