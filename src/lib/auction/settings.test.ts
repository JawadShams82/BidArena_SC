import { expect, test } from "vitest";
import { parseSettings, readInput, type SettingsInput } from "./settings";

const good: SettingsInput = {
  name: "Spring Cup",
  sport: "football",
  budget: "10,000",
  min_squad: "5",
  max_squad: "8",
  min_base_price: "500",
  increment: "100",
  levels: [],
};
const errorsFor = (change: Partial<SettingsInput>) =>
  parseSettings({ ...good, ...change }).errors;

test("good settings become whole numbers", () => {
  expect(parseSettings(good)).toEqual({
    settings: {
      name: "Spring Cup",
      sport: "football",
      budget: 10000,
      min_squad: 5,
      max_squad: 8,
      min_base_price: 500,
      increment: 100,
      higher_from: [],
      higher_increments: [],
    },
  });
});

test.each(["", "0", "-5", "1.5", "1e3", "ten", "৫০০", " "])(
  "a budget of %j is refused",
  (budget) => {
    expect(errorsFor({ budget })).toEqual({
      budget: "Enter a whole number above 0.",
    });
  },
);

test("a number too large for the database is refused", () => {
  expect(errorsFor({ budget: "999999999" })).toBeUndefined();
  expect(errorsFor({ budget: "1000000000" })?.budget).toMatch(/below/);
});

test("the maximum squad can equal the minimum but not be smaller", () => {
  expect(errorsFor({ min_squad: "8" })).toBeUndefined();
  expect(Object.keys(errorsFor({ min_squad: "9" }) ?? {})).toEqual(["max_squad"]);
});

const levels = (...rows: [string, string][]) => ({
  levels: rows.map(([from, increment]) => ({ from, increment })),
});

test("higher increments become two lists", () => {
  const input = { ...good, ...levels(["1,000", "200"], ["2000", "500"]) };
  expect(parseSettings(input)).toMatchObject({
    settings: { higher_from: [1000, 2000], higher_increments: [200, 500] },
  });
});

test("each level starts above the one before it, and the first above the lowest price", () => {
  expect(errorsFor(levels(["501", "1"]))).toBeUndefined();
  expect(errorsFor(levels(["500", "1"]))).toEqual({
    levels: [{ from: "Enter a number above 500." }],
  });
  expect(errorsFor(levels(["2000", "1"], ["2000", "1"], ["1000", "1"], ["2001", "1"]))).toEqual({
    levels: [
      {},
      { from: "Enter a number above 2,000." },
      { from: "Enter a number above 2,000." },
      {},
    ],
  });
});

test("an empty level gets an error on both fields", () => {
  const message = "Enter a whole number above 0.";
  expect(errorsFor(levels(["", ""]))).toEqual({
    levels: [{ from: message, increment: message }],
  });
  expect(errorsFor(levels(["600", "0"]))).toEqual({ levels: [{ increment: message }] });
});

test("an unknown sport is refused", () => {
  expect(errorsFor({ sport: "tennis" })).toEqual({ sport: "Choose a sport." });
});

test("an empty form gets an error on every field", () => {
  const result = parseSettings(readInput(new FormData()));
  expect(Object.keys(result.errors ?? {})).toHaveLength(7);
});
