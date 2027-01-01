import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { adminProblems } from "@/lib/auction/admin-actions";
import { errorMessage } from "@/lib/auction/error-messages";
import { points } from "@/lib/auction/format";
import type { AuctionState } from "@/lib/auction/state";
import type { AdminActions } from "@/lib/auction/use-admin-actions";
import { playerDetails } from "@/lib/players/details";
import type { Tables } from "@/lib/supabase/database.types";

export type PickerPlayer = Pick<
  Tables<"players">,
  "id" | "name" | "department" | "base_price" | "position" | "player_type"
>;

type PlayerPickerProps = {
  state: AuctionState;
  /** In the order to show them. */
  players: PickerPlayer[];
  actions: AdminActions;
};

/** Chooses who is offered next (R11). Sold players come last, without a button. */
export function PlayerPicker({ state, players, actions }: PlayerPickerProps) {
  const [search, setSearch] = useState("");
  const reasonId = useId();
  const { run, waiting } = actions;
  const problem = adminProblems(state, 0).offer;

  const buyer = new Map(
    state.teams.flatMap((team) =>
      team.squad.map((player) => [player.id, team.name] as const),
    ),
  );
  const wanted = search.trim().toLowerCase();
  const found = players
    .filter((player) =>
      [player.name, ...playerDetails(player)].some((text) =>
        text.toLowerCase().includes(wanted),
      ),
    )
    .sort((a, b) => Number(buyer.has(a.id)) - Number(buyer.has(b.id)));

  return (
    <div className="flex flex-col gap-3">
      <FormField
        label="Search by name, position or type"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {problem && (
        <p id={reasonId} className="type-label text-text-muted">
          {errorMessage(problem)}
        </p>
      )}
      {found.length === 0 && <p>No player matches this.</p>}
      <ul className="flex max-h-120 flex-col gap-2 overflow-y-auto">
        {found.map((player) => (
          <li
            key={player.id}
            className="flex items-center justify-between gap-3 rounded-control border border-border px-3 py-2"
          >
            <div className="min-w-0">
              <p className="wrap-anywhere">{player.name}</p>
              <p className="type-label text-text-muted wrap-anywhere">
                {[player.department, ...playerDetails(player)].join(" · ")}
              </p>
              <p className="type-label text-gold">{points(player.base_price)}</p>
            </div>
            {buyer.has(player.id) ? (
              <p className="type-label max-w-1/2 text-right text-green wrap-anywhere">
                Sold to {buyer.get(player.id)}
              </p>
            ) : player.id === state.lot?.player.id ? (
              <p className="type-label">On offer</p>
            ) : (
              <Button
                disabledReason={problem && errorMessage(problem)}
                reasonShownIn={reasonId}
                pending={
                  waiting?.type === "open_lot" && waiting.playerId === player.id
                }
                onClick={() => run({ type: "open_lot", playerId: player.id })}
              >
                Offer<span className="sr-only"> {player.name}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
