"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  databaseErrorMessage,
  errorMessage,
} from "@/lib/auction/error-messages";
import {
  parseSettings,
  readInput,
  type FieldErrors,
  type SettingsInput,
} from "@/lib/auction/settings";
import { requireRole } from "@/lib/auth/profile";
import { createClient } from "@/lib/supabase/server";

export type SettingsState = {
  input: SettingsInput;
  errors?: FieldErrors;
  error?: string;
  saved?: boolean;
};

export type TeamState = { name: string; error?: string; saved?: boolean };
export type TeamRowState = TeamState & { managerId: string };

const setupPath = (auctionId: string) =>
  `/admin/auctions/${auctionId}/setup` as const;

export async function createAuction(
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  await requireRole("admin");
  const input = readInput(form);
  const parsed = parseSettings(input);
  if (parsed.errors) return { input, errors: parsed.errors };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auctions")
    .insert(parsed.settings)
    .select("id")
    .single();
  if (error) return { input, error: databaseErrorMessage(error) };

  redirect(setupPath(data.id));
}

export async function updateSettings(
  auctionId: string,
  _previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  await requireRole("admin");
  const input = readInput(form);
  const parsed = parseSettings(input);
  if (parsed.errors) return { input, errors: parsed.errors };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auctions")
    .update(parsed.settings)
    .eq("id", auctionId)
    .select("id");
  if (error) return { input, error: databaseErrorMessage(error) };
  if (data.length === 0) return { input, error: errorMessage("NOT_FOUND") };

  revalidatePath(setupPath(auctionId));
  return { input, saved: true };
}

/** For an auction that has started, when only its name can still change. */
export async function renameAuction(
  auctionId: string,
  previous: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  await requireRole("admin");
  const input = { ...previous.input, name: readInput(form).name };
  if (!input.name) return { input, errors: { name: "Enter a name." } };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("auctions")
    .update({ name: input.name })
    .eq("id", auctionId)
    .select("id");
  if (error) return { input, error: databaseErrorMessage(error) };
  if (data.length === 0) return { input, error: errorMessage("NOT_FOUND") };

  revalidatePath(setupPath(auctionId));
  return { input, saved: true };
}

export async function addTeam(
  auctionId: string,
  _previous: TeamState,
  form: FormData,
): Promise<TeamState> {
  await requireRole("admin");
  const name = String(form.get("name") ?? "").trim();
  if (!name) return { name, error: "Enter a team name." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("teams")
    .insert({ auction_id: auctionId, name });
  if (error) return { name, error: databaseErrorMessage(error) };

  revalidatePath(setupPath(auctionId));
  return { name: "", saved: true };
}

export async function updateTeam(
  auctionId: string,
  teamId: string,
  _previous: TeamRowState,
  form: FormData,
): Promise<TeamRowState> {
  await requireRole("admin");
  const name = String(form.get("name") ?? "").trim();
  const managerId = String(form.get("managerId") ?? "");
  const input = { name, managerId };
  if (!name) return { ...input, error: "Enter a team name." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teams")
    .update({ name, manager_id: managerId || null })
    .eq("id", teamId)
    .select("id");
  // 23505: the only value a team cannot share is its manager.
  if (error?.code === "23505")
    return { ...input, error: errorMessage("MANAGER_HAS_TEAM") };
  if (error) return { ...input, error: databaseErrorMessage(error) };
  if (data.length === 0) return { ...input, error: errorMessage("NOT_FOUND") };

  revalidatePath(setupPath(auctionId));
  return { ...input, saved: true };
}

export async function removeTeam(
  auctionId: string,
  teamId: string,
): Promise<{ error?: string }> {
  await requireRole("admin");
  const supabase = await createClient();
  const { error } = await supabase.from("teams").delete().eq("id", teamId);
  if (error) return { error: databaseErrorMessage(error) };

  // Already removed is fine: the list below shows the result either way.
  revalidatePath(setupPath(auctionId));
  return {};
}
