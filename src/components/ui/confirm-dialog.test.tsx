// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { ConfirmDialog } from "./confirm-dialog";

afterEach(cleanup);

function setup(props: { open?: boolean; pending?: boolean } = {}) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const dialog = (open: boolean) => (
    <ConfirmDialog
      open={open}
      pending={props.pending}
      title="End the auction?"
      confirmLabel="End auction"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      No more players can be sold.
    </ConfirmDialog>
  );
  const view = render(dialog(props.open ?? true));
  return { onConfirm, onCancel, show: (open: boolean) => view.rerender(dialog(open)) };
}

const element = () => document.querySelector("dialog") as HTMLDialogElement;

test("opens and closes when told to", () => {
  const { show, onCancel } = setup({ open: false });
  expect(element().open).toBe(false);
  show(true);
  expect(element().open).toBe(true);
  show(false);
  expect(element().open).toBe(false);
  expect(onCancel).not.toHaveBeenCalled();
});

test("is named by its title and described by its text", () => {
  setup();
  const text = (name: string) =>
    document.getElementById(element().getAttribute(name) ?? "")?.textContent;
  expect(text("aria-labelledby")).toBe("End the auction?");
  expect(text("aria-describedby")).toBe("No more players can be sold.");
});

test("each button does its own job", async () => {
  const { onConfirm, onCancel } = setup();
  await userEvent.click(screen.getByText("End auction"));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
  await userEvent.click(screen.getByText("Cancel"));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test("Escape cancels", () => {
  const { onCancel } = setup();
  fireEvent(element(), new Event("cancel", { cancelable: true }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});

test("while sending, it cannot be confirmed again or cancelled", async () => {
  const { onConfirm, onCancel } = setup({ pending: true });
  await userEvent.click(screen.getByText("Sending…"));
  await userEvent.click(screen.getByText("Cancel"));
  fireEvent(element(), new Event("cancel", { cancelable: true }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onCancel).not.toHaveBeenCalled();
});
