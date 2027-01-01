import { execSync } from "node:child_process";

/**
 * The address and keys of the local database, asked from the Supabase CLI. They
 * are never read from .env.local, which could point at a real project.
 */
export function localSupabase() {
  // Playwright's workers inherit this, so the slow question is asked only once.
  process.env.E2E_SUPABASE ??= execSync("npx supabase status -o env", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const value = (name: string) => {
    const found = process.env.E2E_SUPABASE?.match(
      new RegExp(`^${name}="?([^"\\r\\n]+)`, "m"),
    )?.[1];
    if (!found) throw new Error("Start the local database: npx supabase start");
    return found;
  };

  const url = value("API_URL");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
    throw new Error(`The browser test runs only on this computer, not on ${url}`);
  return {
    url,
    publishableKey: value("PUBLISHABLE_KEY"),
    secretKey: value("SECRET_KEY"),
  };
}
