"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./button";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  /** Says what will happen if the person confirms. */
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Set while the confirmed action is being sent. */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  // The browser's own modal keeps the keyboard inside, makes the page behind it
  // inactive and returns focus to the opening button when it closes.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => {
        // Escape. The parent decides, so `open` always matches the screen.
        event.preventDefault();
        if (!pending) onCancel();
      }}
      onClose={() => {
        // The browser can still force a close; tell the parent if it did.
        if (open) onCancel();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-120 rounded-card border border-border-control bg-surface-raised p-4 text-text backdrop:bg-bg/80 md:p-6"
    >
      <h2 id={titleId} className="type-h2">
        {title}
      </h2>
      <div id={bodyId} className="mt-2">
        {children}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {/* Cancel comes first so it has focus when the dialog opens. */}
        <Button
          onClick={onCancel}
          disabledReason={pending ? "Wait for this to finish" : undefined}
        >
          {cancelLabel}
        </Button>
        <Button variant="danger" pending={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
