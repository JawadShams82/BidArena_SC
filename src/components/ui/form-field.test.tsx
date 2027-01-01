// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FormField, SelectField } from "./form-field";

afterEach(cleanup);

function description(input: HTMLElement) {
  return (input.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .filter(Boolean)
    .map((id) => document.getElementById(id)?.textContent);
}

test("the label names the input, and nothing else is announced", () => {
  render(<FormField label="Team name" />);
  const input = screen.getByLabelText("Team name");

  expect(description(input)).toEqual([]);
  expect(input.hasAttribute("aria-invalid")).toBe(false);
});

test("help and error are both linked to the input", () => {
  render(<FormField label="Price" help="A whole number" error="Too low" />);
  const input = screen.getByLabelText("Price");

  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(description(input)).toEqual(["Error: Too low", "A whole number"]);
  expect(screen.getByRole("alert").textContent).toBe("Error: Too low");
});

test("a disabled field says why", () => {
  render(
    <FormField label="Sport" help="Pick one" disabledReason="Already started" />,
  );
  const input = screen.getByLabelText<HTMLInputElement>("Sport");

  expect(input.disabled).toBe(true);
  expect(description(input)).toEqual(["Already started"]);
});

test("a list of choices has the same label, error and reason", () => {
  render(
    <SelectField label="Sport" error="Choose a sport" disabledReason="Locked">
      <option>Football</option>
    </SelectField>,
  );
  const select = screen.getByLabelText<HTMLSelectElement>("Sport");

  expect(select.disabled).toBe(true);
  expect(description(select)).toEqual(["Error: Choose a sport", "Locked"]);
});
