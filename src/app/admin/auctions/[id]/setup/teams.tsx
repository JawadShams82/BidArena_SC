"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, SelectField } from "@/components/ui/form-field";
import { addTeam, removeTeam, updateTeam } from "../../actions";
import { FormResult } from "../../settings-form";
import type { Manager } from "./managers";

type Team = { id: string; name: string; manager_id: string | null };

type TeamsProps = {
  auctionId: string;
  teams: Team[];
  managers: Manager[];
  started: boolean;
};

export function Teams({ auctionId, teams, managers, started }: TeamsProps) {
  return (
    <div className="flex flex-col gap-4">
      {started ? (
        <p className="type-label text-text-muted">
          Teams can be added or removed only before the auction starts.
        </p>
      ) : (
        teams.length < 2 && (
          <p className="type-label text-text-muted">
            An auction needs at least two teams, each with a manager.
          </p>
        )
      )}
      {teams.length === 0 ? (
        <p>No teams yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {teams.map((team) => (
            <li key={team.id}>
              <TeamRow {...{ auctionId, team, managers, started }} />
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
  managers,
  started,
}: Omit<TeamsProps, "teams"> & { team: Team }) {
  const [update, submitUpdate, saving] = useActionState(
    updateTeam.bind(null, auctionId, team.id),
    { name: team.name, managerId: team.manager_id ?? "" },
  );
  const [removal, submitRemoval, removing] = useActionState(
    removeTeam.bind(null, auctionId, team.id),
    {},
  );

  return (
    <div className="flex flex-col gap-2 rounded-control border border-border p-3">
      <form
        action={submitUpdate}
        noValidate
        className="flex flex-wrap items-end gap-3"
      >
        <FormField
          label="Team name"
          name="name"
          autoComplete="off"
          defaultValue={update.name}
          required
          className="min-w-50 flex-1"
        />
        {/* The key makes the list show the kept choice after saving. */}
        <SelectField
          key={update.managerId}
          label="Manager"
          name="managerId"
          defaultValue={update.managerId}
          className="min-w-50 flex-1"
        >
          <option value="">No manager yet</option>
          {managers.map((manager) => (
            <option key={manager.id} value={manager.id}>
              {manager.display_name}
            </option>
          ))}
        </SelectField>
        <Button
          type="submit"
          pending={saving}
          pendingLabel="Saving…"
          aria-label={saving ? undefined : `Save ${team.name}`}
        >
          Save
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
        error={update.error ?? removal.error}
        saved={update.saved}
        pending={saving || removing}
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
