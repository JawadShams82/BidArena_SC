import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { errorMessage } from "./error-messages";

const fallback = errorMessage(undefined);

const codes = readdirSync("supabase/migrations").flatMap((file) =>
  [
    ...readFileSync(`supabase/migrations/${file}`, "utf8").matchAll(
      /raise exception '(\w+)'/g,
    ),
  ].map(([, code]) => code),
);

test.each([...new Set(codes)])("%s has its own message", (code) => {
  expect(errorMessage(code)).not.toBe(fallback);
});

test("the migrations contain codes to check", () => {
  expect(codes.length).toBeGreaterThan(0);
});

test.each(["SOMETHING_NEW", "toString", ""])(
  "an unknown code %j gives the general message",
  (code) => {
    expect(errorMessage(code)).toBe(fallback);
  },
);
