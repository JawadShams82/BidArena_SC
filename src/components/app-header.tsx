import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logOut } from "@/lib/auth/actions";
import { homeFor, type Role } from "@/lib/auth/profile";

const homeLabel: Record<Role, string> = { admin: "Auctions", manager: "Auction" };

type AppHeaderProps = {
  name: string;
  role: Role;
  /** Set on the setup page of an auction, to show it in the menu. */
  setupAuctionId?: string;
};

/** The menu for logged-in people. Spectators see no menu (DESIGN.md section 7). */
export function AppHeader({ name, role, setupAuctionId }: AppHeaderProps) {
  const link = "inline-flex min-h-11 items-center text-violet underline";

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border bg-surface px-4 py-2 md:px-6">
      <nav aria-label="Main" className="flex gap-6">
        <Link href={homeFor[role]} className={link}>
          {homeLabel[role]}
        </Link>
        {setupAuctionId && (
          <Link
            href={`/admin/auctions/${setupAuctionId}/setup`}
            aria-current="page"
            className={link}
          >
            Setup
          </Link>
        )}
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
