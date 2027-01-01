"use client";

import { LiveRoomView } from "@/components/auction/live-room";
import { ScenarioPicker } from "../scenario-picker";
import { scenarios, stoppedClock } from "../scenarios";

export function LiveRoomDemo() {
  return (
    <ScenarioPicker scenarios={scenarios}>
      {(state, connection) => (
        <LiveRoomView state={state} connection={connection} clock={stoppedClock} />
      )}
    </ScenarioPicker>
  );
}
