"use server";

import { revalidatePath } from "next/cache";
import { databaseErrorMessage, errorMessage } from "@/lib/auction/error-messages";
import { parsePositive } from "@/lib/auction/settings";
import { requireRole } from "@/lib/auth/profile";
import { bucket, isPhotoPath } from "@/lib/players/photo";
import { readPastedPlayers } from "@/lib/players/paste";
import { createClient } from "@/lib/supabase/server";

export type PlayerInput = {
  name: string;
  department: string;
  basePrice: string;
  /** Both can be left empty (R29). */
  position: string;
  playerType: string;
  /** A new photo, null to remove the photo, or left out to keep it. */
  photoPath?: string | null;
};

export type PlayerErrors = {
  name?: string;
  department?: string;
  basePrice?: string;
  form?: string;
};

const setupPath = (auctionId: string) => `/admin/auctions/${auctionId}/setup`;

export async function savePlayer(
  auctionId: string,
  playerId: string | null,
  input: PlayerInput,
): Promise<PlayerErrors | null> {
  await requireRole("admin");
  const name = input.name.trim();
  const department = input.department.trim();
  const price = parsePositive(input.basePrice);
  const { photoPath } = input;

  const errors: PlayerErrors = {};
  if (!name) errors.name = "Enter the player's name.";
  if (!department) errors.department = "Enter the department.";
  if (price.error) errors.basePrice = price.error;
  if (photoPath && !isPhotoPath(photoPath, auctionId))
    errors.form = errorMessage("PHOTO_FAILED");
  if (Object.keys(errors).length > 0) return errors;

  const supabase = await createClient();
  const values = {
    name,
    department,
    base_price: price.value,
    position: input.position.trim() || null,
    player_type: input.playerType.trim() || null,
    ...(photoPath !== undefined && { photo_path: photoPath }),
  };

  if (!playerId) {
    const { error } = await supabase
      .from("players")
      .insert({ ...values, auction_id: auctionId });
    if (error) return refusal(error);
  } else {
    const { data: before, error: readError } = await supabase
      .from("players")
      .select("photo_path")
      .eq("id", playerId)
      .maybeSingle();
    if (readError) return refusal(readError);

    const { data, error } = await supabase
      .from("players")
      .update(values)
      .eq("id", playerId)
      .select("id");
    if (error) return refusal(error);
    if (data.length === 0) return { form: errorMessage("NOT_FOUND") };

    if (photoPath !== undefined && before?.photo_path)
      await supabase.storage.from(bucket).remove([before.photo_path]);
  }

  revalidatePath(setupPath(auctionId));
  return null;
}

/**
 * Adds every player in text copied from a spreadsheet, or none of them. The text
 * is read again here, against the players who are in the auction now.
 */
export async function addPlayers(
  auctionId: string,
  text: string,
): Promise<{ error?: string; added?: number }> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data: auction, error: readError } = await supabase
    .from("auctions")
    .select("min_base_price, players (name, department)")
    .eq("id", auctionId)
    .maybeSingle();
  if (readError) return { error: databaseErrorMessage(readError) };
  if (!auction) return { error: errorMessage("NOT_FOUND") };

  const rows = readPastedPlayers(text, auction.min_base_price, auction.players);
  const wrong = rows.find((row) => row.problem);
  if (wrong) return { error: `Row ${wrong.line}: ${wrong.problem}` };
  if (rows.length === 0) return { error: "Paste at least one player." };

  // One statement, so the database keeps all of them or none.
  const { error } = await supabase.from("players").insert(
    rows.map((row) => ({
      auction_id: auctionId,
      name: row.name,
      department: row.department,
      base_price: row.basePrice,
      position: row.position || null,
      player_type: row.playerType || null,
    })),
  );
  if (error) return { error: databaseErrorMessage(error) };

  revalidatePath(setupPath(auctionId));
  return { added: rows.length };
}

export async function removePlayer(
  auctionId: string,
  playerId: string,
): Promise<{ error?: string }> {
  await requireRole("admin");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .delete()
    .eq("id", playerId)
    .select("photo_path");
  if (error) return { error: databaseErrorMessage(error) };

  const photos = data.flatMap((player) => player.photo_path ?? []);
  if (photos.length > 0) await supabase.storage.from(bucket).remove(photos);

  revalidatePath(setupPath(auctionId));
  return {};
}

function refusal(error: { code: string; message: string }): PlayerErrors {
  const text = databaseErrorMessage(error);
  // While saving, both of these are about the price.
  return ["BASE_PRICE_TOO_LOW", "PLAYER_ALREADY_OFFERED"].includes(error.message)
    ? { basePrice: text }
    : { form: text };
}
