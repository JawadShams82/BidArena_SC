import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Uses the secret key, which skips every access rule. Only the routes in
 * src/app/api/admin may use it, after refuseUnlessAdmin().
 */
export function createAdminClient() {
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey)
    throw new Error("SUPABASE_SECRET_KEY is missing. See .env.example.");

  return createClient<Database>(supabaseEnv().url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
