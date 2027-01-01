import { redirect } from "next/navigation";
import { cache } from "react";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type Role = Enums<"user_role">;

export const homeFor: Record<Role, "/admin" | "/team"> = {
  admin: "/admin",
  manager: "/team",
};

/** The logged-in user's name and role, or null. The role comes from the database. */
export const getProfile = cache(async () => {
  const supabase = await createClient();
  const { data: login } = await supabase.auth.getClaims();
  if (!login) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, role")
    .eq("id", login.claims.sub)
    .maybeSingle();
  if (error) throw new Error(`Could not read the profile: ${error.message}`);
  return data;
});

/**
 * Call this first in every admin and manager page and action. A layout is not
 * enough, because Next.js does not run it again on every visit.
 */
export async function requireRole(role: Role) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== role) redirect(homeFor[profile.role]);
  return profile;
}
