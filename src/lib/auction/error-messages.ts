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
  SETUP_INVALID: "This auction is not ready to start.",
  ALREADY_STARTED: "This auction has already started.",
  AUCTION_ALREADY_ACTIVE:
    "Another auction is live or paused. End it before starting this one.",
  NOT_LIVE: "The auction is not live.",
  NO_PLAYER: "Choose a player first.",
  PAUSED: "The auction is paused.",
  DISCONNECTED: "Connection lost. You can bid when it returns.",
  NOT_PAUSED: "The auction is not paused.",
  LOT_ALREADY_OPEN: "Finish with the current player first.",
  PLAYER_UNAVAILABLE: "This player cannot be offered. Choose another.",
  INCREMENT_INVALID:
    "Each higher increment must start above the one before it, and add at least 1 point.",
  BIDDING_CLOSED: "Bidding has closed for this player.",
  OUTBID: "Outbid. Check the new amount before you bid again.",
  ALREADY_HIGHEST: "You're the highest bidder.",
  OVER_MAX_BID: "This is above your maximum bid.",
  SQUAD_FULL: "Your squad is full.",
  DECISION_NOT_READY: "Wait until bidding has closed.",
  ALREADY_DECIDED: "This player already has a result.",
  NO_BIDS: "Nobody has bid, so this player cannot be sold.",
  NOTHING_TO_UNDO: "There is nothing to undo.",
  UNDO_CHANGED:
    "Something else has just happened. Check what Undo will reverse, then try again.",
  NOT_FOUND: "This no longer exists. Refresh the page.",
  MANAGER_HAS_TEAM: "This manager already has a team in this auction.",
  NAME_MISSING: "Enter the manager's name.",
  EMAIL_INVALID: "Enter a full email address.",
  EMAIL_TAKEN: "An account with this email already exists.",
  PASSWORD_LENGTH: "Use 8 to 72 characters.",
  PASSWORD_WEAK: "This password is too easy to guess. Choose another.",
  NOT_LOGGED_IN: "Your login has ended. Log in again.",
  FORBIDDEN: "Your account is not allowed to do this.",
  PHOTO_TYPE: "Choose a JPEG, PNG or WebP photo.",
  PHOTO_TOO_LARGE: "This photo is over 2 MB. Choose a smaller one.",
  PHOTO_FAILED: "The photo could not be saved. Try again.",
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
