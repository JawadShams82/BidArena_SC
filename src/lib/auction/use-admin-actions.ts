import { useState } from "react";
import type { AdminAction, Refusal } from "./admin-actions";

export type SendAction = (action: AdminAction) => Promise<Refusal | undefined>;

/** Sends one action at a time and remembers why the last one was refused. */
export function useAdminActions(send: SendAction, version: number | undefined) {
  const [sending, setSending] = useState<AdminAction>();
  const [done, setDone] = useState<{ action: AdminAction; version?: number }>();
  const [refusal, setRefusal] = useState<Refusal>();
  // An accepted action stays pending until the screen shows its result, so that a
  // second press in between cannot send it again.
  const waiting =
    sending ?? (done && done.version === version ? done.action : undefined);

  async function run(action: AdminAction) {
    if (waiting) return;
    setRefusal(undefined);
    setSending(action);
    const refused = await send(action);
    setSending(undefined);
    setRefusal(refused);
    if (!refused) setDone({ action, version });
  }

  return { run, waiting, refusal };
}

export type AdminActions = ReturnType<typeof useAdminActions>;
