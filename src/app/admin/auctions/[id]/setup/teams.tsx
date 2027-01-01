"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { addTeam, removeTeam, renameTeam } from "../../actions";
import { FormResult } from "../../settings-form";

type Team = { id: string; name: string };

type TeamsProps = { auctionId: string; teams: Team[]; started: boolean };

export function Teams({ auctionId, teams, started }: TeamsProps) {
  return (
    <div className="flex flex-col gap-4">
      {started ? (
        <p className="type-label text-text-muted">
          Teams can be added or removed only before the auction starts.
        </p>
      ) : (
        teams.length < 2 && (
          <p className="type-label text-text-muted">
            An auction needs at least two teams.
          </p>
        )
      )}
      {teams.length === 0 ? (
        <p>No teams yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {teams.map((team) => (
            <li key={team.id}>
              <TeamRow auctionId={auctionId} team={team} started={started} />
            </li>
          ))}
        </ul>
      )}
      {!started && <AddTeam auctionId={auctionId} />}
    </div>
  );
}

function TeamRow({
  auctionId,
  team,
  started,
}: {
  auctionId: string;
  team: Team;
  started: boolean;
}) {
  const [rename, submitName, renaming] = useActionState(
    renameTeam.bind(null, auctionId, team.id),
    { name: team.name },
  );
  const [removal, submitRemoval, removing] = useActionState(
    removeTeam.bind(null, auctionId, team.id),
    {},
  );

  return (
    <div className="flex flex-col gap-2 rounded-control border border-border p-3">
      <form
        action={submitName}
        noValidate
        className="flex flex-wrap items-end gap-3"
      >
        <FormField
          label="Team name"
          name="name"
          autoComplete="off"
          defaultValue={rename.name}
          required
          className="min-w-50 flex-1"
        />
        <Button
          type="submit"
          pending={renaming}
          pendingLabel="Saving…"
          aria-label={renaming ? undefined : `Rename ${team.name}`}
        >
          Rename
        </Button>
        {!started && (
          <Button
            type="submit"
            formAction={submitRemoval}
            pending={removing}
            pendingLabel="Removing…"
            aria-label={removing ? undefined : `Remove ${team.name}`}
          >
            Remove
          </Button>
        )}
      </form>
      <FormResult
        error={rename.error ?? removal.error}
        saved={rename.saved}
        pending={renaming || removing}
      />
    </div>
  );
}

function AddTeam({ auctionId }: { auctionId: string }) {
  const [state, submit, pending] = useActionState(
    addTeam.bind(null, auctionId),
    { name: "" },
  );

  return (
    <form
      action={submit}
      noValidate
      className="flex flex-col gap-2 border-t border-border pt-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <FormField
          label="New team name"
          name="name"
          autoComplete="off"
          defaultValue={state.name}
          required
          className="min-w-50 flex-1"
        />
        <Button type="submit" pending={pending} pendingLabel="Adding…">
          Add team
        </Button>
      </div>
      <FormResult error={state.error} saved={state.saved} pending={pending} />
    </form>
  );
}
