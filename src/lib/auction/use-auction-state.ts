"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/browser";
import { createClock, type Clock } from "./clock";
import { followAuction, type Connection } from "./follow-auction";
import type { AuctionState } from "./state";

/**
 * The live state of an auction, for every auction screen. Use it once per page
 * and pass the result down, because each use opens its own subscription.
 * `initial` is what the server read, or null if it found nothing to show.
 */
export function useAuctionState(auctionId: string, initial: AuctionState | null) {
  const [state, setState] = useState(initial);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [clock] = useState(createClock);

  useEffect(
    () =>
      followAuction({
        supabase: createClient(),
        auctionId,
        clock,
        onState: setState,
        onConnection: setConnection,
      }),
    [auctionId, clock],
  );

  return { state, connection, clock };
}

const tick = 100;

function everyTick(onTick: () => void) {
  const timer = setInterval(onTick, tick);
  return () => clearInterval(timer);
}

/**
 * The database's time, for timeLeft(). Redraws the component ten times a second,
 * so use it only in the small ones that show or depend on the time.
 */
export function useServerTime(clock: Clock, state: AuctionState) {
  const now = useSyncExternalStore(
    everyTick,
    () => {
      const time = clock.now();
      return time === null ? null : Math.floor(time / tick) * tick;
    },
    () => null,
  );
  return now ?? Date.parse(state.server_now);
}
