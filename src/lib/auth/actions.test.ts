import { beforeEach, expect, test, vi } from "vitest";

const supabase = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: supabase,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: supabase.maybeSingle }) }),
    }),
  }),
}));

const { logIn, logOut } = await import("./actions");

function form(email: string, password: string) {
  const data = new FormData();
  data.set("email", email);
  data.set("password", password);
  return data;
}
const submit = (email = "person@example.test", password = "made-up") =>
  logIn({ email: "" }, form(email, password));

beforeEach(() => {
  vi.clearAllMocks();
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: { id: "user-1" } },
    error: null,
  });
});

test.each([
  ["admin", "/admin"],
  ["manager", "/team"],
])("a logged-in %s goes to %s", async (role, path) => {
  supabase.maybeSingle.mockResolvedValue({ data: { role }, error: null });
  await expect(submit()).rejects.toThrow(`redirect ${path}`);
});

test("empty fields are refused without asking the login service", async () => {
  expect(await submit(" ", "")).toEqual({
    email: "",
    error: "Enter your email and password.",
  });
  expect(supabase.signInWithPassword).not.toHaveBeenCalled();
});

test("a wrong password keeps the email and does not say which part is wrong", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: "invalid_credentials" },
  });
  expect(await submit()).toEqual({
    email: "person@example.test",
    error: "The email or password is wrong.",
  });
});

test("an unknown error gives a plain message", async () => {
  supabase.signInWithPassword.mockResolvedValue({
    data: { user: null },
    error: { code: undefined },
  });
  expect((await submit()).error).toMatch(/^Something went wrong/);
});

test("an account without a role is logged out again", async () => {
  supabase.maybeSingle.mockResolvedValue({ data: null, error: null });
  expect((await submit()).error).toMatch(/not set up yet/);
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});

test("logging out affects this device only", async () => {
  await expect(logOut()).rejects.toThrow("redirect /login");
  expect(supabase.signOut).toHaveBeenCalledWith({ scope: "local" });
});
