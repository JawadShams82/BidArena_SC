import { beforeEach, expect, test, vi } from "vitest";

const session = vi.hoisted(() => ({
  userId: null as string | null,
  profile: null as { display_name: string; role: string } | null,
  error: null as { message: string } | null,
  askedFor: [] as unknown[],
}));

// The real redirect() also stops the page by throwing.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getClaims: async () => ({
        data: session.userId && { claims: { sub: session.userId } },
      }),
    },
    from: () => ({
      select: () => ({
        order: async () => ({ data: [], error: null }),
        in: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
        eq: (...filter: unknown[]) => {
          session.askedFor = filter;
          return {
            maybeSingle: async () => ({
              data: session.profile,
              error: session.error,
            }),
          };
        },
      }),
    }),
  }),
}));
vi.mock("@/components/app-header", () => ({ AppHeader: () => null }));

const { requireRole } = await import("./profile");
const { default: AdminPage } = await import("@/app/admin/page");
const { default: TeamPage } = await import("@/app/team/page");

function logInAs(role: string | null) {
  session.userId = "user-1";
  session.profile = role ? { display_name: "Test Person", role } : null;
}

beforeEach(() => {
  session.userId = null;
  session.profile = null;
  session.error = null;
});

test("a manager cannot open the admin page", async () => {
  logInAs("manager");
  await expect(AdminPage()).rejects.toThrow("redirect /team");
});

test("an admin cannot open the manager page", async () => {
  logInAs("admin");
  await expect(TeamPage()).rejects.toThrow("redirect /admin");
});

test("each role can open its own page", async () => {
  logInAs("admin");
  await expect(AdminPage()).resolves.toBeTruthy();
  logInAs("manager");
  await expect(TeamPage()).resolves.toBeTruthy();
});

test("a visitor is sent to the login page", async () => {
  await expect(AdminPage()).rejects.toThrow("redirect /login");
  await expect(TeamPage()).rejects.toThrow("redirect /login");
});

test("a login without a profile is sent to the login page", async () => {
  logInAs(null);
  await expect(AdminPage()).rejects.toThrow("redirect /login");
  await expect(TeamPage()).rejects.toThrow("redirect /login");
});

test("nobody gets in when the profile cannot be read", async () => {
  logInAs("admin");
  session.profile = null;
  session.error = { message: "database is down" };
  await expect(requireRole("admin")).rejects.toThrow("Could not read");
});

test("the role is looked up for the logged-in user", async () => {
  logInAs("admin");
  await requireRole("admin");
  expect(session.askedFor).toEqual(["id", "user-1"]);
});
