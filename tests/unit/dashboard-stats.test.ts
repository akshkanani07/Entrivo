import { describe, expect, it } from "vitest";
import { calculateComparison } from "@/lib/dashboard/stats";
import { getRangeBounds, getZonedDayBounds } from "@/lib/dashboard/timezone";
import { formatMetricDelta, shouldRenderSparkline } from "@/lib/dashboard/metric-format";

describe("dashboard stats calculations", () => {
  it("calculates percentage deltas and direction for zero and nonzero baselines", () => {
    expect(calculateComparison(8, 4)).toEqual({
      current: 8,
      previous: 4,
      deltaPercent: 0,
      direction: "up",
    });
    expect(calculateComparison(3, 0)).toEqual({
      current: 3,
      previous: 0,
      deltaPercent: 0,
      direction: "up",
    });
    expect(calculateComparison(0, 0)).toEqual({
      current: 0,
      previous: 0,
      deltaPercent: 0,
      direction: "flat",
    });
    expect(calculateComparison(4, 8).direction).toBe("down");
  });

  it("formats zero, tiny, equal, and negative metric baselines honestly", () => {
    expect(formatMetricDelta(0, 0)).toEqual({ direction: "flat", label: "no-change" });
    expect(formatMetricDelta(3, 0)).toEqual({
      direction: "up",
      label: "no-prior-data",
      absoluteChange: 3,
    });
    expect(formatMetricDelta(4, 2)).toEqual({
      direction: "up",
      label: "absolute",
      absoluteChange: 2,
    });
    expect(formatMetricDelta(2, 4)).toEqual({
      direction: "down",
      label: "absolute",
      absoluteChange: -2,
    });
  });

  it("only renders a sparkline with enough distinct real points", () => {
    expect(shouldRenderSparkline([1, 1, 1])).toBe(false);
    expect(shouldRenderSparkline([1, 2, 2])).toBe(false);
    expect(shouldRenderSparkline([1, 2, 4, 3, 5, 8, 7])).toBe(true);
  });

  it("uses organization-local day boundaries across a daylight-saving transition", () => {
    const bounds = getZonedDayBounds(new Date("2026-03-08T16:00:00.000Z"), "America/New_York");

    expect(bounds.start.toISOString()).toBe("2026-03-08T05:00:00.000Z");
    expect(bounds.end.toISOString()).toBe("2026-03-09T03:59:59.999Z");
    expect(bounds.end.getTime() - bounds.start.getTime()).toBe(23 * 60 * 60 * 1000 - 1);
  });

  it("builds a full local calendar day and equal-length previous period", () => {
    const now = new Date("2026-11-26T08:30:00.000Z");
    const bounds = getRangeBounds("today", "Asia/Kolkata", now);

    expect(bounds.todayStart.toISOString()).toBe("2026-11-25T18:30:00.000Z");
    expect(bounds.todayEnd.toISOString()).toBe("2026-11-26T18:29:59.999Z");
    expect(bounds.periodStart).toEqual(bounds.todayStart);
    expect(bounds.periodEnd).toEqual(now);
    expect(bounds.prevStart.toISOString()).toBe("2026-11-24T18:30:00.000Z");
    expect(bounds.prevEnd.toISOString()).toBe("2026-11-25T08:30:00.000Z");
  });
});
