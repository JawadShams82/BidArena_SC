import { expect, test } from "vitest";
import { readPastedPlayers } from "./paste";

const read = (text: string, known: { name: string; department: string }[] = []) =>
  readPastedPlayers(text, 150, known);
const problem = (text: string) => read(text)[0].problem;

test("rows are read with or without a number column, and tidied", () => {
  const expected = {
    line: 1,
    name: "Test Player",
    position: "RM/LM",
    basePrice: 1500,
    department: "EEE",
    playerType: "Platinum",
    problem: undefined,
  };
  expect(read(" Test  Player \tRM/LM\t1,500\tEEE\tplatinum")).toEqual([expected]);
  expect(read("7\tTest Player\tRM/LM\t1500\tEEE\tPlatinum")).toEqual([expected]);
});

test("headings are skipped wherever they are, and so are empty rows", () => {
  const heading = "Player Sl No:\tPlayer Name\tPosition\tBase Price\tDept.\tPlayer Type";
  const text = `${heading}\r\n1\tOne\tGK\t150\tEEE\tGold\r\n\t\t\t\t\t\r\n2\tTwo\tGK\t150\tEEE\tGold\r\n${heading}\r\n`;
  expect(read(text).map(({ line, name }) => [line, name])).toEqual([[2, "One"], [4, "Two"]]);
  expect(read(" \n")).toEqual([]);
});

test("position and type can be empty", () => {
  expect(read("One\t\t150\tEEE")[0]).toMatchObject({ position: "", playerType: "" });
  expect(problem("One\t\t150\tEEE")).toBeUndefined();
});

test.each([
  ["\tGK\t150\tEEE\tGold", /name is missing/],
  ["One\tGK\t150\t\tGold", /department is missing/],
  ["One\tGK\t\tEEE\tGold", /whole number above 0/],
  ["One\tGK\tEEE\t150\tGold", /base price is "EEE"/],
  ["One\tGK\t149\tEEE\tGold", /below the auction's lowest, 150 pts/],
  ["Just a name", /base price is ""/],
])("%j is refused", (text, reason) => {
  expect(problem(text)).toMatch(reason);
});

test("the same player twice is refused, but a shared name is not", () => {
  const text = "Same Name\t\t150\tEEE\nsame name\t\t200\teee\nSame Name\t\t150\tCSE";
  expect(read(text).map((row) => Boolean(row.problem))).toEqual([false, true, false]);
  expect(
    read("One\t\t150\tEEE", [{ name: "ONE ", department: "EEE" }])[0].problem,
  ).toMatch(/already in the list/);
});
