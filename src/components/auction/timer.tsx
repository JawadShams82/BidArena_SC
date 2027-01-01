import type { Clock } from "@/lib/auction/clock";
import { timeLeft, type AuctionState, type Lot } from "@/lib/auction/state";
import { useServerTime } from "@/lib/auction/use-auction-state";

/** R24: a lot starts at 30 seconds, so that is a full bar. */
const fullBar = 30_000;

type TimerProps = { state: AuctionState; lot: Lot; clock: Clock };

export function Timer({ state, lot, clock }: TimerProps) {
  const left = timeLeft(lot, useServerTime(clock, state));
  const seconds = Math.ceil(left / 1000);
  const paused = state.auction.status === "paused";
  const closed = left === 0;
  const urgent = !paused && !closed && seconds <= 5;
  const secondsLeft = `${seconds} ${seconds === 1 ? "second" : "seconds"} left`;

  return (
    <div>
      <div
        role="timer"
        className={`flex items-center justify-between gap-3 md:block ${urgent ? "text-danger" : ""}`}
      >
        {paused ? (
          <>
            <p className="type-label text-text-muted">
              {closed ? "Bidding closed" : secondsLeft}
            </p>
            <p className="type-h1">Paused</p>
          </>
        ) : closed ? (
          <>
            <p className="type-label text-text-muted">Waiting for the result</p>
            <p className="type-h1">Bidding closed</p>
          </>
        ) : (
          <>
            <p className="type-label text-text-muted">Seconds left</p>
            <p className={`type-display ${urgent ? "animate-last-seconds" : ""}`}>
              {seconds}
            </p>
          </>
        )}
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 1"
        preserveAspectRatio="none"
        className="mt-3 h-2 w-full rounded-pill bg-surface-raised"
      >
        <rect
          width={Math.min(100, (left / fullBar) * 100)}
          height="1"
          className={urgent ? "fill-danger" : "fill-violet"}
        />
      </svg>
      {/* Read out at 10 and 5 seconds and at the end, not every second. */}
      <p role="status" className="sr-only">
        {paused || seconds > 10
          ? ""
          : closed
            ? "Bidding closed"
            : `${seconds > 5 ? 10 : 5} seconds left`}
      </p>
    </div>
  );
}
