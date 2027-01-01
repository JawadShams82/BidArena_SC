import type { SupabaseClient } from "@supabase/supabase-js";
import { expect, test, vi } from "vitest";
import { managerScenarios, type ManagerScenario } from "@/app/design/scenarios";
import type { Database } from "@/lib/supabase/database.types";
import { bidProblem, placeBid } from "./bid";
import { errorMessage } from "./error-messages";

const problem = (name: ManagerScenario, left = 10_000, connection = "connected") => {
  const state = managerScenarios[name];
  const team = state.teams.find(({ id }) => id === state.my_team?.id)!;
  return bidProblem(state, team, left, connection as "connected" | "reconnecting");
};

test("a team that may bid has no problem", () => {
  expect(problem("Can bid")).toBeUndefined();
  expect(problem("First bid")).toBeUndefined();
});

test("each reason for not bidding has its own message", () => {
  const reasons = [
    problem("Can bid", 10_000, "reconnecting"),
    problem("Paused"),
    problem("Ended"),
    problem("Bidding closed", 0),
    problem("Highest bidder"),
    problem("Squad full"),
    problem("Above the maximum"),
  ];
  expect(reasons).toEqual([
    "DISCONNECTED", "PAUSED", "NOT_LIVE", "BIDDING_CLOSED",
    "ALREADY_HIGHEST", "SQUAD_FULL", "OVER_MAX_BID",
  ]);
  const words = reasons.map((reason) => errorMessage(reason));
  expect(new Set([...words, errorMessage("anything else")]).size).toBe(8);
});

test("a bid of exactly the maximum is allowed", () => {
  const state = managerScenarios["Can bid"];
  const team = { ...state.teams[1], max_bid: state.lot!.next_bid };
  expect(bidProblem(state, team, 1, "connected")).toBeUndefined();
});

test("a team that has been outbid may bid again", () => {
  const state = managerScenarios["Highest bidder"]; // Seen by team "a".
  const [first] = state.lot!.bids;
  const bids = [{ ...first, id: "new", team_id: "b" }, first];
  const outbid = { ...state, lot: { ...state.lot!, bids } };
  expect(bidProblem(outbid, state.teams[0], 1, "connected")).toBeUndefined();
});

function database(error: { code: string; message: string } | null) {
  const rpc = vi.fn(() => ({ abortSignal: async () => ({ error }) }));
  return { rpc, client: { rpc } as unknown as SupabaseClient<Database> };
}

test("an accepted bid sends the lot and the amount, and no team", async () => {
  const { rpc, client } = database(null);
  expect(await placeBid(client, "lot", 1700)).toBeUndefined();
  expect(rpc).toHaveBeenCalledWith("place_bid", { lot_id: "lot", amount: 1700 });
});

test.each([
  ["P0001", "OUTBID", "Outbid. Check the new amount before you bid again."],
  ["P0001", "FORBIDDEN", "Your account is not allowed to do this."],
  ["42501", "permission denied", "Your login has ended. Log in again."],
  ["", "TimeoutError", errorMessage(undefined)],
])("a refusal (%s %s) is put into words", async (code, message, words) => {
  const { client } = database({ code, message });
  expect(await placeBid(client, "lot", 1700)).toBe(words);
});
