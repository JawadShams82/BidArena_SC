"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { logIn } from "@/lib/auth/actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(logIn, { email: "" });

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        defaultValue={state.email}
        required
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {state.error && !pending && (
        <p role="alert" className="type-label text-danger">
          Error: {state.error}
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        pending={pending}
        pendingLabel="Logging in…"
      >
        Log in
      </Button>
    </form>
  );
}
