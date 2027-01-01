import { beforeEach, expect, test, vi } from "vitest";

const world = vi.hoisted(() => ({
  role: "admin",
  writes: [] as unknown[],
  before: null as object | null,
  result: {} as { data?: unknown; error?: unknown },
  removed: [] as string[],
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/profile", () => ({
  requireRole: async (role: string) => {
    if (world.role !== role) throw new Error("redirect /team");
  },
}));
vi.mock("@/lib/supabase/server", () => {
  const query: Record<string, unknown> = {
    maybeSingle: async () => ({ data: world.before, error: null }),
    then: (resolve: (value: unknown) => void) =>
      resolve({ data: [{ id: "p" }], error: null, ...world.result }),
  };
  for (const step of ["select", "eq"]) query[step] = () => query;
  for (const step of ["insert", "update", "delete"])
    query[step] = (values: unknown) => {
      world.writes.push([step, values]);
      return query;
    };
  return {
    createClient: async () => ({
      from: () => query,
      storage: {
        from: () => ({
          remove: async (paths: string[]) => void world.removed.push(...paths),
        }),
      },
    }),
  };
});

const { addPlayers, savePlayer, removePlayer } = await import("./player-actions");

const auction = "a0000000-0000-4000-8000-000000000001";
const photo = `${auction}/b0000000-0000-4000-8000-000000000002.jpg`;
const input = { name: " Test Player ", department: " EEE ", basePrice: "1,500", position: " GK ", playerType: " " };
const values = { name: "Test Player", department: "EEE", base_price: 1500, position: "GK", player_type: null };

beforeEach(() => {
  Object.assign(world, {
    role: "admin",
    writes: [],
    before: null,
    result: {},
    removed: [],
  });
});

test("a manager cannot save or remove a player", async () => {
  world.role = "manager";
  await expect(savePlayer(auction, null, input)).rejects.toThrow("redirect");
  await expect(removePlayer(auction, "p")).rejects.toThrow("redirect");
  expect(world.writes).toEqual([]);
});

test("a new player is saved with their photo", async () => {
  expect(await savePlayer(auction, null, { ...input, photoPath: photo })).toBeNull();
  expect(world.writes).toEqual([
    ["insert", { ...values, photo_path: photo, auction_id: auction }],
  ]);
});

test("missing details are all named and nothing is written", async () => {
  const errors = await savePlayer(auction, null, {
    ...input,
    name: " ",
    department: "",
    basePrice: "0",
  });
  expect(Object.keys(errors ?? {})).toEqual(["name", "department", "basePrice"]);
  expect(world.writes).toEqual([]);
});

test("a photo path the app did not make is refused", async () => {
  const errors = await savePlayer(auction, null, { ...input, photoPath: "x.jpg" });
  expect(errors?.form).toMatch(/photo could not be saved/);
  expect(world.writes).toEqual([]);
});

test("editing without a photo choice keeps the photo", async () => {
  world.before = { photo_path: "old.jpg" };
  expect(await savePlayer(auction, "p", input)).toBeNull();
  expect(world.writes).toEqual([["update", values]]);
  expect(world.removed).toEqual([]);
});

test.each([photo, null])("changing the photo to %j deletes the old one", async (path) => {
  world.before = { photo_path: "old.jpg" };
  expect(await savePlayer(auction, "p", { ...input, photoPath: path })).toBeNull();
  expect(world.writes).toEqual([["update", { ...values, photo_path: path }]]);
  expect(world.removed).toEqual(["old.jpg"]);
});

test("a refused edit keeps the old photo", async () => {
  world.before = { photo_path: "old.jpg" };
  world.result = { data: null, error: { code: "P0001", message: "BASE_PRICE_TOO_LOW" } };
  const errors = await savePlayer(auction, "p", { ...input, photoPath: photo });
  expect(errors?.basePrice).toMatch(/cannot be below/);
  expect(world.removed).toEqual([]);
});

test("removing a player deletes their photo", async () => {
  world.result = { data: [{ photo_path: "old.jpg" }] };
  expect(await removePlayer(auction, "p")).toEqual({});
  expect(world.removed).toEqual(["old.jpg"]);
});

test("an offered player is kept, with their photo", async () => {
  world.result = {
    data: null,
    error: { code: "P0001", message: "PLAYER_ALREADY_OFFERED" },
  };
  expect((await removePlayer(auction, "p")).error).toMatch(/already been offered/);
  expect(world.removed).toEqual([]);
});

const list = "1\tPlayer One\tGK\t500\tEEE\tgold\n2\tPlayer Two\t\t700\tCSE\t";

test("a pasted list is added in one step", async () => {
  world.before = { min_base_price: 500, players: [] };
  expect(await addPlayers(auction, list)).toEqual({ added: 2 });
  expect(world.writes).toEqual([
    ["insert", [
      { auction_id: auction, name: "Player One", department: "EEE", base_price: 500, position: "GK", player_type: "Gold" },
      { auction_id: auction, name: "Player Two", department: "CSE", base_price: 700, position: null, player_type: null },
    ]],
  ]);
});

test("one wrong row stops the whole list", async () => {
  world.before = { min_base_price: 600, players: [] };
  expect((await addPlayers(auction, list)).error).toMatch(/^Row 1: .*below/);
  world.before = { min_base_price: 500, players: [{ name: "Player Two", department: "CSE" }] };
  expect((await addPlayers(auction, list)).error).toMatch(/^Row 2: .*already/);
  expect((await addPlayers(auction, " \n ")).error).toMatch(/at least one/);
  expect(world.writes).toEqual([]);
});

test("a list the database refuses is not reported as added", async () => {
  world.before = { min_base_price: 500, players: [] };
  world.result = { data: null, error: { code: "P0001", message: "BASE_PRICE_TOO_LOW" } };
  const answer = await addPlayers(auction, list);
  expect(answer.added).toBeUndefined();
  expect(answer.error).toMatch(/cannot be below/);
});

test("a manager cannot add a list", async () => {
  world.role = "manager";
  await expect(addPlayers(auction, list)).rejects.toThrow("redirect");
  expect(world.writes).toEqual([]);
});
