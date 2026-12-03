"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function InvitationDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Invitation detail page failed:", { errorType: error.name, digest: error.digest });
  }, [error]);

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
      <h1 className="text-xl font-bold text-foreground">Invitation details unavailable</h1>
      <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        The invitation could not be loaded. Try again, or return to the invitation list.
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={reset} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Try again</button>
        <Link href="/invitations" className="rounded-lg border border-border px-4 py-2 text-sm text-muted-foreground">Back to invitations</Link>
      </div>
    </main>
  );
}
