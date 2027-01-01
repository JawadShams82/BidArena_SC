// @vitest-environment happy-dom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import {
  managerScenarios,
  stoppedClock,
  type ManagerScenario,
} from "@/app/design/scenarios";
import type { Connection } from "@/lib/auction/follow-auction";
import type { AuctionState } from "@/lib/auction/state";
import type { SendBid } from "./bid-button";
import { ManagerRoomView } from "./manager-room";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://localhost";

afterEach(cleanup);

const accept: SendBid = async () => undefined;
const view = (
  state: AuctionState,
  sendBid = accept,
  connection: Connection = "connected",
) => (
  <ManagerRoomView
    state={state}
    connection={connection}
    clock={stoppedClock}
    sendBid={sendBid}
  />
);
const canBid = managerScenarios["Can bid"];
/** What the screen gets after another team bids 1,700. */
const outbid: AuctionState = {
  ...canBid,
  auction: { ...canBid.auction, version: 2 },
  lot: {
    ...canBid.lot!,
    next_bid: 1800,
    bids: [{ ...canBid.lot!.bids[0], id: "new", amount: 1700 }, ...canBid.lot!.bids],
  },
};
const bidButton = () => screen.getByRole("button", { name: /^(Bid \d|Sending)/ });
const off = () => bidButton().getAttribute("aria-disabled") === "true";

test("one press sends exactly the bid that the button names", async () => {
  const sendBid = vi.fn(accept);
  render(view(canBid, sendBid));
  expect(bidButton().textContent).toBe("Bid 1,700 pts");
  await userEvent.click(bidButton());
  expect(sendBid.mock.calls).toEqual([["lot", 1700]]);
});

test("a second press cannot send the same bid again", async () => {
  let finish = () => {};
  const sendBid = vi.fn<SendBid>(
    () => new Promise((done) => (finish = () => done(undefined))),
  );
  const { rerender } = render(view(canBid, sendBid));
  await userEvent.click(bidButton());
  await userEvent.click(bidButton());
  expect(bidButton().textContent).toBe("Sending…");

  // Accepted, but the screen has not been told about the new bid yet.
  await act(async () => finish());
  await userEvent.click(bidButton());
  expect(sendBid).toHaveBeenCalledTimes(1);

  rerender(view(outbid, sendBid));
  expect(bidButton().textContent).toBe("Bid 1,800 pts");
  await userEvent.click(bidButton());
  expect(sendBid).toHaveBeenLastCalledWith("lot", 1800);
});

test("after losing a race, the message stays while the new amount appears", async () => {
  const refuse: SendBid = async () => "Outbid.";
  const { rerender } = render(view(canBid, refuse));
  await userEvent.click(bidButton());
  rerender(view(outbid, refuse));
  expect(screen.getByText("Outbid.")).toBeTruthy();
  expect(bidButton().textContent).toBe("Bid 1,800 pts");
  expect(off()).toBe(false);

  // It does not follow the manager to the next player.
  rerender(view({ ...outbid, lot: { ...outbid.lot!, id: "next" } }, refuse));
  expect(screen.queryByText("Outbid.")).toBeNull();
});

test.each<[ManagerScenario, string]>([
  ["Highest bidder", "You're the highest bidder."],
  ["Squad full", "Your squad is full."],
  ["Above the maximum", "This is above your maximum bid."],
  ["Bidding closed", "Bidding has closed for this player."],
  ["Paused", "The auction is paused."],
])("%s: the button is off and says why", async (scenario, reason) => {
  const sendBid = vi.fn(accept);
  render(view(managerScenarios[scenario], sendBid));
  expect(screen.getByText(reason)).toBeTruthy();
  await userEvent.click(bidButton());
  expect(sendBid).not.toHaveBeenCalled();
});

test("a lost connection turns the button off and says why", () => {
  render(view(canBid, accept, "reconnecting"));
  expect(off()).toBe(true);
  expect(screen.getByText("Connection lost. You can bid when it returns.")).toBeTruthy();
});

test.each<ManagerScenario>(["No team", "Sold", "Ended"])("%s: no bid button", (name) => {
  render(view(managerScenarios[name]));
  expect(screen.queryByRole("button", { name: /^Bid/ })).toBeNull();
});

test("an account without a team is told so", () => {
  render(view(managerScenarios["No team"]));
  expect(screen.getByText(/has no team in this auction/)).toBeTruthy();
});

test("the manager sees their own points, maximum bid and squad", () => {
  render(view(managerScenarios["Highest bidder"]));
  const own = screen.getByRole("region", { name: "Your team" });
  expect(own.textContent).toBe(
    "Your teamExample TigersPoints left7,500 ptsMaximum bid7,500 pts" +
      "Squad: 1 of 4Sample Keeper2,500 pts",
  );
});

test("the history shows this player's bids, then the team's earlier ones", () => {
  render(view(canBid));
  const history = within(screen.getByRole("region", { name: "Bid history" }));
  expect(history.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
    "Example Tigers1,600 pts15:59:56",
    "Example Falcons1,500 pts15:59:51",
    "Example Tigers1,400 pts15:59:45",
    "Sample WingerExample Falcons1,100 pts15:56:50",
    "Sample KeeperExample Falcons2,300 pts15:54:40",
  ]);
});

test("a phone shows the panel that was chosen", async () => {
  render(view(canBid));
  const hidden = (name: string) =>
    screen.getByRole("region", { name }).className.includes("max-md:hidden");
  expect(["Your team", "Teams", "Bid history"].map(hidden)).toEqual([false, true, true]);
  await userEvent.click(screen.getByRole("button", { name: "History" }));
  expect(["Your team", "Teams", "Bid history"].map(hidden)).toEqual([true, true, false]);
});
