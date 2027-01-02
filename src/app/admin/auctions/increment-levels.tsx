import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { points } from "@/lib/auction/format";
import type { LevelErrors, LevelInput } from "@/lib/auction/settings";

type IncrementLevelsProps = {
  /** What was saved or sent last. */
  sent: LevelInput[];
  /** What was wrong with each of those, in the same order. */
  errors?: LevelErrors[];
  started: boolean;
};

/** The increments for higher bids (R12), as part of the settings form. */
export function IncrementLevels({ sent, errors = [], started }: IncrementLevelsProps) {
  const [rows, setRows] = useState(() => sent.map((level, id) => ({ id, ...level })));
  const nextId = useRef(rows.length);
  const addButton = useRef<HTMLDivElement>(null);

  if (started)
    return (
      sent.length > 0 && (
        <section aria-labelledby="higher-increments">
          <h3 id="higher-increments" className="type-label">
            Higher increments
          </h3>
          <ul>
            {sent.map(({ from, increment }) => (
              <li key={from}>
                From a bid of {points(Number(from))}: {points(Number(increment))}
              </li>
            ))}
          </ul>
          <p className="type-label text-text-muted">
            Locked after the auction starts.
          </p>
        </section>
      )
    );

  const change = (id: number, values: Partial<LevelInput>) =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...values } : row)));
  // Rows may have moved or changed since they were sent. Two can also be the same.
  const errorsOf = (row: LevelInput, index: number) => {
    const isRow = (level?: LevelInput) =>
      level?.from === row.from.trim() && level.increment === row.increment.trim();
    return errors[isRow(sent[index]) ? index : sent.findIndex(isRow)];
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="type-label">Higher increments (optional)</legend>
      <p className="type-label text-text-muted">
        When the current bid reaches a level, each new bid adds that level&apos;s
        increment instead.
      </p>
      {rows.map((row, index) => (
        <div
          key={row.id}
          role="group"
          aria-label={`Level ${index + 1}`}
          className="flex flex-wrap items-start gap-3 rounded-control border border-border p-3"
        >
          <FormField
            label="From a bid of (pts)"
            name="level_from"
            inputMode="numeric"
            autoComplete="off"
            required
            value={row.from}
            error={errorsOf(row, index)?.from}
            onChange={(event) => change(row.id, { from: event.target.value })}
            className="min-w-40 flex-1"
          />
          <FormField
            label="Increment (pts)"
            name="level_increment"
            inputMode="numeric"
            autoComplete="off"
            required
            value={row.increment}
            error={errorsOf(row, index)?.increment}
            onChange={(event) => change(row.id, { increment: event.target.value })}
            className="min-w-40 flex-1"
          />
          <Button
            aria-label={`Remove level ${index + 1}`}
            className="mt-6" // beside the input, below the height of its label
            onClick={() => {
              setRows(rows.filter(({ id }) => id !== row.id));
              // The pressed button disappears, so keyboard users need a new place.
              addButton.current?.querySelector("button")?.focus();
            }}
          >
            Remove
          </Button>
        </div>
      ))}
      <div ref={addButton}>
        <Button
          onClick={() =>
            setRows([...rows, { id: nextId.current++, from: "", increment: "" }])
          }
        >
          Add level
        </Button>
      </div>
    </fieldset>
  );
}
