// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const actions = vi.hoisted(() => ({
  addTeam: vi.fn(),
  renameTeam: vi.fn(),
  removeTeam: vi.fn(),
}));
vi.mock("../../actions", () => actions);
const { Teams } = await import("./teams");

const teams = [
  { id: "1", name: "Team A" },
  { id: "2", name: "Team B" },
];

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test("Remove shows that it is working, and removes only that team", async () => {
  const { promise, resolve: finish } = Promise.withResolvers<object>();
  actions.removeTeam.mockReturnValue(promise);
  render(<Teams auctionId="a" teams={teams} started={false} />);

  await userEvent.click(screen.getByRole("button", { name: "Remove Team B" }));

  expect(screen.getByRole("button", { name: "Removing…" })).toBeTruthy();
  expect(actions.removeTeam.mock.calls[0].slice(0, 2)).toEqual(["a", "2"]);
  expect(actions.renameTeam).not.toHaveBeenCalled();

  finish({ error: "Could not remove" });
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Could not remove",
  );
});

test("Enter in a team's name renames it", async () => {
  actions.renameTeam.mockResolvedValue({ name: "Team A2", saved: true });
  render(<Teams auctionId="a" teams={teams} started={false} />);

  await userEvent.type(screen.getAllByLabelText("Team name")[0], "2{Enter}");

  expect(await screen.findByText("Saved")).toBeTruthy();
  expect(actions.renameTeam.mock.calls[0][3].get("name")).toBe("Team A2");
  expect(actions.removeTeam).not.toHaveBeenCalled();
});

test("after Start, teams can be renamed but not added or removed", () => {
  render(<Teams auctionId="a" teams={teams} started />);
  expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
    "Rename",
    "Rename",
  ]);
  expect(screen.getByText(/only before the auction starts/)).toBeTruthy();
});
