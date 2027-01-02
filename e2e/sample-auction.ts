import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { localSupabase } from "./local-supabase";

const { url, publishableKey, secretKey } = localSupabase();
const auth = { persistSession: false, autoRefreshToken: false };

type Answer<T> = { data: T; error: { message: string } | null };

function check<A extends Answer<unknown>>({ data, error }: A) {
  if (error) throw new Error(error.message);
  return data as NonNullable<A["data"]>;
}

/**
 * Prepares a draft auction with two teams, in the local database only. All names
 * are invented, and every run makes its own accounts and password.
 */
export async function createSampleAuction() {
  const server = createClient<Database>(url, secretKey, { auth });
  const password = randomUUID();

  async function account(display_name: string, role: "admin" | "manager") {
    const email = `${role}-${randomUUID()}@example.test`;
    const { user } = check(
      await server.auth.admin.createUser({ email, password, email_confirm: true }),
    );
    if (!user) throw new Error("No account was created");
    check(await server.from("profiles").insert({ id: user.id, display_name, role }));
    return { id: user.id, email, password };
  }
  const admin = await account("Test Admin", "admin");
  const managerA = await account("Manager A", "manager");
  const managerB = await account("Manager B", "manager");

  // From here on as the admin, under the same access rules as the app.
  const supabase = createClient<Database>(url, publishableKey, { auth });
  check(await supabase.auth.signInWithPassword(admin));
  const active = check(
    await supabase.from("auctions").select("name").in("status", ["live", "paused"]),
  );
  if (active.length > 0)
    throw new Error(
      `"${active[0].name}" is still running in the local database. End it, or run: npx supabase db reset`,
    );

  const auction = check(
    await supabase
      .from("auctions")
      .insert({
        name: "Browser Test Auction",
        sport: "football",
        budget: 10000,
        min_squad: 1,
        max_squad: 2,
        min_base_price: 500,
        increment: 100,
        higher_from: [600],
        higher_increments: [150],
      })
      .select("id")
      .single(),
  );
  const auction_id = auction.id;
  check(
    await supabase.from("teams").insert([
      { auction_id, name: "Team A", manager_id: managerA.id },
      { auction_id, name: "Team B", manager_id: managerB.id },
    ]),
  );
  check(
    await supabase.from("players").insert([
      { auction_id, name: "Sample Striker", department: "Physics", base_price: 500, position: "ST", player_type: "Gold" },
      { auction_id, name: "Abdullah Mohammad Rahman Khan", department: "Law", base_price: 500, position: null, player_type: null },
    ]),
  );
  return { auctionId: auction_id, admin, managerA, managerB };
}
