import { useId, type ComponentProps, type ReactNode } from "react";

type CommonProps = {
  label: string;
  help?: string;
  error?: string;
  /** Turns the field off and shows why. */
  disabledReason?: string;
};

type OwnedProps = "id" | "disabled" | "aria-describedby" | "aria-invalid";

type FormFieldProps = Omit<ComponentProps<"input">, OwnedProps> & CommonProps;
type TextAreaFieldProps = Omit<ComponentProps<"textarea">, OwnedProps> & CommonProps;
type SelectFieldProps = Omit<ComponentProps<"select">, OwnedProps> & CommonProps;

export function FormField(props: FormFieldProps) {
  const { label, help, error, disabledReason, className, ...input } = props;
  const field = useField({ help, error, disabledReason });
  return (
    <Frame {...field} {...{ label, error, className }}>
      <input {...input} {...field.control} />
    </Frame>
  );
}

/** The same field with a fixed list of choices. Pass <option>s as children. */
export function SelectField(props: SelectFieldProps) {
  const { label, help, error, disabledReason, className, ...select } = props;
  const field = useField({ help, error, disabledReason });
  return (
    <Frame {...field} {...{ label, error, className }}>
      <select {...select} {...field.control} />
    </Frame>
  );
}

/** The same field with several lines. */
export function TextAreaField(props: TextAreaFieldProps) {
  const { label, help, error, disabledReason, className, ...textarea } = props;
  const field = useField({ help, error, disabledReason });
  return (
    <Frame {...field} {...{ label, error, className }}>
      <textarea {...textarea} {...field.control} />
    </Frame>
  );
}

function useField({ help, error, disabledReason }: Omit<CommonProps, "label">) {
  const id = useId();
  const hint = disabledReason ?? help;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return {
    hint,
    hintId,
    errorId,
    control: {
      id,
      disabled: Boolean(disabledReason),
      "aria-invalid": error ? true : undefined,
      "aria-describedby":
        [error && errorId, hint && hintId].filter(Boolean).join(" ") ||
        undefined,
      className: `type-body min-h-11 w-full rounded-control border px-3 py-2 placeholder:text-text-muted disabled:cursor-not-allowed disabled:border-dashed disabled:bg-surface disabled:text-text-muted ${
        error ? "border-danger" : "border-border-control"
      } bg-surface-raised text-text`,
    },
  };
}

type FrameProps = ReturnType<typeof useField> & {
  label: string;
  error?: string;
  className?: string;
  children: ReactNode;
};

function Frame({
  label,
  error,
  hint,
  hintId,
  errorId,
  control,
  className = "",
  children,
}: FrameProps) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={control.id} className="type-label text-text-muted">
        {label}
      </label>
      {children}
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
