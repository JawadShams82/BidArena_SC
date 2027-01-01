// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  scenarios,
  stoppedClock,
  type Scenario,
} from "@/app/design/scenarios";
import type { Connection } from "@/lib/auction/follow-auction";
import type { AuctionState } from "@/lib/auction/state";
import { LiveRoomView } from "./live-room";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://localhost";

afterEach(cleanup);

const view = (state: AuctionState, connection: Connection = "connected") => (
  <LiveRoomView state={state} connection={connection} clock={stoppedClock} />
);
const show = (name: Scenario, connection?: Connection) =>
  render(view(scenarios[name], connection)).container.textContent ?? "";

test("the player, the base price and the highest bid are shown", () => {
  show("Bidding");
  expect(screen.getByRole("heading", { name: "Example Striker" })).toBeTruthy();
  expect(screen.getByText("Computer Science and Engineering · ST · Platinum")).toBeTruthy();
  expect(screen.getByText("Base price").parentElement?.textContent).toBe(
    "Base price 1,400 pts",
  );
  expect(screen.getByText("Current bid").parentElement?.textContent).toBe(
    "Current bid1,600 ptsExample Tigers",
  );
  expect(screen.getByRole("timer").textContent).toBe("Seconds left18");
});

test.each<[Scenario, string]>([
  ["No bids yet", "No bids yet"],
  ["Last 5 seconds", "5 seconds left"],
  ["Bidding closed", "Bidding closed"],
  ["Paused", "12 seconds leftPaused"],
  ["Sold", "SoldExample Striker to Example Tigers1,600 pts"],
  ["Unsold", "UnsoldExample Striker"],
  ["Waiting for the first player", "Waiting for the next player"],
  ["Paused between players", "The auction is paused"],
  ["Ended", "The auction has ended"],
])("%s is shown", (scenario, words) => {
  expect(show(scenario)).toContain(words);
});

test("the timer never shows 0 while a bid is still possible", () => {
  const state = scenarios.Bidding;
  const ends_at = new Date(stoppedClock.now() + 400).toISOString();
  render(view({ ...state, lot: { ...state.lot!, ends_at } }));
  expect(screen.getByRole("timer").textContent).toBe("Seconds left1");
});

test("spectators get no controls in any state", () => {
  for (const name of Object.keys(scenarios) as Scenario[]) {
    const { container } = render(view(scenarios[name]));
    expect(container.querySelectorAll("button, a, input, select, form")).toHaveLength(0);
    cleanup();
  }
});

test("bids are listed newest first, with their team and time", () => {
  show("Bidding");
  const history = within(screen.getByRole("region", { name: "Bid history" }));
  expect(history.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
    "Example Tigers1,600 pts15:59:56",
    "Example Falcons1,500 pts15:59:51",
    "Example Tigers1,400 pts15:59:45",
  ]);
});

test("each team shows its points, maximum bid and squad", () => {
  show("Bidding");
  const teams = within(screen.getByRole("region", { name: "Teams" }));
  const row = (name: string) =>
    teams.getByRole("heading", { name }).closest("li")!.textContent;
  expect(row("Example Tigers")).toBe(
    "Example TigersHighest bidPoints left7,500 ptsMaximum bid7,500 ptsSquad1 of 4" +
      "Players of Example TigersSample Keeper2,500 pts",
  );
  expect(row("Example Falcons")).toContain("No players yet");
  expect(row("Example Falcons")).not.toContain("Highest bid");
  expect(row("Example United Sporting Club")).toContain("Maximum bidSquad full");
});

test("a lost connection is said in words", () => {
  expect(show("Bidding", "reconnecting")).toContain("Connection lost");
  cleanup();
  expect(show("Bidding", "connecting")).not.toContain("Connection lost");
});

test("an undo is named until the next change", () => {
  const at = (
    version: number,
    id: number | null,
    status: "live" | "ended" = "live",
  ): AuctionState => ({
    ...scenarios.Bidding,
    auction: { ...scenarios.Bidding.auction, version, status },
    last_action: id === null ? null : {
      id, type: "bid", player: "P", team: "Example Tigers", amount: 1600,
    },
  });
  const message = () => screen.queryByText(/^Undone/)?.textContent;

  const { rerender } = render(view(at(1, 5)));
  expect(message()).toBeUndefined();
  rerender(view(at(2, 4)));
  expect(message()).toBe("Undone: 1,600 pts bid by Example Tigers");
  rerender(view(at(2, 4))); // only loaded again
  expect(message()).toBe("Undone: 1,600 pts bid by Example Tigers");
  rerender(view(at(3, 6))); // a new bid
  expect(message()).toBeUndefined();
  rerender(view(at(4, null))); // the only action undone
  expect(message()).toBeTruthy();
  rerender(view(at(5, 7)));
  rerender(view(at(6, null, "ended")));
  expect(message()).toBeUndefined();
});
