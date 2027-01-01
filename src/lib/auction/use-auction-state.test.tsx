// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { timeLeft, type AuctionState } from "./state";

// A stand-in for Supabase: a database with a version, and one live connection.
const fake = vi.hoisted(() => ({
  version: 1,
  reachable: true,
  loads: 0,
  delay: 0,
  onChange: (() => {}) as (change: unknown) => void,
  onSystem: (() => {}) as (message: unknown) => void,
  onStatus: (() => {}) as (status: string) => void,
  names: [] as string[],
  removed: 0,
}));

const stateNow = () =>
  ({
    server_now: new Date(Date.parse("2027-01-16T10:00:00Z") + performance.now()).toISOString(),
    auction: { version: fake.version },
    lot: { ends_at: "2027-01-16T10:00:30Z", remaining_ms: null },
  }) as AuctionState;

vi.mock("@/lib/supabase/browser", () => {
  const channel = {
    on: (kind: string, _filter: unknown, handler: (data: unknown) => void) => {
      if (kind === "system") fake.onSystem = handler;
      else fake.onChange = handler;
      return channel;
    },
    subscribe: (handler: (status: string) => void) => {
      fake.onStatus = handler;
      return channel;
    },
  };
  const client = {
    channel: (name: string) => {
      fake.names.push(name);
      return channel;
    },
    removeChannel: async () => void fake.removed++,
    rpc: () => ({
      abortSignal: async () => {
        fake.loads++;
        const answer = fake.reachable
          ? { data: stateNow(), error: null }
          : { data: null, error: { message: "network" } };
        if (fake.delay) await new Promise((done) => setTimeout(done, fake.delay));
        return answer;
      },
    }),
  };
  return { createClient: () => client };
});

const { useAuctionState, useServerTime } = await import("./use-auction-state");

function Left({ clock, state }: { clock: Parameters<typeof useServerTime>[0]; state: AuctionState }) {
  return <p>left {Math.ceil(timeLeft(state.lot!, useServerTime(clock, state)) / 1000)}</p>;
}
function Screen() {
  const { state, connection, clock } = useAuctionState("a1", null);
  return (
    <>
      <p>version {state?.auction.version ?? "none"}</p>
      <p>{connection}</p>
      {state && <Left clock={clock} state={state} />}
    </>
  );
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const shows = (text: string) => expect(screen.queryByText(text), text).not.toBeNull();
const change = () => act(async () => fake.onChange({ new: { version: fake.version } }));
async function connect() {
  await act(async () => fake.onStatus("SUBSCRIBED"));
  await act(async () => fake.onSystem({ extension: "postgres_changes", status: "ok" }));
  await wait(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(fake, { version: 1, reachable: true, loads: 0, delay: 0, names: [], removed: 0 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("it loads the state and follows a change with one load", async () => {
  render(<Screen />);
  shows("connecting");
  await connect();
  shows("version 1");
  shows("connected");

  const before = fake.loads;
  fake.version = 2;
  await change();
  shows("version 2");
  expect(fake.loads).toBe(before + 1);

  // The same change announced again brings nothing new.
  await change();
  expect(fake.loads).toBe(before + 1);
});

test("a change during a load is not missed", async () => {
  render(<Screen />);
  await connect();
  fake.delay = 100;
  fake.version = 2;
  await change();
  await wait(50);
  fake.version = 3;
  await change();
  await wait(200);
  shows("version 3");
});

test("while connected it does not poll", async () => {
  render(<Screen />);
  await connect();
  const before = fake.loads;
  await wait(60_000);
  expect(fake.loads).toBe(before);
});

test("after a lost connection it says so, polls, and recovers by itself", async () => {
  render(<Screen />);
  await connect();

  fake.reachable = false;
  await act(async () => fake.onStatus("CHANNEL_ERROR"));
  shows("reconnecting");
  shows("version 1");

  // The network is back, but the live connection is not: polling brings changes.
  fake.reachable = true;
  fake.version = 5;
  await wait(5000);
  shows("version 5");
  shows("reconnecting");

  fake.version = 6;
  await connect();
  shows("version 6");
  shows("connected");
});

test("it keeps polling until the database confirms it announces changes", async () => {
  render(<Screen />);
  await act(async () => fake.onStatus("SUBSCRIBED"));
  fake.version = 2;
  await wait(5000);
  shows("version 2");
  shows("connected");
});

test("a failed load is tried again even while the live connection is open", async () => {
  render(<Screen />);
  await connect();
  fake.version = 2;
  fake.reachable = false;
  await change();
  shows("reconnecting");
  fake.reachable = true;
  await wait(5000);
  shows("version 2");
  shows("connected");
});

test("going offline is shown at once, and coming back loads again", async () => {
  render(<Screen />);
  await connect();
  await act(async () => void window.dispatchEvent(new Event("offline")));
  shows("reconnecting");
  fake.version = 2;
  await act(async () => void window.dispatchEvent(new Event("online")));
  shows("version 2");
  shows("connected");
});

test("returning to the tab loads again", async () => {
  render(<Screen />);
  await connect();
  fake.version = 2;
  await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
  shows("version 2");
});

test("the first connection is not called a reconnection until it takes too long", async () => {
  render(<Screen />);
  await wait(4900);
  shows("connecting");
  await wait(200);
  shows("reconnecting");
});

test("the countdown runs, and everything stops when the screen closes", async () => {
  render(<Screen />);
  await connect();
  const left = () => Number(screen.getByText(/^left/).textContent!.slice(5));
  const start = left();
  await wait(7000);
  expect(left()).toBe(start - 7);

  cleanup();
  const before = fake.loads;
  await wait(20_000);
  expect(fake.removed).toBe(1);
  expect(fake.loads).toBe(before);
  expect(vi.getTimerCount()).toBe(0);
});

test("opening the screen again uses a new subscription", () => {
  render(<Screen />);
  cleanup();
  render(<Screen />);
  expect(new Set(fake.names).size).toBe(2);
});
