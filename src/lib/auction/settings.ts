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
/** What the person typed, kept so that a refused form does not lose it. */
export type SettingsInput = Record<SettingsField, string>;
export type FieldErrors = Partial<Record<SettingsField, string>>;

export type Settings = { name: string; sport: Enums<"sport"> } & Record<
  (typeof numberFields)[number],
  number
>;

export function readInput(form: FormData): SettingsInput {
  const text = (field: SettingsField) => String(form.get(field) ?? "").trim();
  return {
    name: text("name"),
    sport: text("sport"),
    budget: text("budget"),
    min_squad: text("min_squad"),
    max_squad: text("max_squad"),
    min_base_price: text("min_base_price"),
    increment: text("increment"),
  };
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
    // "10,000" is how the app itself writes points.
    const digits = input[field].replaceAll(",", "");
    numbers[field] = Number(digits);
    if (!/^\d+$/.test(digits) || numbers[field] < 1)
      errors[field] = "Enter a whole number above 0.";
    else if (numbers[field] > 999_999_999)
      errors[field] = "Enter a number below 1,000,000,000.";
  }
  if (!errors.min_squad && !errors.max_squad && numbers.max_squad < numbers.min_squad)
    errors.max_squad = "This cannot be smaller than the minimum squad.";

  if (!input.name) errors.name = "Enter a name.";
  const sport = sports.find((option) => option === input.sport);
  if (!sport) errors.sport = "Choose a sport.";

  if (!sport || Object.keys(errors).length > 0) return { errors };
  return { settings: { name: input.name, sport, ...numbers } };
}
