"use client";

import { useState } from "react";
import { LiveRoomView } from "@/components/auction/live-room";
import { SelectField } from "@/components/ui/form-field";
import { scenarios, stoppedClock, type Scenario } from "./scenarios";

export function LiveRoomDemo() {
  const [scenario, setScenario] = useState<Scenario>("Bidding");
  const [lost, setLost] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-end gap-4 border-b border-border bg-surface p-4">
        <SelectField
          label="State to show"
          value={scenario}
          onChange={(event) => setScenario(event.target.value as Scenario)}
        >
          {Object.keys(scenarios).map((name) => (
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
      <LiveRoomView
        state={scenarios[scenario]}
        connection={lost ? "reconnecting" : "connected"}
        clock={stoppedClock}
      />
    </>
  );
}
