// @vitest-environment happy-dom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { parseSettings, readInput, type SettingsInput } from "@/lib/auction/settings";
import type { SettingsState } from "./actions";
import { SettingsForm } from "./settings-form";

afterEach(cleanup);

const initial: SettingsInput = {
  name: "Spring Cup",
  sport: "football",
  budget: "6000",
  min_squad: "10",
  max_squad: "12",
  min_base_price: "20",
  increment: "5",
  levels: [
    { from: "50", increment: "10" },
    { from: "150", increment: "30" },
  ],
};

function show(started = false) {
  // Answers like the real action, without a database.
  const action = vi.fn(async (_: SettingsState, form: FormData): Promise<SettingsState> => {
    const input = readInput(form);
    const { errors } = parseSettings(input);
    return errors ? { input, errors } : { input, saved: true };
  });
  render(
    <SettingsForm action={action} initial={initial} submitLabel="Save" started={started} />,
  );
  return action;
}
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const level = (number: number) =>
  within(screen.getByRole("group", { name: `Level ${number}` }));
const from = (number: number) =>
  level(number).getByLabelText<HTMLInputElement>("From a bid of (pts)");
const increment = (number: number) =>
  level(number).getByLabelText<HTMLInputElement>("Increment (pts)");

test("levels can be added and removed, and are sent in order", async () => {
  const action = show();
  await press("Add level");
  await userEvent.type(from(3), "350");
  await userEvent.type(increment(3), "50");
  await press("Remove level 1");
  expect(document.activeElement?.textContent).toBe("Add level");
  await press("Save");
  expect(await screen.findByText("Saved")).toBeTruthy();
  const { levels } = readInput(action.mock.calls[0][1]);
  expect(levels).toEqual([
    { from: "150", increment: "30" },
    { from: "350", increment: "50" },
  ]);
  // Nothing typed is lost after saving.
  expect([from(1).value, from(2).value]).toEqual(["150", "350"]);
});

test("a wrong level is explained at its own field and keeps what was typed", async () => {
  show();
  await userEvent.clear(from(2));
  await userEvent.type(from(2), "50");
  await press("Save");
  expect(await level(2).findByText("Error: Enter a number above 50.")).toBeTruthy();
  expect(from(2).value).toBe("50");
  // Removing the level before it does not move the message to another one.
  await press("Remove level 1");
  expect(from(1).value).toBe("50");
  expect(level(1).getByText(/Enter a number above 50/)).toBeTruthy();
});

test("after Start the levels are shown but cannot be edited", () => {
  show(true);
  expect(screen.getByText("From a bid of 50 pts: 10 pts")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add level" })).toBeNull();
  expect(screen.queryByLabelText("From a bid of (pts)")).toBeNull();
});
