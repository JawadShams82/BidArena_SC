// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Card } from "./card";
import { StatusPill } from "./status-pill";

afterEach(cleanup);

test.each([
  ["draft", "Draft"],
  ["live", "Live"],
  ["paused", "Paused"],
  ["ended", "Ended"],
  ["reconnecting", "Reconnecting"],
] as const)("the %s pill always has text", (status, text) => {
  render(<StatusPill status={status} />);
  expect(screen.getByText(text)).toBeTruthy();
});

test("a card is named by its title", () => {
  render(<Card title="Teams">Two teams</Card>);
  expect(screen.getByRole("region", { name: "Teams" }).textContent).toContain(
    "Two teams",
  );
});
