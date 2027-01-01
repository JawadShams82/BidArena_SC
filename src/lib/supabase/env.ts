// Next.js copies these into the browser code only when written out in full.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export function supabaseEnv() {
  if (!url || !publishableKey)
    throw new Error("The Supabase settings are missing. See .env.example.");
  return { url, publishableKey };
}
