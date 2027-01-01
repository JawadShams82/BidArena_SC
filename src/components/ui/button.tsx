"use client";

import { useId, type ComponentProps, type MouseEvent } from "react";
import { ready, shape, sizes, variants } from "./button-styles";

type ButtonProps = Omit<
  ComponentProps<"button">,
  "disabled" | "aria-disabled" | "aria-busy"
> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  /** Turns the button off and shows why. There is no way to disable it silently. */
  disabledReason?: string;
  /** Set while a request is being sent. Further presses are ignored. */
  pending?: boolean;
  pendingLabel?: string;
};

export function Button({
  variant = "secondary",
  size = "default",
  disabledReason,
  pending = false,
  pendingLabel = "Sending…",
  type = "button",
  className = "",
  onClick,
  children,
  "aria-describedby": describedBy,
  ...props
}: ButtonProps) {
  const reasonId = useId();
  const blocked = pending || Boolean(disabledReason);

  // aria-disabled keeps the button reachable by keyboard, so the reason can be
  // read out. Presses, including form submits, are stopped here instead.
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (blocked) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  }

  const look = disabledReason
    ? "cursor-not-allowed border border-dashed border-border-control bg-surface text-text-muted"
    : `${variants[variant]} ${pending ? "cursor-progress" : ready}`;

  return (
    <span className={`inline-flex flex-col gap-1 ${className}`}>
      <button
        {...props}
        type={type}
        onClick={handleClick}
        aria-disabled={blocked || undefined}
        aria-busy={pending || undefined}
        aria-describedby={
          [describedBy, disabledReason && reasonId].filter(Boolean).join(" ") ||
          undefined
        }
        className={`${shape} ${sizes[size]} ${look}`}
      >
        {pending ? pendingLabel : children}
      </button>
      {disabledReason && (
        <span id={reasonId} className="type-label text-text-muted">
          {disabledReason}
        </span>
      )}
    </span>
  );
}
