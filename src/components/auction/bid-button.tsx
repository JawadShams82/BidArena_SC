import { useState } from "react";
import { Button } from "@/components/ui/button";
import { bidProblem } from "@/lib/auction/bid";
import type { Clock } from "@/lib/auction/clock";
import { errorMessage } from "@/lib/auction/error-messages";
import type { Connection } from "@/lib/auction/follow-auction";
import { points } from "@/lib/auction/format";
import {
  timeLeft,
  type AuctionState,
  type Lot,
  type TeamState,
} from "@/lib/auction/state";
import { useServerTime } from "@/lib/auction/use-auction-state";

/** Sends a bid and returns what went wrong, in words, or undefined. */
export type SendBid = (lotId: string, amount: number) => Promise<string | undefined>;

type BidButtonProps = {
  state: AuctionState;
  lot: Lot;
  team: TeamState;
  clock: Clock;
  connection: Connection;
  sendBid: SendBid;
};

/** Give it the lot's id as its key, so that an old refusal goes away. */
export function BidButton(props: BidButtonProps) {
  const { state, lot, team, clock, connection, sendBid } = props;
  const [sending, setSending] = useState(false);
  const [sentAt, setSentAt] = useState<number>();
  const [refusal, setRefusal] = useState<string>();

  const left = timeLeft(lot, useServerTime(clock, state));
  const problem = bidProblem(state, team, left, connection);
  // An accepted bid stays "sending" until the screen shows it, so that a second
  // press in between cannot send it again.
  const pending = sending || sentAt === state.auction.version;

  async function bid() {
    setRefusal(undefined);
    setSending(true);
    const refused = await sendBid(lot.id, lot.next_bid);
    setSending(false);
    setRefusal(refused);
    if (!refused) setSentAt(state.auction.version);
  }

  return (
    <div>
      <Button
        variant="primary"
        size="large"
        className="w-full"
        onClick={bid}
        pending={pending && !problem}
        disabledReason={problem && errorMessage(problem)}
      >
        Bid {points(lot.next_bid)}
      </Button>
      <p role="status" className="type-label text-danger">
        {!problem && refusal}
      </p>
    </div>
  );
}
