import type { AccountErrors } from "./accounts";
import { getProfile } from "./profile";

export function refusal(status: number, errors: AccountErrors) {
  return Response.json({ errors }, { status });
}

/**
 * Call this first in every route under /api/admin, before the secret key is
 * used. Returns the refusal to send, or null for an admin.
 */
export async function refuseUnlessAdmin() {
  const profile = await getProfile();
  if (!profile) return refusal(401, { form: "NOT_LOGGED_IN" });
  if (profile.role !== "admin") return refusal(403, { form: "FORBIDDEN" });
  return null;
}
