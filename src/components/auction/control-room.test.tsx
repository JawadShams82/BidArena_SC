// @vitest-environment happy-dom
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import {
  adminScenarios,
  samplePlayers,
  stoppedClock,
  type AdminScenario,
} from "@/app/design/scenarios";
import type { AuctionState } from "@/lib/auction/state";
import type { SendAction } from "@/lib/auction/use-admin-actions";
import { ControlRoomView } from "./control-room";

process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://localhost";

afterEach(cleanup);

const accept: SendAction = async () => undefined;
const view = (state: AuctionState | null, send: SendAction = accept) => (
  <ControlRoomView
    auction={{ id: "a1", name: "Example Football Auction" }}
    players={samplePlayers}
    state={state}
    connection="connected"
    clock={stoppedClock}
    send={send}
  />
);
function show(name: AdminScenario) {
  const send = vi.fn(accept);
  render(view(adminScenarios[name], send));
  return send;
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => userEvent.click(button(name));
const isOff = (name: string | RegExp) =>
  button(name).getAttribute("aria-disabled") === "true";

test.each<[AdminScenario, string | RegExp, object]>([
  ["Not started", "Start auction", { type: "start_auction" }],
  ["Bidding", "Pause", { type: "pause_auction" }],
  ["Paused", "Resume", { type: "resume_auction" }],
  ["Sold", "Offer Example Playmaker", { type: "open_lot", playerId: "p2" }],
  ["Bidding", "Close bidding", { type: "close_bidding", lotId: "lot" }],
  ["Decision", "Sold", { type: "mark_sold", lotId: "lot" }],
  ["Decision without a bid", "Unsold", { type: "mark_unsold", lotId: "lot" }],
  ["Bidding", /^Undo/, { type: "undo_last_action", actionId: 7 }],
])("%s: %s", async (scenario, name, action) => {
  const send = show(scenario);
  await press(name);
  expect(send.mock.calls).toEqual([[action]]);
});

test("Undo names what it will undo", () => {
  show("Sold");
  expect(button(/^Undo/).textContent).toBe("Undo: Sold to Example Tigers");
});

test("Unsold asks first when there is a bid", async () => {
  const send = show("Decision");
  await press("Unsold");
  expect(send).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole("alertdialog", { name: /unsold\?/ }));
  expect(dialog.getByText(/Example Tigers bid 1,600 pts/)).toBeTruthy();
  await userEvent.click(dialog.getByRole("button", { name: "Mark unsold" }));
  expect(send.mock.calls).toEqual([[{ type: "mark_unsold", lotId: "lot" }]]);
});

test("End asks first", async () => {
  const send = show("Sold");
  await press("End auction");
  expect(send).not.toHaveBeenCalled();
  const dialog = within(screen.getByRole("alertdialog", { name: /End this/ }));
  await userEvent.click(dialog.getByRole("button", { name: "End auction" }));
  expect(send.mock.calls).toEqual([[{ type: "end_auction" }]]);
});

test("while bidding runs, the result buttons are off and the reason is linked", async () => {
  const send = show("Bidding");
  for (const name of ["Sold", "Unsold"]) {
    expect(isOff(name)).toBe(true);
    const reason = document.getElementById(
      button(name).getAttribute("aria-describedby")!,
    );
    expect(reason?.textContent).toBe("Wait until bidding has closed.");
    await press(name);
  }
  expect(isOff(/^Offer Example Playmaker/)).toBe(true);
  expect(isOff("End auction")).toBe(true);
  expect(send).not.toHaveBeenCalled();
});

test("without a bid only Sold is off", () => {
  show("Decision without a bid");
  expect([isOff("Sold"), isOff("Unsold")]).toEqual([true, false]);
  expect(screen.getByText("Nobody has bid, so this player cannot be sold.")).toBeTruthy();
});

test("players can be searched, and sold ones cannot be offered", async () => {
  show("Waiting for the first player");
  const picker = within(screen.getByRole("region", { name: "Players" }));
  const names = () =>
    picker.queryAllByRole("listitem").map((row) => row.querySelector("p")?.textContent);
  expect(names().slice(0, 6)).toEqual([
    "Example Goalkeeper", "Example Playmaker", "Example Striker", "Example Sweeper",
    "Trial Winger", "Sample Captain", // sold players come last
  ]);
  await userEvent.type(picker.getByLabelText(/^Search by name/), " KEEPER");
  expect(names()).toEqual(["Example Goalkeeper", "Sample Keeper"]);
  expect(picker.getByText("Sold to Example Tigers")).toBeTruthy();
  expect(picker.getAllByRole("button")).toHaveLength(1);
  await userEvent.type(picker.getByLabelText(/^Search by name/), "zz");
  expect(picker.getByText("No player matches this.")).toBeTruthy();
});

test("a wrong increment is explained and not sent", async () => {
  const send = show("Bidding");
  const field = screen.getByLabelText("Points added to each bid");
  await userEvent.clear(field);
  await press("Change increment");
  expect(screen.getByText("Error: Enter a whole number above 0.")).toBeTruthy();
  await userEvent.type(field, "250");
  await press("Change increment");
  expect(send.mock.calls).toEqual([[{ type: "set_increment", amount: 250 }]]);
});

test("a second press waits until the screen shows the result of the first", async () => {
  let finish = () => {};
  const send = vi.fn<SendAction>(
    () => new Promise((done) => (finish = () => done(undefined))),
  );
  const before = adminScenarios.Bidding;
  const { rerender } = render(view(before, send));
  await press(/^Undo/);
  expect(screen.getByText("Sending…")).toBeTruthy();
  await press("Pause"); // another action waits too
  await act(async () => finish());
  await userEvent.click(screen.getByText("Sending…"));
  expect(send).toHaveBeenCalledTimes(1);

  rerender(view({ ...before, auction: { ...before.auction, version: 2 } }, send));
  await press(/^Undo/);
  expect(send).toHaveBeenCalledTimes(2);
});

test("a refused start shows its problems and the way to Setup", async () => {
  render(view(null, async () => ({ message: "Not ready.", problems: ["No teams."] })));
  await press("Start auction");
  expect(screen.getByRole("alert").textContent).toBe("Not ready.No teams.");
  expect(screen.getByRole("link", { name: "Go to Setup" }).getAttribute("href")).toBe(
    "/admin/auctions/a1/setup",
  );
});

test("an ended auction has no actions", () => {
  show("Ended");
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});
