import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";

const calls = vi.hoisted(() => ({
  role: "admin",
  writes: [] as unknown[],
  result: {} as { data?: unknown; error?: unknown },
}));

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock("@/lib/auth/profile", () => ({
  requireRole: async (role: string) => {
    if (calls.role !== role) throw new Error("redirect /team");
  },
}));
vi.mock("@/lib/supabase/server", () => {
  const query: Record<string, unknown> = {
    then: (resolve: (value: unknown) => void) =>
      resolve({ data: null, error: null, ...calls.result }),
  };
  for (const step of ["select", "single", "eq"]) query[step] = () => query;
  for (const step of ["insert", "update", "delete"])
    query[step] = (values: unknown) => {
      calls.writes.push([step, values]);
      return query;
    };
  return { createClient: async () => ({ from: () => query }) };
});

const actions = await import("./actions");

const settings = {
  name: "Spring Cup",
  sport: "football",
  budget: "10000",
  min_squad: "5",
  max_squad: "8",
  min_base_price: "500",
  increment: "100",
};
const input = { ...settings, levels: [] };
function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

beforeEach(() => {
  calls.role = "admin";
  calls.writes = [];
  calls.result = {};
});

test("a manager cannot run any admin action", async () => {
  calls.role = "manager";
  const state = { input };
  const team = { name: "" };
  const attempts = {
    createAuction: () => actions.createAuction(state, form(settings)),
    updateSettings: () => actions.updateSettings("a", state, form(settings)),
    renameAuction: () => actions.renameAuction("a", state, form(settings)),
    addTeam: () => actions.addTeam("a", team, form({ name: "X" })),
    updateTeam: () =>
      actions.updateTeam("a", "t", { ...team, managerId: "" }, form({ name: "X" })),
    removeTeam: () => actions.removeTeam("a", "t"),
  };
  expect(Object.keys(attempts).sort()).toEqual(Object.keys(actions).sort());
  for (const attempt of Object.values(attempts))
    await expect(attempt()).rejects.toThrow("redirect /team");
  expect(calls.writes).toEqual([]);
});

// Catches a new action file or function that forgets the check.
test("every admin action starts by checking the role", () => {
  const files = readdirSync("src/app/admin", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
    .map((file) => readFileSync(join("src/app/admin", file), "utf8"))
    .filter((text) => text.startsWith('"use server"'));
  expect(files.length).toBeGreaterThan(0);
  for (const text of files) {
    const bodies = text.split(/^export async function /m).slice(1);
    for (const body of bodies)
      expect(body.split("{\n")[1]).toMatch(/^ {2}await requireRole\("admin"\);/);
  }
});

test("a new auction opens its setup page", async () => {
  calls.result = { data: { id: "abc" } };
  await expect(
    actions.createAuction({ input }, form(settings)),
  ).rejects.toThrow("redirect /admin/auctions/abc/setup");
});

test("higher increments are saved with the other settings", async () => {
  calls.result = { data: [{ id: "a" }] };
  const sent = form(settings);
  sent.append("level_from", "1000");
  sent.append("level_increment", "200");
  expect(await actions.updateSettings("a", { input }, sent)).toMatchObject({
    saved: true,
    input: { levels: [{ from: "1000", increment: "200" }] },
  });
  expect(calls.writes).toMatchObject([
    ["update", { increment: 100, higher_from: [1000], higher_increments: [200] }],
  ]);
});

test("refused settings keep what was typed and write nothing", async () => {
  const typed = { ...settings, budget: "-1" };
  const state = await actions.createAuction({ input }, form(typed));
  expect(state.input.budget).toBe("-1");
  expect(state.errors?.budget).toBeTruthy();
  expect(calls.writes).toEqual([]);
});

test("after Start only the name is sent", async () => {
  calls.result = { data: [{ id: "a" }] };
  const state = await actions.renameAuction(
    "a",
    { input },
    form({ name: "New name" }),
  );
  expect(calls.writes).toEqual([["update", { name: "New name" }]]);
  expect(state).toMatchObject({ saved: true, input: { budget: "10000" } });
});

test("a refusal from the database is explained", async () => {
  calls.result = { error: { code: "P0001", message: "SETUP_LOCKED" } };
  const state = await actions.updateSettings("a", { input }, form(settings));
  expect(state.error).toBe("This cannot change after the auction starts.");
});

const save = (values: Record<string, string>) =>
  actions.updateTeam("a", "t", { name: "", managerId: "" }, form(values));

test.each([
  ["m1", "m1"],
  ["", null],
])("choosing manager %j saves %j", async (managerId, manager_id) => {
  calls.result = { data: [{ id: "t" }] };
  expect(await save({ name: "Team A", managerId })).toMatchObject({
    saved: true,
    managerId,
  });
  expect(calls.writes).toEqual([["update", { name: "Team A", manager_id }]]);
});

test("a manager who already has a team is refused, and the choice is kept", async () => {
  calls.result = { error: { code: "23505", message: "teams_one_per_manager" } };
  expect(await save({ name: "Team A", managerId: "m1" })).toEqual({
    name: "Team A",
    managerId: "m1",
    error: "This manager already has a team in this auction.",
  });
});

test("saving something that was deleted says so", async () => {
  calls.result = { data: [] };
  const state = await save({ name: "X" });
  expect(state.error).toMatch(/no longer exists/);
});

test("a blank team name is refused", async () => {
  const state = await actions.addTeam("a", { name: "" }, form({ name: "  " }));
  expect(state.error).toBe("Enter a team name.");
  expect(calls.writes).toEqual([]);
});
