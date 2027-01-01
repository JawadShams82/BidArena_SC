import { points } from "@/lib/auction/format";
import { parsePositive } from "@/lib/auction/settings";

/** The order of the columns to copy. A number column before them is skipped. */
export const pasteColumns = ["Name", "Position", "Base price", "Department", "Type"];

export type PastedPlayer = {
  /** Which line of the pasted text, counted from 1. */
  line: number;
  name: string;
  position: string;
  basePrice: number;
  department: string;
  playerType: string;
  /** Why this row cannot be added, in words. */
  problem?: string;
};

type Known = { name: string; department: string };

const key = ({ name, department }: Known) =>
  `${name}\t${department}`.toLowerCase().replaceAll(" ", "");

/**
 * Reads rows copied from a spreadsheet, which arrive as lines with tabs between
 * the cells. Players who are already in the auction, or twice in the text, are
 * refused, so that pasting the same list again cannot double it.
 */
export function readPastedPlayers(
  text: string,
  lowestBasePrice: number,
  known: Known[],
): PastedPlayer[] {
  const seen = new Set(known.map(key));
  const players: PastedPlayer[] = [];

  text.split(/\r\n|\r|\n/).forEach((row, index) => {
    const cells = row.split("\t").map((cell) => cell.trim().replace(/\s+/g, " "));
    if (/^\d+$/.test(cells[0])) cells.shift();
    const isHeading = cells.some((cell) => /^base price\b/i.test(cell));
    if (isHeading || cells.every((cell) => !cell)) return;

    const [name = "", position = "", price = "", department = "", type = ""] = cells;
    const { value, error } = parsePositive(price);
    const player = {
      line: index + 1,
      name,
      position,
      basePrice: value,
      department,
      // "platinum" and "Platinum" are the same group.
      playerType: type.charAt(0).toUpperCase() + type.slice(1),
    };

    let problem: string | undefined;
    if (!name) problem = "The name is missing.";
    else if (error) problem = `The base price is "${price}". ${error}`;
    else if (value < lowestBasePrice)
      problem = `The base price is below the auction's lowest, ${points(lowestBasePrice)}.`;
    else if (!department) problem = "The department is missing.";
    else if (seen.has(key(player)))
      problem = "This name and department are already in the list.";
    seen.add(key(player));
    players.push({ ...player, problem });
  });
  return players;
}
