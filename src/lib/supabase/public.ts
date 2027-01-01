import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Reads as a visitor, for pages that need no login. It ignores the login cookies:
 * src/proxy.ts skips these pages, so a login renewed here could not be saved and
 * the person would be logged out.
 */
export function createPublicClient() {
  const { url, publishableKey } = supabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
