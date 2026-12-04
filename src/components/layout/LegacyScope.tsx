"use client";

import type { ReactNode } from "react";

/**
 * Route prefixes that have been migrated to the new "Entrivo Ink & Mist" theme.
 * Empty in Phase 1; subsequent phases add migrated route prefixes here.
 */
export const V2_ROUTES: string[] = [];

export function LegacyScope({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
