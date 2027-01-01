"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { PlayerPhoto } from "@/components/auction/player-photo";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormField } from "@/components/ui/form-field";
import { errorMessage } from "@/lib/auction/error-messages";
import {
  bucket,
  photoProblem,
  photoTypes,
  preparePhoto,
} from "@/lib/players/photo";
import { createClient } from "@/lib/supabase/browser";
import { playerDetails } from "@/lib/players/details";
import { FormResult } from "../../settings-form";
import { BulkAdd } from "./bulk-add";
import { removePlayer, savePlayer, type PlayerErrors } from "./player-actions";

export type Player = {
  id: string;
  name: string;
  department: string;
  photo_path: string | null;
  base_price: number;
  position: string | null;
  player_type: string | null;
};

type PlayersProps = {
  auctionId: string;
  players: Player[];
  lowestBasePrice: number;
};

export function Players({ auctionId, players, lowestBasePrice }: PlayersProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-control border border-border-control bg-surface-raised p-3">
        Get each player&apos;s permission first. Anyone with the link can see
        their name, department, photo, position and type.
      </p>
      <BulkAdd {...{ auctionId, players, lowestBasePrice }} />
      {players.length === 0 ? (
        <p>No players yet.</p>
      ) : (
        <>
          <p className="type-label text-text-muted">
            {players.length === 1 ? "1 player" : `${players.length} players`}
          </p>
          <ul className="flex flex-col gap-3">
            {players.map((player) => (
              <li key={player.id}>
                <PlayerRow auctionId={auctionId} player={player} />
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="border-t border-border pt-4">
        <PlayerForm auctionId={auctionId} basePrice={lowestBasePrice} />
      </div>
    </div>
  );
}

function PlayerRow({ auctionId, player }: { auctionId: string; player: Player }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [removing, startRemoving] = useTransition();

  function remove() {
    startRemoving(async () => {
      const result = await removePlayer(auctionId, player.id).catch(() => ({
        error: errorMessage(undefined),
      }));
      setError(result.error);
      setAsking(false);
    });
  }

  return (
    <div className="rounded-control border border-border p-3">
      <div className="flex items-center gap-4">
        <PlayerPhoto
          name={player.name}
          path={player.photo_path}
          className="w-16"
        />
        <div className="min-w-0 flex-1">
          <p className="wrap-anywhere">{player.name}</p>
          <p className="type-label wrap-anywhere text-text-muted">
            {[player.department, ...playerDetails(player)].join(" · ")}
          </p>
          <p className="text-gold">{player.base_price.toLocaleString("en")} pts</p>
        </div>
      </div>
      <details className="mt-1">
        <summary className="flex min-h-11 cursor-pointer items-center text-violet underline">
          Edit<span className="sr-only"> {player.name}</span>
        </summary>
        <PlayerForm
          auctionId={auctionId}
          player={player}
          basePrice={player.base_price}
        />
        <Button className="mt-4" onClick={() => setAsking(true)}>
          Remove player<span className="sr-only"> {player.name}</span>
        </Button>
        <FormResult error={error} pending={removing} />
      </details>
      <ConfirmDialog
        open={asking}
        title={`Remove ${player.name}?`}
        confirmLabel="Remove player"
        pending={removing}
        onConfirm={remove}
        onCancel={() => setAsking(false)}
      >
        <p>Their details and photo are deleted. This cannot be undone.</p>
      </ConfirmDialog>
    </div>
  );
}

type PlayerFormProps = {
  auctionId: string;
  /** Left out when adding a new player. */
  player?: Player;
  basePrice: number;
};

type Result = { errors: PlayerErrors & { photo?: string }; saved?: boolean };

function PlayerForm({ auctionId, player, basePrice }: PlayerFormProps) {
  const [{ errors, saved }, setResult] = useState<Result>({ errors: {} });
  const [pending, startSaving] = useTransition();
  const photoInput = useRef<HTMLInputElement>(null);

  // onSubmit rather than a form action, because React empties a form after an
  // action, and the chosen photo would be lost whenever a field is refused.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    startSaving(async () => {
      const data = new FormData(form);
      const file = photoInput.current?.files?.[0];
      const result = await save(data, file, auctionId, player?.id ?? null);
      setResult(result);
      if (!result.saved) return;
      if (player) {
        // Keep the saved words, but not the choices about the photo.
        if (photoInput.current) photoInput.current.value = "";
        const removal = form.elements.namedItem("removePhoto");
        if (removal instanceof HTMLInputElement) removal.checked = false;
      } else form.reset();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          label={player ? "Name" : "New player's name"}
          name="name"
          autoComplete="off"
          defaultValue={player?.name}
          error={errors.name}
          required
        />
        <FormField
          label="Department"
          name="department"
          autoComplete="off"
          defaultValue={player?.department}
          error={errors.department}
          required
        />
        <FormField
          label="Position"
          name="position"
          autoComplete="off"
          help="Optional, for example CM or Bowler."
          defaultValue={player?.position ?? ""}
        />
        <FormField
          label="Player type"
          name="playerType"
          autoComplete="off"
          help="Optional. Your own group, for example Gold."
          defaultValue={player?.player_type ?? ""}
        />
        <FormField
          label="Base price (pts)"
          name="basePrice"
          inputMode="numeric"
          autoComplete="off"
          defaultValue={basePrice}
          error={errors.basePrice}
          required
        />
        <FormField
          label={player?.photo_path ? "New photo" : "Photo"}
          name="photo"
          type="file"
          ref={photoInput}
          accept={photoTypes.join(",")}
          help="JPEG, PNG or WebP, 2 MB at most."
          error={errors.photo}
        />
        {player?.photo_path && (
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="removePhoto" className="size-5" />
            Remove the photo
          </label>
        )}
      </div>
      <FormResult error={errors.form} saved={saved} pending={pending} />
      <Button
        type="submit"
        pending={pending}
        pendingLabel="Saving…"
        className="self-start"
      >
        {player ? "Save player" : "Add player"}
      </Button>
    </form>
  );
}

async function save(
  form: FormData,
  file: File | undefined,
  auctionId: string,
  playerId: string | null,
): Promise<Result> {
  const text = (name: string) => String(form.get(name) ?? "");
  // Without a file, leaving photoPath out keeps the photo as it is.
  let photoPath: string | null | undefined = form.has("removePhoto")
    ? null
    : undefined;

  const photos = () => createClient().storage.from(bucket);
  if (file) {
    const problem = photoProblem(file);
    if (problem) return { errors: { photo: errorMessage(problem) } };
    const photo = await preparePhoto(file).catch(() => null);
    if (!photo) return { errors: { photo: errorMessage("PHOTO_TYPE") } };

    photoPath = `${auctionId}/${crypto.randomUUID()}.jpg`;
    const { error } = await photos().upload(photoPath, photo, {
      contentType: "image/jpeg",
      // The name is never used again, so browsers can keep the photo.
      cacheControl: "31536000",
    });
    if (error) return { errors: { photo: errorMessage("PHOTO_FAILED") } };
  }

  const errors = await savePlayer(auctionId, playerId, {
    name: text("name"),
    department: text("department"),
    basePrice: text("basePrice"),
    position: text("position"),
    playerType: text("playerType"),
    photoPath,
  }).catch((): PlayerErrors => ({ form: errorMessage(undefined) }));
  if (!errors) return { errors: {}, saved: true };

  // Do not leave a photo behind that no player uses.
  if (file && photoPath) await photos().remove([photoPath]);
  return { errors };
}
