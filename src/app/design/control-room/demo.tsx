"use client";

import { ControlRoomView } from "@/components/auction/control-room";
import { ScenarioPicker } from "../scenario-picker";
import { adminScenarios, samplePlayers, stoppedClock } from "../scenarios";

/** Nothing is sent here. Every action is refused, to show what that looks like. */
async function refuse() {
  await new Promise((done) => setTimeout(done, 1000));
  return { message: "This is a review page, so nothing happens." };
}

export function ControlRoomDemo() {
  return (
    <ScenarioPicker scenarios={adminScenarios}>
      {(state, connection) => (
        <ControlRoomView
          auction={{ id: "sample", name: "Example Football Auction" }}
          players={samplePlayers}
          state={state}
          connection={connection}
          clock={stoppedClock}
          send={refuse}
        />
      )}
    </ScenarioPicker>
  );
}
