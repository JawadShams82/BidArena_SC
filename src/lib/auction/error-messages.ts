// The one place that turns error codes into words for the user.
const messages = {
  invalid_credentials: "The email or password is wrong.",
  validation_failed: "Enter your email and password.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  user_banned: "This account is turned off. Ask the admin for help.",
  NO_ROLE: "This account is not set up yet. Ask the admin for help.",
};

const fallback = "Something went wrong. Check your connection and try again.";

export function errorMessage(code: string | undefined) {
  return code && Object.hasOwn(messages, code)
    ? messages[code as keyof typeof messages]
    : fallback;
}
