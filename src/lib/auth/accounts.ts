/** Error codes by field, or under `form` when no single field is to blame. */
export type AccountErrors = {
  displayName?: string;
  email?: string;
  password?: string;
  form?: string;
};

type Fields = Record<string, unknown>;

function text(body: unknown, field: string) {
  const value =
    body && typeof body === "object" ? (body as Fields)[field] : undefined;
  return typeof value === "string" ? value : "";
}

/** Spaces are kept: they can be part of a password. */
export function parsePassword(body: unknown) {
  const password = text(body, "password");
  // The login service ignores everything after 72 bytes.
  const bytes = new TextEncoder().encode(password).length;
  const error = password.length < 8 || bytes > 72 ? "PASSWORD_LENGTH" : undefined;
  return { password, error };
}

export function parseAccount(body: unknown) {
  const displayName = text(body, "displayName").trim();
  const email = text(body, "email").trim();
  const { password, error } = parsePassword(body);

  const errors: AccountErrors = {};
  if (!displayName) errors.displayName = "NAME_MISSING";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "EMAIL_INVALID";
  if (error) errors.password = error;
  return { displayName, email, password, errors };
}

/** Turns a refusal from the login service into one of our codes. */
export function accountErrors(code: string | undefined): AccountErrors {
  switch (code) {
    case "email_exists":
    case "user_already_exists":
      return { email: "EMAIL_TAKEN" };
    case "email_address_invalid":
    case "validation_failed":
      return { email: "EMAIL_INVALID" };
    case "weak_password":
      return { password: "PASSWORD_WEAK" };
    default:
      return { form: code ?? "UNKNOWN" };
  }
}
