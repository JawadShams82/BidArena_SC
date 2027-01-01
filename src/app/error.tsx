"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => console.error(error), [error]);

  return (
    <main className="flex flex-col items-start gap-4 p-4 md:p-6">
      <h1 className="type-h1">Something went wrong</h1>
      <p>Check your connection and try again.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
