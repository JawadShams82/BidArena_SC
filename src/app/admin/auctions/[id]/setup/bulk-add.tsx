"use client";

import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/form-field";
import { errorMessage } from "@/lib/auction/error-messages";
import { points } from "@/lib/auction/format";
import { pasteColumns, readPastedPlayers } from "@/lib/players/paste";
import { addPlayers } from "./player-actions";
import type { Player } from "./players";

type BulkAddProps = {
  auctionId: string;
  players: Player[];
  lowestBasePrice: number;
};

const count = (players: number) => (players === 1 ? "1 player" : `${players} players`);

/** Adds a list copied from a spreadsheet, after showing what was understood. */
export function BulkAdd({ auctionId, players, lowestBasePrice }: BulkAddProps) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<{ error?: string; added?: number }>({});
  const [pending, startAdding] = useTransition();
  const rows = useMemo(
    () => readPastedPlayers(text, lowestBasePrice, players),
    [text, lowestBasePrice, players],
  );
  const wrong = rows.filter((row) => row.problem);

  function add() {
    startAdding(async () => {
      const answer = await addPlayers(auctionId, text).catch(() => ({
        error: errorMessage(undefined),
        added: undefined,
      }));
      setResult(answer);
      if (answer.added) setText("");
    });
  }

  return (
    <details className="rounded-control border border-border p-3">
      <summary className="flex min-h-11 cursor-pointer items-center text-violet underline">
        Add many players from a spreadsheet
      </summary>
      <div className="flex flex-col gap-4">
        <TextAreaField
          label="Rows copied from your spreadsheet"
          help={`Columns in this order: ${pasteColumns.join(", ")}. A number column before the name is fine. Position and type can be empty.`}
          rows={6}
          wrap="off"
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setResult({});
          }}
        />
        {/* Always present, so screen readers notice when the text changes. */}
        <p role="status" className="empty:sr-only">
          {result.added
            ? `${count(result.added)} added.`
            : rows.length > 0 &&
              (wrong.length > 0
                ? `${count(rows.length)} found, ${wrong.length} with a problem. Nothing is added until every row is right.`
                : `${count(rows.length)} found. Check them, then add them.`)}
        </p>
        {wrong.length > 0 && (
          <ul className="flex max-h-60 list-disc flex-col gap-1 overflow-y-auto pl-6 text-danger" tabIndex={0} aria-label="Problems">
            {wrong.map((row) => (
              <li key={row.line} className="wrap-anywhere">
                Row {row.line}
                {row.name && `, ${row.name}`}: {row.problem}
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <>
            <div
              role="region"
              aria-label="Preview"
              tabIndex={0}
              className="max-h-80 overflow-auto rounded-control border border-border"
            >
              <table className="type-label w-full text-left">
                <thead>
                  <tr className="border-b border-border text-text-muted">
                    {pasteColumns.map((column) => (
                      <th key={column} scope="col" className="px-3 py-2">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.line} className="border-b border-border">
                      <td className="px-3 py-2">{row.name}</td>
                      <td className="px-3 py-2">{row.position}</td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {Number.isNaN(row.basePrice) ? "" : points(row.basePrice)}
                      </td>
                      <td className="px-3 py-2">{row.department}</td>
                      <td className="px-3 py-2">{row.playerType}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button
              className="self-start"
              disabledReason={
                wrong.length > 0 ? "Correct the rows above first." : undefined
              }
              pending={pending}
              pendingLabel="Adding…"
              onClick={add}
            >
              Add {count(rows.length)}
            </Button>
          </>
        )}
        {result.error && !pending && (
          <p role="alert" className="type-label text-danger">
            Error: {result.error}
          </p>
        )}
      </div>
    </details>
  );
}
