import { Constants, type Enums } from "@/lib/supabase/database.types";

export const sports = Constants.public.Enums.sport;
export const sportLabel: Record<Enums<"sport">, string> = {
  football: "Football",
  cricket: "Cricket",
};

const numberFields = [
  "budget",
  "min_squad",
  "max_squad",
  "min_base_price",
  "increment",
] as const;

export type SettingsField = "name" | "sport" | (typeof numberFields)[number];
/** An increment for higher bids, from this bid until the next level (R12). */
export type LevelInput = { from: string; increment: string };
export type LevelErrors = Partial<LevelInput>;
/** What the person typed, kept so that a refused form does not lose it. */
export type SettingsInput = Record<SettingsField, string> & { levels: LevelInput[] };
export type FieldErrors = Partial<Record<SettingsField, string>> & {
  /** One for each level, in order. Empty for a level without a problem. */
  levels?: LevelErrors[];
};

export type Settings = { name: string; sport: Enums<"sport"> } & Record<
  (typeof numberFields)[number],
  number
> & { higher_from: number[]; higher_increments: number[] };

export function readInput(form: FormData): SettingsInput {
  const text = (field: SettingsField) => String(form.get(field) ?? "").trim();
  const increments = form.getAll("level_increment");
  return {
    name: text("name"),
    sport: text("sport"),
    budget: text("budget"),
    min_squad: text("min_squad"),
    max_squad: text("max_squad"),
    min_base_price: text("min_base_price"),
    increment: text("increment"),
    levels: form.getAll("level_from").map((from, index) => ({
      from: String(from).trim(),
      increment: String(increments[index] ?? "").trim(),
    })),
  };
}

/** Reads points or a count. All of them are whole numbers above 0 (R22). */
export function parsePositive(text: string) {
  // "10,000" is how the app itself writes points.
  const digits = text.trim().replaceAll(",", "");
  const value = Number(digits);
  if (!/^\d+$/.test(digits) || value < 1)
    return { value, error: "Enter a whole number above 0." };
  if (value > 999_999_999)
    return { value, error: "Enter a number below 1,000,000,000." };
  return { value };
}

/**
 * Turns the form into settings, or says what is wrong with each field. The
 * database has the same limits and the final word; this only explains them.
 */
export function parseSettings(
  input: SettingsInput,
): { settings: Settings; errors?: undefined } | { errors: FieldErrors } {
  const errors: FieldErrors = {};
  const numbers = {} as Record<(typeof numberFields)[number], number>;

  for (const field of numberFields) {
    const { value, error } = parsePositive(input[field]);
    numbers[field] = value;
    if (error) errors[field] = error;
  }
  if (!errors.min_squad && !errors.max_squad && numbers.max_squad < numbers.min_squad)
    errors.max_squad = "This cannot be smaller than the minimum squad.";

  const levels = parseLevels(input.levels, errors.min_base_price ? 0 : numbers.min_base_price);
  if (levels.errors) errors.levels = levels.errors;

  if (!input.name) errors.name = "Enter a name.";
  const sport = sports.find((option) => option === input.sport);
  if (!sport) errors.sport = "Choose a sport.";

  if (!sport || Object.keys(errors).length > 0) return { errors };
  return {
    settings: {
      name: input.name,
      sport,
      ...numbers,
      higher_from: levels.from,
      higher_increments: levels.increments,
    },
  };
}

/** Each level must start above the one before it, and the first above `lowest`. */
function parseLevels(input: LevelInput[], lowest: number) {
  const from: number[] = [];
  const increments: number[] = [];
  let previous = lowest;
  const errors = input.map((level) => {
    const start = parsePositive(level.from);
    const increment = parsePositive(level.increment);
    from.push(start.value);
    increments.push(increment.value);
    const found: LevelErrors = {};
    if (start.error) found.from = start.error;
    else if (start.value <= previous)
      found.from = `Enter a number above ${previous.toLocaleString("en")}.`;
    else previous = start.value;
    if (increment.error) found.increment = increment.error;
    return found;
  });
  const wrong = errors.some((found) => Object.keys(found).length > 0);
  return { from, increments, errors: wrong ? errors : undefined };
}
