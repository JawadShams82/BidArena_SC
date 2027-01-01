"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  function finish(result: string) {
    setOpen(false);
    setPending(false);
    setMessage(result);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button onClick={() => setOpen(true)}>Open the dialog</Button>
      <p aria-live="polite">{message}</p>
      <ConfirmDialog
        open={open}
        title="End the auction?"
        confirmLabel="End auction"
        pending={pending}
        onCancel={() => finish("You cancelled.")}
        onConfirm={() => {
          setPending(true);
          setTimeout(() => finish("You confirmed."), 1500);
        }}
      >
        <p>No more players can be sold. This is an example and ends nothing.</p>
      </ConfirmDialog>
    </div>
  );
}
