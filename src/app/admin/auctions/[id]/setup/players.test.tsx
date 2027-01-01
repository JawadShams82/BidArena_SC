// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  savePlayer: vi.fn(),
  removePlayer: vi.fn(),
  addPlayers: vi.fn(),
  upload: vi.fn(),
  remove: vi.fn(),
  preparePhoto: vi.fn(),
}));
vi.mock("./player-actions", () => ({
  savePlayer: mocks.savePlayer,
  removePlayer: mocks.removePlayer,
  addPlayers: mocks.addPlayers,
}));
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({
    storage: { from: () => ({ upload: mocks.upload, remove: mocks.remove }) },
  }),
}));
// Drawing an image needs a real browser.
vi.mock("@/lib/players/photo", async (original) => ({
  ...(await original<object>()),
  preparePhoto: mocks.preparePhoto,
  photoUrl: (path: string) => `/${path}`,
}));

const { Players } = await import("./players");

const player = {
  id: "p1",
  name: "Test Player",
  department: "EEE",
  photo_path: null,
  base_price: 700,
  position: "GK",
  player_type: null,
};
const show = (players = [player]) =>
  render(<Players auctionId="a" players={players} lowestBasePrice={500} />);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.savePlayer.mockResolvedValue(null);
  mocks.removePlayer.mockResolvedValue({});
  mocks.upload.mockResolvedValue({ error: null });
  mocks.preparePhoto.mockResolvedValue(new Blob(["small"]));
});
afterEach(cleanup);

async function add(file?: File) {
  show([]);
  await userEvent.type(screen.getByLabelText("New player's name"), "New Player");
  await userEvent.type(screen.getByLabelText("Department"), "CSE");
  if (file)
    await userEvent.upload(screen.getByLabelText("Photo"), file, {
      applyAccept: false,
    });
  await userEvent.click(screen.getByRole("button", { name: "Add player" }));
}
const png = () => new File(["x"], "me.png", { type: "image/png" });

test("the permission reminder is shown", () => {
  show([]);
  expect(screen.getByText(/Get each player's permission first/)).toBeTruthy();
});

test("a player with a photo is uploaded, then saved", async () => {
  await add(png());
  expect(await screen.findByText("Saved")).toBeTruthy();
  const path = mocks.upload.mock.calls[0][0];
  expect(path).toMatch(/^a\/[0-9a-f-]{36}\.jpg$/);
  expect(mocks.savePlayer).toHaveBeenCalledWith("a", null, {
    name: "New Player",
    department: "CSE",
    basePrice: "500",
    position: "",
    playerType: "",
    photoPath: path,
  });
});

test.each([
  ["a PDF", new File(["x"], "a.pdf", { type: "application/pdf" }), /JPEG, PNG or WebP photo/],
  ["over 2 MB", new File([new Uint8Array(2097153)], "a.png", { type: "image/png" }), /over 2 MB/],
])("%s is refused before anything is sent", async (_what, file, words) => {
  await add(file);
  expect((await screen.findByRole("alert")).textContent).toMatch(words);
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(mocks.savePlayer).not.toHaveBeenCalled();
});

test("a file that only pretends to be a photo is refused", async () => {
  mocks.preparePhoto.mockRejectedValue(new Error("not an image"));
  await add(png());
  expect((await screen.findByRole("alert")).textContent).toMatch(/JPEG, PNG or WebP photo/);
  expect(mocks.upload).not.toHaveBeenCalled();
});

test("a refused player leaves no photo behind and keeps what was typed", async () => {
  mocks.savePlayer.mockResolvedValue({ basePrice: "Too low." });
  await add(png());
  expect((await screen.findByRole("alert")).textContent).toBe("Error: Too low.");
  expect(mocks.remove).toHaveBeenCalledWith([mocks.upload.mock.calls[0][0]]);
  expect(screen.getByLabelText<HTMLInputElement>("New player's name").value).toBe(
    "New Player",
  );
});

test("removing asks first", async () => {
  show();
  await userEvent.click(screen.getByText("Edit"));
  await userEvent.click(screen.getByRole("button", { name: "Remove player Test Player" }));
  expect(mocks.removePlayer).not.toHaveBeenCalled();
  const dialog = screen.getByRole("alertdialog");
  await userEvent.click(
    [...dialog.querySelectorAll("button")].find((b) => b.textContent === "Remove player")!,
  );
  expect(mocks.removePlayer).toHaveBeenCalledWith("a", "p1");
});

test("a refused removal is explained and closes the question", async () => {
  mocks.removePlayer.mockResolvedValue({ error: "Already offered." });
  show();
  await userEvent.click(screen.getByText("Edit"));
  await userEvent.click(screen.getByRole("button", { name: "Remove player Test Player" }));
  const dialog = screen.getByRole<HTMLDialogElement>("alertdialog");
  await userEvent.click(
    [...dialog.querySelectorAll("button")].find((b) => b.textContent === "Remove player")!,
  );
  expect((await screen.findByRole("alert")).textContent).toBe("Error: Already offered.");
  expect(dialog.open).toBe(false);
});

async function paste(text: string) {
  show();
  await userEvent.click(screen.getByText("Add many players from a spreadsheet"));
  await userEvent.click(screen.getByLabelText("Rows copied from your spreadsheet"));
  await userEvent.paste(text);
}

test("a pasted list is shown first, then added", async () => {
  mocks.addPlayers.mockResolvedValue({ added: 2 });
  const text = "1\tOne\tGK\t500\tEEE\tGold\n2\tTwo\tST\t700\tCSE\tGold";
  await paste(text);
  expect(screen.getByText(/^2 players found/)).toBeTruthy();
  expect(mocks.addPlayers).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Add 2 players" }));
  expect(mocks.addPlayers).toHaveBeenCalledWith("a", text);
  expect(await screen.findByText("2 players added.")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

test("a pasted list with a problem names the row and is not sent", async () => {
  await paste("One\tGK\t500\tEEE\tGold\nTest Player\tGK\t700\tEEE\tGold");
  expect(screen.getByText(/^Row 2, Test Player: .*already in the list/)).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Add 2 players" }));
  expect(mocks.addPlayers).not.toHaveBeenCalled();
});

test("a refused list stays on screen with the reason", async () => {
  mocks.addPlayers.mockRejectedValue(new Error("offline"));
  await paste("One\tGK\t500\tEEE\tGold");
  await userEvent.click(screen.getByRole("button", { name: "Add 1 player" }));
  expect(await screen.findByText(/Something went wrong/)).toBeTruthy();
  expect(screen.getByRole("table")).toBeTruthy();
});
