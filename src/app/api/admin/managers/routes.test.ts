import { readdirSync, readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";

const world = vi.hoisted(() => ({
  profile: null as { role: string } | null,
  manager: null as { id: string } | null,
  profileError: null as { code: string } | null,
  filters: [] as unknown[],
  createAdminClient: vi.fn(),
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  updateUserById: vi.fn(),
  insert: vi.fn(),
}));

vi.mock("@/lib/auth/profile", () => ({ getProfile: async () => world.profile }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: world.createAdminClient,
}));

const { POST: createManager } = await import("./route");
const { POST: resetPassword } = await import("./[id]/password/route");

const account = {
  displayName: " Test Manager ",
  email: " manager@example.test ",
  password: "made-up-pass",
};
const request = (body: unknown) =>
  new Request("http://localhost/api", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
const create = (body: unknown = account) => createManager(request(body));
const reset = (body: unknown = { password: "made-up-pass" }) =>
  resetPassword(request(body), { params: Promise.resolve({ id: "m1" }) });

beforeEach(() => {
  vi.clearAllMocks();
  world.profile = { role: "admin" };
  world.manager = { id: "m1" };
  world.profileError = null;
  world.filters = [];
  world.createUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  world.updateUserById.mockResolvedValue({ error: null });
  world.insert.mockImplementation(async () => ({ error: world.profileError }));
  const query = {
    insert: world.insert,
    select: () => query,
    eq: (...filter: unknown[]) => {
      world.filters.push(filter);
      return query;
    },
    maybeSingle: async () => ({ data: world.manager, error: null }),
  };
  world.createAdminClient.mockReturnValue({
    auth: {
      admin: {
        createUser: world.createUser,
        deleteUser: world.deleteUser,
        updateUserById: world.updateUserById,
      },
    },
    from: () => query,
  });
});

test.each([
  ["a visitor", null, 401, "NOT_LOGGED_IN"],
  ["a manager", { role: "manager" }, 403, "FORBIDDEN"],
])("%s is refused by both routes", async (_who, profile, status, form) => {
  world.profile = profile;
  for (const response of [await create(), await reset()]) {
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ errors: { form } });
  }
  // The secret key was never touched.
  expect(world.createAdminClient).not.toHaveBeenCalled();
});

// Catches a new admin route that forgets the check.
test("every admin route starts by refusing non-admins", () => {
  const routes = readdirSync("src/app/api/admin", {
    recursive: true,
    encoding: "utf8",
  }).filter((file) => file.endsWith("route.ts"));
  expect(routes).toHaveLength(2);
  for (const route of routes) {
    const handlers = readFileSync(`src/app/api/admin/${route}`, "utf8")
      .split(/^export async function /m)
      .slice(1);
    expect(handlers.length).toBeGreaterThan(0);
    for (const handler of handlers)
      expect(handler.split("{\n")[1]).toMatch(
        /^ {2}const refused = await refuseUnlessAdmin\(\);\n {2}if \(refused\) return refused;/,
      );
  }
});

test("only the admin routes use the secret key", () => {
  const users = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
    .filter((file) =>
      /supabase\/admin"|SUPABASE_SECRET_KEY/.test(
        readFileSync(`src/${file}`, "utf8"),
      ),
    );
  expect(
    users.filter((file) => !file.startsWith("app/api/admin/")),
  ).toEqual(["lib/supabase/admin.ts"]);
});

test("a new account is always a manager, whatever the request says", async () => {
  const response = await create({ ...account, role: "admin" });
  expect(response.status).toBe(201);
  expect(world.createUser).toHaveBeenCalledWith({
    email: "manager@example.test",
    password: "made-up-pass",
    email_confirm: true,
  });
  expect(world.insert).toHaveBeenCalledWith({
    id: "u1",
    display_name: "Test Manager",
    role: "manager",
  });
});

test.each([
  ["nothing", {}, ["displayName", "email", "password"]],
  ["text that is not JSON", "hello", ["displayName", "email", "password"]],
  ["a bad email", { ...account, email: "manager" }, ["email"]],
  ["7 characters", { ...account, password: "1234567" }, ["password"]],
  ["73 characters", { ...account, password: "x".repeat(73) }, ["password"]],
  ["a list as a name", { ...account, displayName: ["x"] }, ["displayName"]],
])("%s is refused before any account is made", async (_what, body, fields) => {
  const response = await create(body);
  expect(response.status).toBe(400);
  expect(Object.keys((await response.json()).errors)).toEqual(fields);
  expect(world.createUser).not.toHaveBeenCalled();
});

test("an email that is taken is explained", async () => {
  world.createUser.mockResolvedValue({
    data: { user: null },
    error: { status: 422, code: "email_exists" },
  });
  const response = await create();
  expect(response.status).toBe(422);
  expect(await response.json()).toEqual({ errors: { email: "EMAIL_TAKEN" } });
});

test("an account whose role could not be saved is removed", async () => {
  world.profileError = { code: "XX000" };
  expect((await create()).status).toBe(500);
  expect(world.deleteUser).toHaveBeenCalledWith("u1");
});

test("a manager's password can be reset", async () => {
  expect((await reset()).status).toBe(200);
  expect(world.updateUserById).toHaveBeenCalledWith("m1", {
    password: "made-up-pass",
  });
});

test("only a manager's password can be reset", async () => {
  world.manager = null;
  expect((await reset()).status).toBe(404);
  expect(world.filters).toContainEqual(["role", "manager"]);
  expect(world.updateUserById).not.toHaveBeenCalled();
});

test("a short new password is refused", async () => {
  expect((await reset({ password: "short" })).status).toBe(400);
  expect(world.updateUserById).not.toHaveBeenCalled();
});
