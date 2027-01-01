import { useId, type ComponentProps } from "react";

type FormFieldProps = Omit<
  ComponentProps<"input">,
  "id" | "disabled" | "aria-describedby" | "aria-invalid"
> & {
  label: string;
  help?: string;
  error?: string;
  /** Turns the field off and shows why. */
  disabledReason?: string;
};

export function FormField({
  label,
  help,
  error,
  disabledReason,
  className = "",
  ...props
}: FormFieldProps) {
  const id = useId();
  const hint = disabledReason ?? help;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="type-label text-text-muted">
        {label}
      </label>
      <input
        {...props}
        id={id}
        disabled={Boolean(disabledReason)}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [error && errorId, hint && hintId].filter(Boolean).join(" ") ||
          undefined
        }
        className={`type-body min-h-11 w-full rounded-control border px-3 py-2 placeholder:text-text-muted disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface disabled:text-text-muted ${
          error ? "border-danger" : "border-border-control"
        } bg-surface-raised text-text`}
      />
      {error && (
        <p id={errorId} role="alert" className="type-label text-danger">
          Error: {error}
        </p>
      )}
      {hint && (
        <p id={hintId} className="type-label text-text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}
