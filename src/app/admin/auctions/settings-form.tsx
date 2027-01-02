"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField, SelectField } from "@/components/ui/form-field";
import {
  sportLabel,
  sports,
  type SettingsField,
  type SettingsInput,
} from "@/lib/auction/settings";
import type { SettingsState } from "./actions";
import { IncrementLevels } from "./increment-levels";

type SettingsFormProps = {
  action: (state: SettingsState, form: FormData) => Promise<SettingsState>;
  initial: SettingsInput;
  submitLabel: string;
  /** The main button on the page gets the gradient. */
  main?: boolean;
  /** After Start only the name can change (ARCHITECTURE.md section 7). */
  started?: boolean;
};

export function SettingsForm({
  action,
  initial,
  submitLabel,
  main = false,
  started = false,
}: SettingsFormProps) {
  const [state, submit, pending] = useActionState(action, { input: initial });
  const { input, errors = {} } = state;
  const field = (name: SettingsField) => ({
    name,
    defaultValue: input[name],
    error: errors[name],
    required: true,
    disabledReason:
      started && name !== "name"
        ? "Locked after the auction starts."
        : undefined,
  });

  return (
    // noValidate: our own messages are clearer and appear beside every field at once.
    <form action={submit} noValidate className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <FormField label="Auction name" autoComplete="off" {...field("name")} />
        {/* The key makes the list show the kept choice after a refused save. */}
        <SelectField key={input.sport} label="Sport" {...field("sport")}>
          <option value="">Choose…</option>
          {sports.map((sport) => (
            <option key={sport} value={sport}>
              {sportLabel[sport]}
            </option>
          ))}
        </SelectField>
        <FormField
          label="Budget for each team (pts)"
          help="Every team starts with the same budget."
          inputMode="numeric"
          {...field("budget")}
        />
        <FormField
          label="Lowest base price (pts)"
          help="No player can start below this."
          inputMode="numeric"
          {...field("min_base_price")}
        />
        <FormField
          label="Minimum squad"
          help="Teams always keep enough points to reach this."
          inputMode="numeric"
          {...field("min_squad")}
        />
        <FormField
          label="Maximum squad"
          help="A team with this many players cannot bid."
          inputMode="numeric"
          {...field("max_squad")}
        />
        <FormField
          label="Increment (pts)"
          help="How much each new bid adds, until a higher level below."
          inputMode="numeric"
          {...field("increment")}
        />
      </div>
      <IncrementLevels sent={input.levels} errors={errors.levels} started={started} />
      <FormResult error={state.error} saved={state.saved} pending={pending} />
      <Button
        type="submit"
        variant={main ? "primary" : "secondary"}
        pending={pending}
        pendingLabel="Saving…"
        className="self-start"
      >
        {submitLabel}
      </Button>
    </form>
  );
}

export function FormResult({
  error,
  saved,
  pending,
}: {
  error?: string;
  saved?: boolean;
  pending: boolean;
}) {
  return (
    <>
      {error && !pending && (
        <p role="alert" className="type-label text-danger">
          Error: {error}
        </p>
      )}
      {/* Always present, so screen readers notice when the text appears. */}
      <p role="status" className="type-label text-green empty:sr-only">
        {saved && !pending ? "Saved" : ""}
      </p>
    </>
  );
}
