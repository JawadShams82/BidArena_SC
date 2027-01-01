// @vitest-environment happy-dom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Managers } from "./managers";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function fillAndCreate() {
  await userEvent.type(screen.getByLabelText("New manager's name"), "Test Person");
  await userEvent.type(screen.getByLabelText("Email"), "person@example.test");
  await userEvent.type(screen.getByLabelText("Temporary password"), "made-up-pass");
  await userEvent.click(screen.getByRole("button", { name: "Create manager" }));
}

test("creating a manager sends the details and updates the page", async () => {
  fetchMock.mockResolvedValue(Response.json({ id: "u1" }, { status: 201 }));
  render(<Managers managers={[]} />);
  await fillAndCreate();

  expect(await screen.findByText("Saved")).toBeTruthy();
  const [path, options] = fetchMock.mock.calls[0];
  expect(path).toBe("/api/admin/managers");
  expect(JSON.parse(options.body)).toEqual({
    displayName: "Test Person",
    email: "person@example.test",
    password: "made-up-pass",
  });
  expect(refresh).toHaveBeenCalled();
});

test("a refusal is shown beside its field, and the name and email are kept", async () => {
  fetchMock.mockResolvedValue(
    Response.json({ errors: { email: "EMAIL_TAKEN" } }, { status: 422 }),
  );
  render(<Managers managers={[]} />);
  await fillAndCreate();

  expect((await screen.findByRole("alert")).textContent).toBe(
    "Error: An account with this email already exists.",
  );
  const email = screen.getByLabelText<HTMLInputElement>("Email");
  expect(email.getAttribute("aria-invalid")).toBe("true");
  await waitFor(() => expect(email.value).toBe("person@example.test"));
  expect(refresh).not.toHaveBeenCalled();
});

test.each([
  ["no connection", () => Promise.reject(new TypeError("offline"))],
  ["a broken answer", () => Promise.resolve(new Response("<html>", { status: 500 }))],
])("%s gives a plain message", async (_what, answer) => {
  fetchMock.mockImplementation(answer);
  render(<Managers managers={[]} />);
  await fillAndCreate();
  expect((await screen.findByRole("alert")).textContent).toMatch(
    /Something went wrong/,
  );
});

test("a reset goes to that manager only", async () => {
  fetchMock.mockResolvedValue(Response.json({}));
  render(
    <Managers
      managers={[
        { id: "m1", display_name: "One" },
        { id: "m2", display_name: "Two" },
      ]}
    />,
  );
  await userEvent.click(screen.getByText("for Two", { exact: false }));
  await userEvent.type(screen.getAllByLabelText("New password")[1], "new-pass-1");
  await userEvent.click(
    screen.getAllByRole("button", { name: "Save new password", hidden: true })[1],
  );
  expect(await screen.findByText("Saved")).toBeTruthy();
  expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([
    "/api/admin/managers/m2/password",
  ]);
});
