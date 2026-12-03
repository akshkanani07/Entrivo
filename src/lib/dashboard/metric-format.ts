export interface MetricDelta {
  direction: "up" | "down" | "flat";
  label: "no-prior-data" | "no-change" | "absolute" | "percentage";
  absoluteChange?: number;
  percentage?: number;
}

export function formatMetricDelta(current: number, previous: number): MetricDelta {
  const difference = current - previous;
  if (current === previous) {
    return { direction: "flat", label: "no-change" };
  }
  if (previous === 0) {
    return {
      direction: difference > 0 ? "up" : "down",
      label: "no-prior-data",
      absoluteChange: difference,
    };
  }
  if (previous < 5) {
    return {
      direction: difference > 0 ? "up" : "down",
      label: "absolute",
      absoluteChange: difference,
    };
  }
  return {
    direction: difference > 0 ? "up" : "down",
    label: "percentage",
    percentage: Math.round((difference / previous) * 100),
  };
}

export function shouldRenderSparkline(values: number[]): boolean {
  return values.length >= 3 && new Set(values).size >= 3;
}
