import type { Tables } from "@/lib/supabase/database.types";

/** Position and player type (R29), without the ones that were left empty. */
export function playerDetails(
  player: Pick<Tables<"players">, "position" | "player_type">,
) {
  return [player.position, player.player_type].filter((detail) => detail !== null);
}
