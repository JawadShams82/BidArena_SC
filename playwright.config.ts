import { defineConfig } from "@playwright/test";
import { localSupabase } from "./e2e/local-supabase";

const { url, publishableKey, secretKey } = localSupabase();
// Not 3000, so that it cannot meet a running `npm run dev`.
const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  // Only one auction can be live at a time (R21).
  workers: 1,
  timeout: 90_000,
  // Shorter than the 5 seconds between polls, so that the test fails if changes
  // are no longer announced (ARCHITECTURE.md, "Live update flow").
  expect: { timeout: 4_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL,
    // The installed Chrome. GitHub's machines have it too.
    channel: "chrome",
    actionTimeout: 10_000,
  },
  webServer: {
    command: "npm run build && npm run start -- --port 3100",
    url: `${baseURL}/login`,
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SECRET_KEY: secretKey,
    },
  },
});
