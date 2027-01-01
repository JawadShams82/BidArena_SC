import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, test, vi } from "vitest";
import { adminScenarios, type AdminScenario } from "@/app/design/scenarios";
import type { Database } from "@/lib/supabase/database.types";
import {
  adminProblems,
  sendAdminAction,
  setupProblems,
  type AdminAction,
} from "./admin-actions";

const problems = (name: Exclude<AdminScenario, "Not started">, left = 0) =>
  adminProblems(adminScenarios[name], left);
const allowed = (...args: Parameters<typeof problems>) =>
  Object.entries(problems(...args))
    .filter(([, problem]) => !problem)
    .map(([name]) => name);

test("only the actions that make sense are allowed", () => {
  expect(allowed("Waiting for the first player")).toEqual(["offer", "end"]);
  expect(allowed("No bids yet", 30_000)).toEqual(["close", "undo"]);
  expect(allowed("Bidding", 18_000)).toEqual(["close", "undo"]);
  expect(allowed("Decision")).toEqual(["unsold", "sold", "undo"]);
  expect(allowed("Decision without a bid")).toEqual(["unsold", "undo"]);
  expect(allowed("Paused", 12_000)).toEqual(["undo"]);
  expect(allowed("Sold")).toEqual(["offer", "undo", "end"]);
  expect(allowed("Paused between players")).toEqual(["end"]);
});

test("each refusal has the right reason", () => {
  expect(problems("Waiting for the first player")).toMatchObject({
    close: "NO_PLAYER", sold: "NO_PLAYER", unsold: "NO_PLAYER", undo: "NOTHING_TO_UNDO",
  });
  expect(problems("Bidding", 1)).toMatchObject({
    sold: "DECISION_NOT_READY", offer: "LOT_ALREADY_OPEN", end: "LOT_ALREADY_OPEN",
  });
  expect(problems("Decision")).toMatchObject({ close: "BIDDING_CLOSED" });
  expect(problems("Decision without a bid")).toMatchObject({ sold: "NO_BIDS" });
  expect(problems("Paused", 0)).toMatchObject({ sold: "PAUSED", close: "PAUSED" });
  expect(problems("Paused between players")).toMatchObject({ offer: "PAUSED" });
});

function database(error: { code: string; message: string; details: string } | null) {
  const rpc = vi.fn(() => ({ abortSignal: async () => ({ error }) }));
  return { rpc, client: { rpc } as unknown as SupabaseClient<Database> };
}

test.each<[AdminAction, object]>([
  [{ type: "start_auction" }, { auction_id: "a" }],
  [{ type: "pause_auction" }, { auction_id: "a" }],
  [{ type: "resume_auction" }, { auction_id: "a" }],
  [{ type: "end_auction" }, { auction_id: "a" }],
  [{ type: "open_lot", playerId: "p" }, { auction_id: "a", player_id: "p" }],
  [{ type: "set_increment", amount: 50 }, { auction_id: "a", amount: 50 }],
  [{ type: "close_bidding", lotId: "l" }, { lot_id: "l" }],
  [{ type: "mark_sold", lotId: "l" }, { lot_id: "l" }],
  [{ type: "mark_unsold", lotId: "l" }, { lot_id: "l" }],
  [{ type: "undo_last_action", actionId: 7 }, { auction_id: "a", action_id: 7 }],
])("%j calls its own function", async (action, args) => {
  const { rpc, client } = database(null);
  expect(await sendAdminAction(client, "a", action)).toBeUndefined();
  expect(rpc.mock.calls).toEqual([[action.type, args]]);
});

test("a refused start lists every problem", async () => {
  const details = JSON.stringify([
    { code: "TOO_FEW_TEAMS", needed: 2, found: 1 },
    { code: "TEAMS_WITHOUT_MANAGER", teams: ["Team A", "Team B"] },
    { code: "TOO_FEW_PLAYERS", needed: 10, found: 4 },
    { code: "BUDGET_TOO_LOW", needed: 2500, found: 1000 },
  ]);
  const { client } = database({ code: "P0001", message: "SETUP_INVALID", details });
  expect(await sendAdminAction(client, "a", { type: "start_auction" })).toEqual({
    message: "This auction is not ready to start.",
    problems: [
      "Teams: at least 2 are needed, and you have 1.",
      "Teams without a manager: Team A, Team B.",
      "Players: at least 10 are needed to fill every minimum squad, and you have 4.",
      "Budget: each team needs at least 2,500 pts to fill a minimum squad, and has 1,000 pts.",
    ],
  });
  expect(setupProblems("[]")).toEqual([]);
});

test("other refusals are put into words", async () => {
  const words = async (code: string, message: string) =>
    (await sendAdminAction(database({ code, message, details: "" }).client, "a", {
      type: "pause_auction",
    }))?.message;
  expect(await words("P0001", "NOT_LIVE")).toBe("The auction is not live.");
  expect(await words("42501", "permission denied")).toBe(
    "Your login has ended. Log in again.",
  );
});
