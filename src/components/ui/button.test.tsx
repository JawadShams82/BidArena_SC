// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { Button } from "./button";

afterEach(cleanup);

test("works with Enter and Space", async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Save</Button>);

  await userEvent.tab();
  expect(document.activeElement).toBe(screen.getByRole("button"));
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard(" ");

  expect(onClick).toHaveBeenCalledTimes(2);
});

test("when disabled, can be reached, says why and does nothing", async () => {
  const onClick = vi.fn();
  render(
    <Button onClick={onClick} disabledReason="The auction is paused">
      Save
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Save" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.click(button);

  expect(document.activeElement).toBe(button);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(
    document.getElementById(button.getAttribute("aria-describedby") ?? "")
      ?.textContent,
  ).toBe("The auction is paused");
  expect(onClick).not.toHaveBeenCalled();
});

test("while sending, shows it and ignores more presses", async () => {
  const onClick = vi.fn();
  render(
    <Button onClick={onClick} pending>
      Save
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Sending…" });

  await userEvent.click(button);

  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(onClick).not.toHaveBeenCalled();
});

test.each([
  ["ready", {}, 1],
  ["sending", { pending: true }, 0],
  ["disabled", { disabledReason: "Not yet" }, 0],
])("a %s submit button sends the form only when ready", async (_state, props, times) => {
  const onSubmit = vi.fn((event: { preventDefault: () => void }) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit" {...props}>
        Save
      </Button>
    </form>,
  );

  await userEvent.click(screen.getByRole("button"));

  expect(onSubmit).toHaveBeenCalledTimes(times);
});
