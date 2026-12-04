import "server-only";
import { logger } from "@/lib/logger";

export function debugTiming(label: string, durationMs: number): void {
  if (process.env.NODE_ENV !== "development" || process.env.DEBUG_TIMING !== "true") {
    return;
  }

  logger.info(
    { timing: label, durationMs: Math.round(durationMs * 100) / 100 },
    "[DEBUG_TIMING]"
  );
}

export async function timeDebug<T>(label: string, operation: () => Promise<T>): Promise<T> {
  const startedAt = performance.now();
  try {
    return await operation();
  } finally {
    debugTiming(label, performance.now() - startedAt);
  }
}
