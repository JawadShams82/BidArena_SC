import type { AuctionState } from "./state";

/** For example "1,600 pts". Never a currency (R22). */
export function points(amount: number) {
  return `${amount.toLocaleString("en")} pts`;
}

const clockTime = new Intl.DateTimeFormat("en-GB", {
  timeStyle: "medium",
  // Fixed, so that the server and every browser write the same time.
  timeZone: "Asia/Dhaka",
});

export function timeOfDay(date: string) {
  return clockTime.format(new Date(date));
}

/** Names an action, for "Undone: …" here and for the admin's Undo button. */
export function describeAction(action: NonNullable<AuctionState["last_action"]>) {
  switch (action.type) {
    case "open_lot":
      return `${action.player} selected`;
    case "bid":
      return `${points(action.amount ?? 0)} bid by ${action.team}`;
    case "close_bidding":
      return "Bidding closed early";
    case "mark_sold":
      return `Sold to ${action.team}`;
    case "mark_unsold":
      return `${action.player} unsold`;
  }
}

/** What an undo between two states reversed, or undefined if there was none. */
export function undoneBetween(before: AuctionState, after: AuctionState) {
  const undone = before.last_action;
  // Ending an auction also leaves nothing to undo.
  if (!undone || after.auction.status === "ended") return undefined;
  return (after.last_action?.id ?? 0) < undone.id
    ? describeAction(undone)
    : undefined;
}
