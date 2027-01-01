import type { AuctionState, TeamState } from "@/lib/auction/state";

// The auction screens in every state, with invented people. Used by the review
// pages and by the tests.

const now = Date.parse("2027-01-16T10:00:00Z");
const inSeconds = (seconds: number) => new Date(now + seconds * 1000).toISOString();

/** Time stands still, so that each state stays on screen. */
export const stoppedClock = { now: () => now, learn: () => {} };

const team = (id: string, name: string, squad: [string, number][]): TeamState => {
  const left = 10000 - squad.reduce((sum, [, price]) => sum + price, 0);
  return {
    id,
    name,
    players_owned: squad.length,
    budget_left: left,
    max_bid: squad.length >= 4 ? 0 : left - Math.max(0, 1 - squad.length) * 500,
    squad: squad.map(([player, price]) => ({ id: id + player, name: player, price })),
  };
};

const bid = (team_id: string, amount: number, secondsAgo: number) => ({
  id: String(amount),
  team_id,
  amount,
  created_at: inSeconds(-secondsAgo),
});

const running: AuctionState = {
  server_now: inSeconds(0),
  auction: {
    id: "a0000000-0000-4000-8000-000000000001",
    name: "Example Football Auction",
    sport: "football",
    status: "live",
    budget: 10000,
    min_squad: 2,
    max_squad: 4,
    min_base_price: 500,
    increment: 100,
    version: 1,
  },
  lot: {
    id: "lot",
    ends_at: inSeconds(18),
    remaining_ms: null,
    next_bid: 1700,
    player: {
      id: "player",
      name: "Example Striker",
      department: "Computer Science and Engineering",
      photo_path: null,
      base_price: 1400,
    },
    bids: [bid("a", 1600, 4), bid("b", 1500, 9), bid("a", 1400, 15)],
  },
  teams: [
    team("a", "Example Tigers", [["Sample Keeper", 2500]]),
    team("b", "Example Falcons", []),
    team("c", "Example United Sporting Club", [
      ["Sample Winger", 1200],
      ["Sample Defender", 900],
      ["Sample Captain", 3100],
      ["Sample Midfielder", 700],
    ]),
  ],
  my_team: null,
  last_action: null,
};

const lot = running.lot!;
const auction = (status: AuctionState["auction"]["status"]) => ({
  ...running.auction,
  status,
});
const result = (type: "mark_sold" | "mark_unsold"): AuctionState => ({
  ...running,
  lot: null,
  last_action: {
    id: 9,
    type,
    player: lot.player.name,
    team: "Example Tigers",
    amount: 1600,
  },
});

export const scenarios = {
  "Bidding": running,
  "No bids yet": { ...running, lot: { ...lot, bids: [], next_bid: 1400, ends_at: inSeconds(30) } },
  "Last 5 seconds": { ...running, lot: { ...lot, ends_at: inSeconds(4) } },
  "Bidding closed": { ...running, lot: { ...lot, ends_at: inSeconds(-1) } },
  "Paused": {
    ...running,
    auction: auction("paused"),
    lot: { ...lot, ends_at: null, remaining_ms: 12_000 },
  },
  "Sold": result("mark_sold"),
  "Unsold": result("mark_unsold"),
  "Waiting for the first player": { ...running, lot: null },
  "Paused between players": { ...running, lot: null, auction: auction("paused") },
  "Ended": { ...running, lot: null, auction: auction("ended") },
} satisfies Record<string, AuctionState>;

export type Scenario = keyof typeof scenarios;

/** The same auction, seen by the manager of one team. */
const seenBy = (id: string, state: AuctionState = running): AuctionState => ({
  ...state,
  my_team: {
    id,
    earlier_bids: [
      { ...bid(id, 1100, 190), player: "Sample Winger" },
      { ...bid(id, 2300, 320), player: "Sample Keeper" },
    ],
  },
});

export const managerScenarios = {
  "Can bid": seenBy("b"),
  "First bid": seenBy("b", scenarios["No bids yet"]),
  "Highest bidder": seenBy("a"),
  "Squad full": seenBy("c"),
  "Above the maximum": seenBy("b", { ...running, lot: { ...lot, next_bid: 9600 } }),
  "Last 5 seconds": seenBy("b", scenarios["Last 5 seconds"]),
  "Bidding closed": seenBy("b", scenarios["Bidding closed"]),
  "Paused": seenBy("b", scenarios["Paused"]),
  "Sold": seenBy("a", scenarios["Sold"]),
  "Waiting for the first player": seenBy("b", scenarios["Waiting for the first player"]),
  "Ended": seenBy("b", scenarios["Ended"]),
  "No team": running,
} satisfies Record<string, AuctionState>;

export type ManagerScenario = keyof typeof managerScenarios;
