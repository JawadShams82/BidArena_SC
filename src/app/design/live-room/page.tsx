import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveRoomDemo } from "./demo";

export const metadata: Metadata = { title: "Live room check | BidArena_SC" };

/** The live room in every state, with invented data. Not on the live site. */
export default function LiveRoomDesignPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <main>
      <LiveRoomDemo />
    </main>
  );
}
