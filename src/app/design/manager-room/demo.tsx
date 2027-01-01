"use client";

import { ManagerRoomView } from "@/components/auction/manager-room";
import { errorMessage } from "@/lib/auction/error-messages";
import { ScenarioPicker } from "../scenario-picker";
import { managerScenarios, stoppedClock } from "../scenarios";

/** Nothing is sent here. Every bid is refused, to show what that looks like. */
async function refuse() {
  await new Promise((done) => setTimeout(done, 1000));
  return errorMessage("OUTBID");
}

export function ManagerRoomDemo() {
  return (
    <ScenarioPicker scenarios={managerScenarios}>
      {(state, connection) => (
        <ManagerRoomView
          state={state}
          connection={connection}
          clock={stoppedClock}
          sendBid={refuse}
        />
      )}
    </ScenarioPicker>
  );
}
