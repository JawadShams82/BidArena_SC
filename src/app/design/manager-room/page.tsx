import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ManagerRoomDemo } from "./demo";

export const metadata: Metadata = { title: "Manager check | BidArena_SC" };

/** The manager's screen in every state, with invented data. Not on the live site. */
export default function ManagerRoomDesignPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return (
    <main>
      <ManagerRoomDemo />
    </main>
  );
}
