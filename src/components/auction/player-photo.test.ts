import { expect, test } from "vitest";
import { initials } from "./player-photo";

test.each([
  ["Test Player", "TP"],
  ["  one two three ", "OT"],
  ["Single", "S"],
  ["", ""],
])("%j gives %j", (name, expected) => {
  expect(initials(name)).toBe(expected);
});
