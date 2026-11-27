import { describe, expect, it } from "vitest";
import { getDashboardRetryDelay } from "@/components/dashboard/useDashboardData";

describe("dashboard refresh backoff", () => {
  it("uses 5s, 15s, 30s, then a 60s cap for repeated failures", () => {
    expect([1, 2, 3, 4, 5, 10].map(getDashboardRetryDelay)).toEqual([
      5_000,
      15_000,
      30_000,
      60_000,
      60_000,
      60_000,
    ]);
  });
});
