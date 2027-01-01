import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Clock } from "./clock";
import type { AuctionState } from "./state";

/** `connecting` is only the first moment, before anything has gone wrong. */
export type Connection = "connecting" | "connected" | "reconnecting";

type Options = {
  supabase: SupabaseClient<Database>;
  auctionId: string;
  clock: Clock;
  onState: (state: AuctionState | null) => void;
  onConnection: (connection: Connection) => void;
};

const pollEvery = 5000;

// Each subscription needs its own name. Opening a page again while the old
// subscription is still closing would otherwise reuse the old one.
let subscriptions = 0;

/**
 * Keeps one auction's state up to date (ARCHITECTURE.md, "Live update flow").
 * Returns a function that stops it.
 */
export function followAuction(options: Options) {
  const { supabase, auctionId, clock, onState, onConnection } = options;
  let stopped = false;
  let version = -1;
  let loading = false;
  let loadAgain = false;
  /** The live connection is open. */
  let online = false;
  /** The database has confirmed that it announces changes on that connection. */
  let announcing = false;
  /** The last load worked. */
  let fresh = false;
  let connection: Connection = "connecting";

  function report(troubled: boolean) {
    const next = online && fresh ? "connected" : troubled ? "reconnecting" : connection;
    if (next === connection) return;
    connection = next;
    onConnection(next);
  }

  async function load() {
    // One at a time, so that an older answer can never replace a newer one.
    if (loading) {
      loadAgain = true;
      return;
    }
    loading = true;
    do {
      loadAgain = false;
      const sent = performance.now();
      const { data, error } = await supabase
        .rpc("get_auction_state", { auction_id: auctionId })
        .abortSignal(AbortSignal.timeout(pollEvery));
      if (stopped) return;
      fresh = !error;
      if (!error) {
        const state = data as AuctionState | null;
        if (state) clock.learn(state.server_now, sent, performance.now());
        version = state?.auction.version ?? -1;
        onState(state);
      }
      report(Boolean(error));
    } while (loadAgain);
    loading = false;
  }

  const channel = supabase
    .channel(`auction-${auctionId}-${++subscriptions}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "auctions",
        filter: `id=eq.${auctionId}`,
      },
      (change) => {
        // Our own load may already have brought this change.
        if (change.new.version > version) void load();
      },
    )
    .on("system", {}, (message) => {
      // Sent a little after SUBSCRIBED. Changes in between are not announced, so
      // load once more when it arrives.
      if (message.extension !== "postgres_changes") return;
      announcing = message.status === "ok";
      if (announcing) void load();
    })
    .subscribe((status) => {
      if (stopped) return;
      online = status === "SUBSCRIBED";
      if (online) void load();
      else announcing = false;
      report(!online);
    });

  const poll = setInterval(() => {
    if (online && announcing && fresh) return;
    void load();
    report(!online);
  }, pollEvery);

  function onVisible() {
    if (document.visibilityState === "visible") void load();
  }
  // The browser notices a lost network well before the live connection does.
  function onOffline() {
    fresh = false;
    report(true);
  }
  const onOnline = () => void load();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);

  return () => {
    stopped = true;
    clearInterval(poll);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
    void supabase.removeChannel(channel);
  };
}
