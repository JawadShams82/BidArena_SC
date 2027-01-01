/**
 * Tells the database's time on a device whose own clock may be wrong (R5).
 *
 * It never reads the device's date. It counts from page load (performance.now),
 * which does not jump when someone changes the clock, and learns from each answer
 * how far that count is from the database's time.
 */
export type Clock = ReturnType<typeof createClock>;

export function createClock() {
  let offset: number | null = null;
  let uncertainty = Infinity;

  return {
    /** The database's time in milliseconds, or null before the first answer. */
    now: () => (offset === null ? null : performance.now() + offset),

    /** `sent` and `received` are performance.now() around the request. */
    learn(serverNow: string, sent: number, received: number) {
      const server = Date.parse(serverNow);
      // The database read its clock at some moment between the two.
      const lowest = server - received;
      const highest = server - sent;
      const roundTrip = received - sent;

      // A quick answer is the more exact one, so a slow answer does not replace
      // it, unless it proves it wrong. That happens after a device has slept.
      const wrong = offset === null || offset < lowest || offset > highest;
      if (wrong || roundTrip <= uncertainty) {
        offset = (lowest + highest) / 2;
        uncertainty = roundTrip;
      }
    },
  };
}
