import { z } from "zod";
import type { DashboardStatsResponse } from "@/lib/dashboard/stats-types";

export const dashboardRangeSchema = z.enum(["today", "7d", "30d", "custom"]);

export type DashboardRange = z.infer<typeof dashboardRangeSchema>;

export interface Branch {
  id: string;
  name: string;
  code?: string | null;
}

export interface DashboardOverview {
  role: string;
  branchId: string | null;
  activeVisitorCount: number;
  activeVisitors: Array<{
    id: string;
    checkInTime: string;
    expectedCheckout: string | null;
    isOverstaying: boolean;
    badgeNumber: string | null;
    visitor: {
      id: string;
      name: string;
      company: string | null;
      visitorType: { name: string; badgeColor: string | null } | null;
    };
    hostName: string;
  }>;
  arrivalsSoon: Array<{
    id: string;
    scheduledDate: string;
    startTime: string;
    status: string;
    visitor: { name: string; company: string | null };
    hostEmployee: { user: { name: string } };
  }>;
  upcomingInvitations: Array<{
    id: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    status: string;
    purpose: string;
    visitor: { name: string; company: string | null };
    hostEmployee: { user: { name: string } };
    meetingRoom: { name: string } | null;
  }>;
  timeline: Array<{
    id: string;
    checkInTime: string;
    status: string;
    visitor: { name: string; company: string | null };
    hostEmployee: { user: { name: string } };
  }>;
  pendingApprovalsCount: number;
  pendingApprovals: Array<{
    id: string;
    invitation: {
      id: string;
      scheduledDate: string;
      visitor: { name: string; company: string | null };
    };
  }>;
  pendingSelfCheckIns: number;
  deliveriesWaiting: number;
  parking: { occupied: number; total: number };
  expiringDocuments: number;
  overdueVisitors: number;
  blacklistHits: number;
  activeEmergency: {
    id: string;
    message: string;
    startedAt: string;
    unaccountedPersons: number;
  } | null;
  attention: Array<{ key: string; label: string; count: number; href: string }>;
  feedback: { averageScore: number; responses: number } | null;
  setupChecklist: {
    steps: Array<{ key: string; title: string; href: string; complete: boolean }>;
    completed: number;
    total: number;
    progress: number;
  } | null;
  isEmptyOrganization: boolean;
  systemHealth: {
    queue: string;
    notificationWorkerFailures: number;
    emailFailures: number;
    webhookFailures: number;
  } | null;
}

export interface AnalyticsData {
  waitTime: { averageMinutes: number };
  noShow: { noShowRate: number };
  peakHours: Array<{ weekday: number; hour: number; count: number }>;
  npsTrend: Array<{ week: string; nps: number; responses: number }>;
  nps: { nps: number; responses: number };
  previousNps: { nps: number; responses: number };
}

export interface DashboardClientProps {
  branches: Branch[];
  userRole: string;
  userId: string;
  userName?: string;
}

export type DashboardStats = DashboardStatsResponse;
