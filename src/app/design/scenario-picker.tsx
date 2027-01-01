import { useState, type ReactNode } from "react";
import { SelectField } from "@/components/ui/form-field";
import type { Connection } from "@/lib/auction/follow-auction";
import type { AuctionState } from "@/lib/auction/state";

type ScenarioPickerProps = {
  scenarios: Record<string, AuctionState>;
  children: (state: AuctionState, connection: Connection) => ReactNode;
};

/** Chooses which state of an auction screen to show on a review page. */
export function ScenarioPicker({ scenarios, children }: ScenarioPickerProps) {
  const names = Object.keys(scenarios);
  const [name, setName] = useState(names[0]);
  const [lost, setLost] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-end gap-4 border-b border-border bg-surface p-4">
        <SelectField
          label="State to show"
          value={name}
          onChange={(event) => setName(event.target.value)}
        >
          {names.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </SelectField>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5"
            checked={lost}
            onChange={(event) => setLost(event.target.checked)}
          />
          Connection lost
        </label>
      </div>
      {children(scenarios[name], lost ? "reconnecting" : "connected")}
    </>
  );
}
