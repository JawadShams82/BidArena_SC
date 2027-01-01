// The one place that turns error codes into words for the user.
const messages = {
  invalid_credentials: "The email or password is wrong.",
  validation_failed: "Enter your email and password.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  user_banned: "This account is turned off. Ask the admin for help.",
  SETUP_LOCKED: "This cannot change after the auction starts.",
  BASE_PRICE_TOO_LOW:
    "A player's base price cannot be below the auction's lowest base price.",
  PLAYER_ALREADY_OFFERED:
    "This player has already been offered, so they cannot be removed and their base price cannot change.",
  NOT_A_MANAGER: "Choose a team manager's account.",
  NOT_FOUND: "This no longer exists. Refresh the page.",
  NO_ROLE: "This account is not set up yet. Ask the admin for help.",
};

const fallback = "Something went wrong. Check your connection and try again.";

export function errorMessage(code: string | undefined) {
  return code && Object.hasOwn(messages, code)
    ? messages[code as keyof typeof messages]
    : fallback;
}

/**
 * For errors from the database. Our own rules refuse with a code as the message
 * (ARCHITECTURE.md section 6); Postgres marks those with P0001.
 */
export function databaseErrorMessage(error: { code: string; message: string }) {
  return errorMessage(error.code === "P0001" ? error.message : error.code);
}
