"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Folio render error", error.digest ?? error.name);
  }, [error]);
  return (
    <main className="boot">
      <h1>Let’s get your workspace back.</h1>
      <p>Something unexpected happened while opening this view.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
