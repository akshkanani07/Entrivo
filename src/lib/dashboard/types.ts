import { UserRole } from "@/types";

export type DashboardRange = "today" | "7d" | "30d";

export interface OnSiteFloorBreakdown {
  floorId: string | null;
  floorName: string;
  count: number;
}

export interface OnSiteData {
  count: number;
  capacity: number;
  occupancyPercent: number;
  byFloor: OnSiteFloorBreakdown[];
}

export interface KpiMetric {
  value: number;
  delta: number; // delta % vs previous period
  sparkline: number[]; // 7-point series
}

export interface ParkingKpiMetric extends KpiMetric {
  occupied: number;
  total: number;
}

export interface DashboardKpis {
  checkIns: KpiMetric;
  expectedToday: KpiMetric;
  pendingApprovals: KpiMetric;
  deliveriesWaiting: KpiMetric;
  parkingOccupancy: ParkingKpiMetric;
}

export interface TrafficBucket {
  label: string;
  time: string;
  checkIns: number;
  checkOuts: number;
}

export type AttentionTone = "red" | "amber" | "blue";

export interface AttentionItem {
  key: string;
  label: string;
  count: number;
  href: string;
  tone: AttentionTone;
}

export interface UpcomingVisit {
  id: string;
  visitorName: string;
  visitorCompany: string | null;
  hostName: string;
  scheduledTime: string;
  status: string;
}

export type ActivityEventType =
  | "CHECK_IN"
  | "CHECK_OUT"
  | "APPROVAL"
  | "DELIVERY"
  | "MUSTER";

export interface ActivityItem {
  id: string;
  type: ActivityEventType;
  title: string;
  description: string;
  timestamp: string;
  relativeTime: string;
  actor: {
    name: string;
    initials: string;
    email?: string;
  };
}

export interface VisitorTypeMixItem {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface NpsData {
  score: number;
  responseCount: number;
  trend?: number;
}

export interface SetupIncompleteStep {
  key: string;
  title: string;
  href: string;
}

export interface SetupData {
  completed: number;
  total: number;
  progress: number;
  incompleteSteps: SetupIncompleteStep[];
}

export interface EmergencyData {
  id: string;
  message: string;
  startedAt: string;
  unaccountedPersons: number;
}

export interface OverviewData {
  success?: boolean;
  range: DashboardRange;
  branchId: string;
  timezone: string;
  role: UserRole;
  onSite: OnSiteData | null;
  kpis: DashboardKpis | null;
  traffic: TrafficBucket[] | null;
  attention: AttentionItem[] | null;
  upcoming: UpcomingVisit[] | null;
  activity: ActivityItem[] | null;
  mix: VisitorTypeMixItem[] | null;
  nps: NpsData | null;
  setup: SetupData | null;
  emergency: EmergencyData | null;
  errors: string[];
  meta: {
    updatedAt: string;
    cached?: boolean;
  };
}
