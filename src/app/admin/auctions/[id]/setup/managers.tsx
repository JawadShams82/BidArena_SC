"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { errorMessage } from "@/lib/auction/error-messages";
import type { AccountErrors } from "@/lib/auth/accounts";
import { FormResult } from "../../settings-form";

export type Manager = { id: string; display_name: string };

type State = {
  displayName: string;
  email: string;
  errors: AccountErrors;
  saved?: boolean;
};

const empty: State = { displayName: "", email: "", errors: {} };
const value = (form: FormData, name: string) => String(form.get(name) ?? "");
const words = (code: string | undefined) => code && errorMessage(code);

async function send(path: string, body: object): Promise<AccountErrors | null> {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return null;
    return ((await response.json()) as { errors: AccountErrors }).errors;
  } catch {
    // No connection, or an answer that was not ours.
    return { form: "UNKNOWN" };
  }
}

export function Managers({ managers }: { managers: Manager[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="type-label text-text-muted">
        Managers can be used in every auction. Choose each team&apos;s manager
        under Teams.
      </p>
      {managers.length === 0 ? (
        <p>No managers yet.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {managers.map((manager) => (
            <li key={manager.id}>
              <ResetPassword manager={manager} />
            </li>
          ))}
        </ul>
      )}
      <AddManager />
    </div>
  );
}

function AddManager() {
  const router = useRouter();
  const [state, submit, pending] = useActionState(
    async (_previous: State, form: FormData): Promise<State> => {
      const displayName = value(form, "displayName");
      const email = value(form, "email");
      const errors = await send("/api/admin/managers", {
        displayName,
        email,
        password: value(form, "password"),
      });
      if (errors) return { displayName, email, errors };
      router.refresh();
      return { ...empty, saved: true };
    },
    empty,
  );

  return (
    <form
      action={submit}
      noValidate
      className="flex flex-col gap-4 border-t border-border pt-4"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <FormField
          label="New manager's name"
          name="displayName"
          autoComplete="off"
          defaultValue={state.displayName}
          error={words(state.errors.displayName)}
          required
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          defaultValue={state.email}
          error={words(state.errors.email)}
          required
        />
        <PasswordField
          label="Temporary password"
          error={words(state.errors.password)}
        />
      </div>
      <FormResult
        error={words(state.errors.form)}
        saved={state.saved}
        pending={pending}
      />
      <Button
        type="submit"
        pending={pending}
        pendingLabel="Creating…"
        className="self-start"
      >
        Create manager
      </Button>
    </form>
  );
}

function ResetPassword({ manager }: { manager: Manager }) {
  const [state, submit, pending] = useActionState(
    async (_previous: State, form: FormData): Promise<State> => {
      const errors = await send(`/api/admin/managers/${manager.id}/password`, {
        password: value(form, "password"),
      });
      return errors ? { ...empty, errors } : { ...empty, saved: true };
    },
    empty,
  );

  return (
    <div className="rounded-control border border-border p-3">
      <p className="wrap-anywhere">{manager.display_name}</p>
      <details className="mt-1">
        <summary className="flex min-h-11 cursor-pointer items-center text-violet underline">
          Reset password
          <span className="sr-only"> for {manager.display_name}</span>
        </summary>
        <form action={submit} noValidate className="flex flex-col gap-2">
          <PasswordField
            label="New password"
            error={words(state.errors.password)}
          />
          <FormResult
            error={words(state.errors.form)}
            saved={state.saved}
            pending={pending}
          />
          <Button
            type="submit"
            pending={pending}
            pendingLabel="Saving…"
            className="self-start"
          >
            Save new password
          </Button>
        </form>
      </details>
    </div>
  );
}

/** Shown as typed, because the admin has to pass it on correctly. */
function PasswordField({ label, error }: { label: string; error?: string }) {
  return (
    <FormField
      label={label}
      name="password"
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      error={error}
      help="Use 8 to 72 characters. Write it down for the manager: it cannot be shown again."
      required
    />
  );
}
