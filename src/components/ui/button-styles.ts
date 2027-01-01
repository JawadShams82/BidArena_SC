// Shared by Button and ButtonLink. Kept apart from button.tsx, because server
// components cannot call functions from a client file.
export const variants = {
  // The gradient marks the one main action on screen (DESIGN.md, principle 3).
  primary: "bg-accent-gradient text-on-accent",
  secondary: "border border-border-control bg-surface-raised text-text",
  danger: "bg-danger text-on-accent",
};

export const sizes = {
  default: "min-h-11 px-4 py-2",
  large: "min-h-14 px-6 py-3",
};

export const shape = "type-body min-w-11 rounded-control";
export const ready = "cursor-pointer hover:brightness-110 active:brightness-90";
