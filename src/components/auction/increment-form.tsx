import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { parsePositive } from "@/lib/auction/settings";
import type { AdminActions } from "@/lib/auction/use-admin-actions";

type IncrementFormProps = { current: number; actions: AdminActions };

/** Give it the increment as its key, so that it follows a change made elsewhere. */
export function IncrementForm({ current, actions }: IncrementFormProps) {
  const [text, setText] = useState(String(current));
  const [error, setError] = useState<string>();

  return (
    <form
      noValidate
      className="flex flex-col items-start gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const { value, error } = parsePositive(text);
        setError(error);
        if (!error) void actions.run({ type: "set_increment", amount: value });
      }}
    >
      <FormField
        label="Points added to each bid"
        inputMode="numeric"
        help="A change applies from the next bid."
        value={text}
        error={error}
        onChange={(event) => setText(event.target.value)}
      />
      <Button type="submit" pending={actions.waiting?.type === "set_increment"}>
        Change increment
      </Button>
    </form>
  );
}
