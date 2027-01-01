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

test("an unknown sport is refused", () => {
  expect(errorsFor({ sport: "tennis" })).toEqual({ sport: "Choose a sport." });
});

test("an empty form gets an error on every field", () => {
  const result = parseSettings(readInput(new FormData()));
  expect(Object.keys(result.errors ?? {})).toHaveLength(7);
});
