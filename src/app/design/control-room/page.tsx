import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ControlRoomDemo } from "./demo";

export const metadata: Metadata = { title: "Control check | BidArena_SC" };

/** The admin's screen in every state, with invented data. Not on the live site. */
export default function ControlRoomDesignPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <main>
      <ControlRoomDemo />
    </main>
  );
}
