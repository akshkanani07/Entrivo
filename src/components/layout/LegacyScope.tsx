"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Route prefixes that have been migrated to the new "Entrivo Ink & Mist" theme.
 * Empty in Phase 1; subsequent phases add migrated route prefixes here.
 */
export const V2_ROUTES: string[] = [];

export function LegacyScope({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "";
  const isV2 = V2_ROUTES.some((prefix) =>
    prefix === "/" ? pathname === "/" : pathname.startsWith(prefix)
  );

  if (isV2) {
    return <>{children}</>;
  }

  return (
    <div className="legacy-dark min-h-screen bg-background text-foreground">
      {children}
    </div>
  );
}
