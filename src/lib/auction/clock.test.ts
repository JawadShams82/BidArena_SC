import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createClock } from "./clock";
import { timeLeft } from "./state";

const serverStart = Date.parse("2027-01-16T10:00:00Z");

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

/** The database's real time in this test, and a request that takes a while. */
const server = () => serverStart + performance.now();
async function ask(clock: ReturnType<typeof createClock>, there = 0, back = there) {
  const sent = performance.now();
  await vi.advanceTimersByTimeAsync(there);
  const answer = new Date(server()).toISOString();
  await vi.advanceTimersByTimeAsync(back);
  clock.learn(answer, sent, performance.now());
}
const error = (clock: ReturnType<typeof createClock>) =>
  Math.abs(clock.now()! - server());

test("there is no time before the first answer", () => {
  expect(createClock().now()).toBeNull();
});

test.each(["2027-01-16T13:00:00Z", "2027-01-16T07:00:00Z", "1999-01-01T00:00:00Z"])(
  "a device set to %s still gives the right countdown",
  async (deviceTime) => {
    vi.setSystemTime(new Date(deviceTime));
    const clock = createClock();
    await ask(clock, 50);
    const lot = {
      ends_at: new Date(server() + 30_000).toISOString(),
      remaining_ms: null,
    };
    expect(timeLeft(lot, clock.now()!)).toBe(30_000);

    // Someone changes the device's clock during the countdown.
    vi.setSystemTime(new Date("2031-05-05T05:05:05Z"));
    await vi.advanceTimersByTimeAsync(12_000);
    expect(timeLeft(lot, clock.now()!)).toBe(18_000);
  },
);

test("an uneven connection is wrong by at most half the round trip", async () => {
  const clock = createClock();
  await ask(clock, 0, 800);
  expect(error(clock)).toBe(400);
});

test("a slow answer does not replace a quick one", async () => {
  const clock = createClock();
  await ask(clock, 20);
  await ask(clock, 0, 4000);
  expect(error(clock)).toBe(0);
});

test("a quicker answer improves the time", async () => {
  const clock = createClock();
  await ask(clock, 0, 800);
  await ask(clock, 20);
  expect(error(clock)).toBe(0);
});

test("after the device slept, even a slower answer corrects the time", async () => {
  const clock = createClock();
  await ask(clock, 20);
  // The count stood still for a minute while the database's time went on.
  const sent = performance.now();
  await vi.advanceTimersByTimeAsync(200);
  clock.learn(new Date(server() + 60_000).toISOString(), sent, performance.now());
  expect(Math.abs(clock.now()! - (server() + 60_000))).toBeLessThanOrEqual(100);
});

test.each([
  ["running", { ends_at: new Date(serverStart + 9000).toISOString(), remaining_ms: null }, 9000],
  ["over", { ends_at: new Date(serverStart - 9000).toISOString(), remaining_ms: null }, 0],
  ["paused", { ends_at: null, remaining_ms: 7000 }, 7000],
])("a %s lot has the right time left", (_what, lot, expected) => {
  expect(timeLeft(lot, serverStart)).toBe(expected);
});
