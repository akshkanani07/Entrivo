export type DashboardRange = "today" | "7d" | "30d" | "custom";

export type DeltaDirection = "up" | "down" | "flat";

export interface KpiMetric {
  value: number;
  previousValue: number;
  deltaPercent: number;
  direction: DeltaDirection;
  sparkline: number[];
}

export interface DailyVisitorPoint {
  date: string;
  fullDate: string;
  visitors: number;
  checkedIn: number;
}

export interface NamedValueColor {
  name: string;
  value: number;
  color: string;
}

export interface HourlyFootfallPoint {
  time: string;
  count: number;
}

export interface TopHostItem {
  name: string;
  office: string;
  visitorCount: number;
}

export interface SourceSplitItem {
  source: "WALK_IN" | "PRE_REGISTERED" | "SELF_CHECKIN";
  label: string;
  count: number;
  percent: number;
}

export interface PeakHourCell {
  weekday: number; // 0 = Sun .. 6 = Sat
  weekdayLabel: string;
  hour: number; // 0..23
  count: number;
}

export interface TopCompanyItem {
  company: string;
  count: number;
}

export interface BranchComparisonItem {
  branchId: string;
  branchName: string;
  checkIns: number;
  checkedInNow: number;
}

export interface MetricComparison {
  current: number;
  previous: number;
  deltaPercent: number;
  direction: DeltaDirection;
}

export interface NoShowRateMetric {
  ratePercent: number;
  noShowCount: number;
  totalScheduled: number;
  previousRatePercent: number;
  deltaPercent: number;
  direction: DeltaDirection;
}

export interface ParkingOccupancyMetric {
  occupied: number;
  totalSlots: number;
  occupancyPercent: number;
}

export interface FeedbackNpsMetric {
  npsScore: number | null;
  avgCsat: number | null;
  responseCount: number;
}

export interface DashboardStatsResponse {
  cards: {
    todayVisitors: number;
    checkedInNow: number;
    pendingApprovals: number;
    upcomingNext3h: number;
    overstaying: number;
    checkedOutToday: number;
    deltas: {
      todayVisitors: number;
      checkedInNow: number;
      pendingApprovals: number;
      overstaying: number;
    };
    kpis: {
      checkedInNow: KpiMetric;
      todayVisitors: KpiMetric;
      pendingApprovals: KpiMetric;
      upcomingNext3h: KpiMetric;
      overstaying: KpiMetric;
      checkedOutToday: KpiMetric;
    };
  };
  charts: {
    dailyVisitors: DailyVisitorPoint[];
    byDepartment: NamedValueColor[];
    visitorTypeMix: NamedValueColor[];
    purposeAnalysis: NamedValueColor[];
    hourlyFootfall: HourlyFootfallPoint[];
    topHosts: TopHostItem[];
    sourceSplit: SourceSplitItem[];
    peakHourHeatmap: PeakHourCell[];
    topCompanies: TopCompanyItem[];
    branchComparison: BranchComparisonItem[];
  };
  insights: {
    avgVisitDurationMinutes: MetricComparison;
    noShowRate: NoShowRateMetric;
    approvalTurnaroundMinutes: MetricComparison;
    contractorDocsExpiring30d: number;
    parkingOccupancy: ParkingOccupancyMetric;
    pendingDeliveries: number;
    feedbackNps: FeedbackNpsMetric;
  };
  meta: {
    timezone: string;
    range: DashboardRange;
    branchId: string | null;
    isEmployee: boolean;
    lastRefreshedAt: string;
  };
}

export type ActivityEventType =
  | "CHECK_IN"
  | "CHECK_OUT"
  | "APPROVAL"
  | "REJECTION"
  | "BADGE_PRINTED";

export interface ActivityEventItem {
  id: string;
  type: ActivityEventType;
  title: string;
  description: string;
  actorName: string;
  visitorName: string | null;
  entityId: string | null;
  createdAt: string;
}

export interface ActivityFeedResponse {
  items: ActivityEventItem[];
  nextCursor: string | null;
  hasMore: boolean;
}
