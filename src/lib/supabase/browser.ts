import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** Acts as the logged-in user, or as a visitor. Returns the same client each time. */
export function createClient() {
  const { url, publishableKey } = supabaseEnv();
  return createBrowserClient<Database>(url, publishableKey, {
    // The default of 25 seconds could hide a lost connection for a whole lot.
    realtime: { heartbeatIntervalMs: 5000 },
  });
}
