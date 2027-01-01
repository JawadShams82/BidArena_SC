"use server";

import { redirect } from "next/navigation";
import { errorMessage } from "@/lib/auction/error-messages";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "./profile";

export type LoginState = { email: string; error?: string };

export async function logIn(
  _previous: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password)
    return { email, error: errorMessage("validation_failed") };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) return { email, error: errorMessage(error.code) };

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile) {
    await supabase.auth.signOut({ scope: "local" });
    return { email, error: errorMessage(profileError?.code ?? "NO_ROLE") };
  }

  redirect(homeFor[profile.role]);
}

export async function logOut() {
  const supabase = await createClient();
  // "local" leaves the person's other devices logged in.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
