"use client";

import React, { useState, useEffect } from "react";
import {
  Building2,
  Bell,
  Sliders,
  ShieldCheck,
  Lock,
  Webhook,
  Tablet,
  Database,
  Cpu,
  Save,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Play,
  Download,
  UserX,
  Search,
  FileText,
  Mail,
  Phone,
  Clock,
  Laptop,
  Smartphone,
  LogOut,
  Calendar,
  Shield,
  Eye,
  Check,
} from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { KioskManager } from "./KioskManager";
import { IntegrationsManager } from "@/components/integrations/IntegrationsManager";
import { OrgPolicy } from "@/lib/settings-schema";
import { clearOfflineStorage } from "@/lib/offline-db";

interface SessionItem {
  id: string;
  device: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  isCurrent: boolean;
}

interface ConsentItem {
  id: string;
  visitorName: string;
  visitorEmail?: string | null;
  visitorPhone?: string | null;
  version: string;
  consentedAt: string;
  ipAddress?: string | null;
}

interface VisitorLookupResult {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  company: string | null;
  visitorTypeName: string;
  totalVisits: number;
  lastVisitAt: string | null;
}

export function SettingsClientView({
  initialOrg,
  initialPolicy,
  initialWebhooks = [],
  initialIntegrations,
}: {
  initialOrg: any;
  initialPolicy?: OrgPolicy;
  initialWebhooks?: any[];
  initialIntegrations?: any;
}) {
  const router = useRouter();

  type TabKey =
    | "GENERAL"
    | "NOTIFICATIONS"
    | "VISITORS"
    | "APPROVALS"
    | "SECURITY"
    | "INTEGRATIONS"
    | "KIOSKS"
    | "PRIVACY"
    | "WORKERS";

  const [activeTab, setActiveTab] = useState<TabKey>("GENERAL");

  // Tab 1: General & Facility Profile
  const [profileData, setProfileData] = useState({
    name: initialOrg?.name || "",
    logo: initialOrg?.logo || "",
    brandColor: initialOrg?.brandColor || "#4f46e5",
    timezone: initialOrg?.timezone || "Asia/Kolkata",
    locale: initialOrg?.locale || "en-IN",
    workingHours: initialOrg?.workingHours || "08:30 - 19:30",
    address: initialOrg?.address || "",
    city: initialOrg?.city || "",
    country: initialOrg?.country || "India",
    contactEmail: initialOrg?.contactEmail || "",
    contactPhone: initialOrg?.contactPhone || "",
    checkInPolicy:
      initialOrg?.checkInPolicy ||
      "All visitors must carry valid photo government ID and wear their physical or digital badge at all times while on company premises.",
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Tab 2 to 5 & 8: Policy Settings
  const [policyData, setPolicyData] = useState<OrgPolicy>({
    // 1. Visitor Policies & Limits
    allowWalkIn: initialPolicy?.allowWalkIn ?? true,
    advanceBookingDays: initialPolicy?.advanceBookingDays ?? 30,
    maxVisitDurationHours: initialPolicy?.maxVisitDurationHours ?? 8,
    maxVisitorsPerHostPerDay: initialPolicy?.maxVisitorsPerHostPerDay ?? 20,
    maxGroupInvitationSize: initialPolicy?.maxGroupInvitationSize ?? 50,
    bulkImportMaxRows: initialPolicy?.bulkImportMaxRows ?? 1000,
    bulkImportMaxSizeMb: initialPolicy?.bulkImportMaxSizeMb ?? 5,
    invitationSeriesHorizonDays: initialPolicy?.invitationSeriesHorizonDays ?? 30,
    preApproveRecurringSeries: initialPolicy?.preApproveRecurringSeries ?? false,
    parkingOverstayGraceMinutes: initialPolicy?.parkingOverstayGraceMinutes ?? 30,
    parkingNoShowGraceMinutes: initialPolicy?.parkingNoShowGraceMinutes ?? 30,
    parkingBlacklistEnforcement: initialPolicy?.parkingBlacklistEnforcement ?? "BLOCK",
    blockedVisitorTypes: initialPolicy?.blockedVisitorTypes ?? [],

    // 2. Verification & NDA Policies
    requirePhoto: initialPolicy?.requirePhoto ?? true,
    requireIdProof: initialPolicy?.requireIdProof ?? true,
    requireNda: initialPolicy?.requireNda ?? true,
    ndaReuseEnabled: initialPolicy?.ndaReuseEnabled ?? true,
    ndaValidityDays: initialPolicy?.ndaValidityDays ?? 365,

    // 3. Dynamic Required Fields
    requireCompany: initialPolicy?.requireCompany ?? true,
    requireEmail: initialPolicy?.requireEmail ?? true,
    requirePhone: initialPolicy?.requirePhone ?? true,
    requirePurpose: initialPolicy?.requirePurpose ?? true,
    requireIdNumber: initialPolicy?.requireIdNumber ?? false,
    requireHost: initialPolicy?.requireHost ?? true,
    preRegistrationRequired: initialPolicy?.preRegistrationRequired ?? "WARN",
    preRegistrationTokenTtlHours: initialPolicy?.preRegistrationTokenTtlHours ?? 24,
    selfCheckinMode: initialPolicy?.selfCheckinMode ?? "OFF",
    selfCheckinEscalationMinutes: initialPolicy?.selfCheckinEscalationMinutes ?? 5,
    walkinApprovalMode: initialPolicy?.walkinApprovalMode ?? "REQUIRE_HOST",
    walkinApprovalEscalationMinutes: initialPolicy?.walkinApprovalEscalationMinutes ?? 10,

    // 4. Approval Rules
    autoApprovalEnabled: initialPolicy?.autoApprovalEnabled ?? false,
    approvalTimeoutMinutes: initialPolicy?.approvalTimeoutMinutes ?? 60,
    escalateToAdminOnTimeout: initialPolicy?.escalateToAdminOnTimeout ?? true,

    // 5. Schedule & Holiday Enforcement
    workingHoursEnforcement: initialPolicy?.workingHoursEnforcement ?? "WARN",
    holidayEnforcement: initialPolicy?.holidayEnforcement ?? "WARN",
    workingHours: initialPolicy?.workingHours ?? {
      monday: { isOpen: true, openTime: "08:30", closeTime: "19:30" },
      tuesday: { isOpen: true, openTime: "08:30", closeTime: "19:30" },
      wednesday: { isOpen: true, openTime: "08:30", closeTime: "19:30" },
      thursday: { isOpen: true, openTime: "08:30", closeTime: "19:30" },
      friday: { isOpen: true, openTime: "08:30", closeTime: "19:30" },
      saturday: { isOpen: false, openTime: "09:00", closeTime: "13:00" },
      sunday: { isOpen: false, openTime: "09:00", closeTime: "13:00" },
    },

    // 6. Security & Session Rules
    sessionIdleTimeoutMinutes: initialPolicy?.sessionIdleTimeoutMinutes ?? 30,
    sessionAbsoluteLifetimeHours: initialPolicy?.sessionAbsoluteLifetimeHours ?? 24,
    require2faForRoles: initialPolicy?.require2faForRoles ?? [],
    requireVerifiedEmail: initialPolicy?.requireVerifiedEmail ?? false,
    maxLoginAttempts: initialPolicy?.maxLoginAttempts ?? 5,
    lockoutWindowMinutes: initialPolicy?.lockoutWindowMinutes ?? 15,

    // 7. Password Policy
    passwordMinLength: initialPolicy?.passwordMinLength ?? 10,
    passwordRequireSpecial: initialPolicy?.passwordRequireSpecial ?? true,
    passwordHistoryCount: initialPolicy?.passwordHistoryCount ?? 5,

    // 8. Notifications Channels & Quiet Hours
    emailNotificationsEnabled: initialPolicy?.emailNotificationsEnabled ?? true,
    webPushNotificationsEnabled: initialPolicy?.webPushNotificationsEnabled ?? true,
    slackNotificationsEnabled: initialPolicy?.slackNotificationsEnabled ?? true,
    teamsNotificationsEnabled: initialPolicy?.teamsNotificationsEnabled ?? true,
    quietHoursEnabled: initialPolicy?.quietHoursEnabled ?? false,
    quietHoursStart: initialPolicy?.quietHoursStart ?? "21:00",
    quietHoursEnd: initialPolicy?.quietHoursEnd ?? "07:00",

    // 9. Delivery / Courier Operations
    deliveryPersonEntryPolicy: initialPolicy?.deliveryPersonEntryPolicy ?? "ENABLED",
    contractorComplianceEnforcement: initialPolicy?.contractorComplianceEnforcement ?? "BLOCK",

    // 10. Data Retention & DPDP Tooling
    retentionPhotosDays: initialPolicy?.retentionPhotosDays ?? 90,
    retentionSignaturesDays: initialPolicy?.retentionSignaturesDays ?? 180,
    retentionIdProofsDays: initialPolicy?.retentionIdProofsDays ?? 90,
    retentionVisitorRecordsDays: initialPolicy?.retentionVisitorRecordsDays ?? 365,
    privacyPolicyNoticeVersion: initialPolicy?.privacyPolicyNoticeVersion ?? "v1.0",
    feedbackRequestDelayMinutes: initialPolicy?.feedbackRequestDelayMinutes ?? 30,
    feedbackTokenTtlHours: initialPolicy?.feedbackTokenTtlHours ?? 168,
    feedbackDetractorThreshold: initialPolicy?.feedbackDetractorThreshold ?? 6,
    feedbackRetentionDays: initialPolicy?.feedbackRetentionDays ?? 365,
    feedbackCommentMaxLength: initialPolicy?.feedbackCommentMaxLength ?? 1000,
    feedbackHostLoadThreshold: initialPolicy?.feedbackHostLoadThreshold ?? 5,
    feedbackAnalyticsCacheSeconds: initialPolicy?.feedbackAnalyticsCacheSeconds ?? 300,
  });
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Tab 5: Active Sessions
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Tab 8: Data Principal Tools
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [foundVisitor, setFoundVisitor] = useState<VisitorLookupResult | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [consents, setConsents] = useState<ConsentItem[]>([]);
  const [loadingConsents, setLoadingConsents] = useState(false);

  // Tab 9: Background Worker Triggers
  const [workerRunning, setWorkerRunning] = useState<string | null>(null);
  const [workerMessages, setWorkerMessages] = useState<Record<string, string>>({});

  // Confirm Dialog State
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    confirmText: string;
    variant: "danger" | "warning" | "primary";
    onConfirm: () => Promise<void>;
  }>({
    isOpen: false,
    title: "",
    description: "",
    confirmText: "Confirm",
    variant: "primary",
    onConfirm: async () => {},
  });

  useEffect(() => {
    if (activeTab === "SECURITY") {
      void fetchSessions();
    }
    if (activeTab === "PRIVACY") {
      void fetchConsents();
    }
  }, [activeTab]);

  const fetchSessions = async () => {
    setLoadingSessions(true);
    try {
      const res = await fetch("/api/auth/sessions");
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch {
      toast.error("Failed to load active device sessions");
    } finally {
      setLoadingSessions(false);
    }
  };

  const fetchConsents = async () => {
    setLoadingConsents(true);
    try {
      const res = await fetch("/api/privacy/consents?limit=15");
      const data = await res.json();
      if (data.success && data.data) {
        setConsents(data.data);
      }
    } catch {
      // optional
    } finally {
      setLoadingConsents(false);
    }
  };

  // Save General Profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profileData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update company profile");

      toast.success("Workplace facility configuration saved successfully!");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to save profile");
    } finally {
      setSavingProfile(false);
    }
  };

  // Save Specific Policy Section
  const handleSavePolicies = async (sectionName = "Policy") => {
    setSavingPolicy(true);
    try {
      const res = await fetch("/api/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policies: policyData }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to update ${sectionName}`);

      toast.success(`${sectionName} saved and enforced across all terminals!`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Failed to update policies");
    } finally {
      setSavingPolicy(false);
    }
  };

  // Revoke Session
  const triggerRevokeSession = (sessionId: string, deviceName: string) => {
    setConfirmDialog({
      isOpen: true,
      title: "Revoke Device Session",
      description: `Are you sure you want to revoke access for "${deviceName}"? The user will be immediately logged out from that device.`,
      confirmText: "Revoke Session",
      variant: "danger",
      onConfirm: async () => {
        setRevokingId(sessionId);
        try {
          const res = await fetch("/api/auth/sessions", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          });
          if (!res.ok) throw new Error("Revocation failed");
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
          toast.success("Session successfully revoked.");
        } catch {
          toast.error("Failed to revoke session");
        } finally {
          setRevokingId(null);
        }
      },
    });
  };

  // Logout All Devices
  const triggerLogoutAllDevices = () => {
    setConfirmDialog({
      isOpen: true,
      title: "Log Out From All Devices",
      description:
        "This will terminate all active workplace sessions across all computers, tablets, and phones. You will be redirected to the login screen.",
      confirmText: "Terminate All Sessions",
      variant: "danger",
      onConfirm: async () => {
        try {
          await clearOfflineStorage();
          await fetch("/api/auth/logout-all-devices", { method: "POST" });
          toast.info("All sessions terminated. Redirecting to login...");
          setTimeout(() => {
            router.push("/login");
          }, 800);
        } catch {
          toast.error("Failed to terminate sessions across devices");
        }
      },
    });
  };

  // Data Principal: Search Visitor
  const handleLookupVisitor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    setFoundVisitor(null);
    try {
      const res = await fetch(`/api/reports?search=${encodeURIComponent(lookupQuery.trim())}&limit=1`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Search failed");
      const item = data.data?.[0];
      if (!item) {
        setLookupError("No visitor found matching this phone number or email address.");
        return;
      }
      setFoundVisitor({
        id: item.visitor?.id || item.visitorId,
        name: item.visitor?.name || "Guest",
        email: item.visitor?.email || null,
        phone: item.visitor?.phone || "N/A",
        company: item.visitor?.company || "N/A",
        visitorTypeName: item.visitor?.visitorType?.name || item.visitor?.visitorTypeName || "Guest",
        totalVisits: item.visitor?.checkIns?.length || 1,
        lastVisitAt: item.checkInTime || null,
      });
    } catch (err: any) {
      setLookupError(err.message || "Failed to search visitor record.");
    } finally {
      setLookupLoading(false);
    }
  };

  // Data Principal: Erase Visitor PII
  const triggerEraseVisitor = (visitorId: string, visitorName: string) => {
    setConfirmDialog({
      isOpen: true,
      title: `Erase PII for ${visitorName} (DPDP Act)`,
      description: `Are you sure you want to permanently erase personal data for "${visitorName}"? This will redact contact details, clear photos, ID documents, and signatures. Aggregate visit counts and security timestamps are preserved for audit integrity. This action CANNOT be undone.`,
      confirmText: "Erase Subject PII",
      variant: "danger",
      onConfirm: async () => {
        setErasing(true);
        try {
          const res = await fetch("/api/privacy/erase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visitorId, reason: "Data Subject Erasure Request (DPDP Act 2023)" }),
          });
          const data = await res.json();
          if (!res.ok || !data.success) throw new Error(data.error || "Erasure failed");
          toast.success("Visitor PII successfully anonymized and purged.");
          setFoundVisitor(null);
          setLookupQuery("");
        } catch (err: any) {
          toast.error(err.message || "Failed to erase visitor PII");
        } finally {
          setErasing(false);
        }
      },
    });
  };

  // Run Cron / Background Workers
  const handleRunWorker = async (name: string, endpoint: string) => {
    setWorkerRunning(name);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      const summary = data.message || `Job finished with status: ${data.success ? "SUCCESS" : "ERROR"}`;
      setWorkerMessages((prev) => ({ ...prev, [name]: summary }));
      toast.success(`${name}: ${summary}`);
      router.refresh();
    } catch {
      toast.error(`Failed to execute ${name}`);
    } finally {
      setWorkerRunning(null);
    }
  };

  const tabs: { key: TabKey; label: string; icon: any }[] = [
    { key: "GENERAL", label: "General & Branding", icon: Building2 },
    { key: "NOTIFICATIONS", label: "Notifications & Quiet Hours", icon: Bell },
    { key: "VISITORS", label: "Visitor Policies & Required Fields", icon: Sliders },
    { key: "APPROVALS", label: "Approval Rules", icon: ShieldCheck },
    { key: "SECURITY", label: "Security & Session", icon: Lock },
    { key: "INTEGRATIONS", label: "Integrations", icon: Webhook },
    { key: "KIOSKS", label: "Lobby Kiosks", icon: Tablet },
    { key: "PRIVACY", label: "Data Retention & Privacy", icon: Database },
    { key: "WORKERS", label: "Background Jobs & Workers", icon: Cpu },
  ];

  return (
    <div className="space-y-6">
      {/* 9-Tab Navigation Bar */}
      <div className="flex overflow-x-auto pb-1 scrollbar-none p-1.5 rounded-2xl bg-card/80 border border-border text-xs font-semibold gap-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl whitespace-nowrap transition-all ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-card/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: General & Branding */}
      {activeTab === "GENERAL" && (
        <form onSubmit={handleSaveProfile} className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />
                Workplace Facility & Branding
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage organization identity, primary address, brand color, and visitor terms.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
            >
              {savingProfile ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Save Changes
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">Company / Facility Name *</label>
              <input
                type="text"
                required
                value={profileData.name}
                onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                placeholder="e.g. Acme Technologies Ltd"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground font-semibold focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">Logo URL</label>
              <input
                type="text"
                value={profileData.logo}
                onChange={(e) => setProfileData({ ...profileData, logo: e.target.value })}
                placeholder="https://example.com/logo.png"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">Brand Accent Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={profileData.brandColor}
                  onChange={(e) => setProfileData({ ...profileData, brandColor: e.target.value })}
                  className="w-10 h-10 rounded-xl border border-border bg-card cursor-pointer p-0.5"
                />
                <input
                  type="text"
                  value={profileData.brandColor}
                  onChange={(e) => setProfileData({ ...profileData, brandColor: e.target.value })}
                  placeholder="#4f46e5"
                  className="flex-1 px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground font-mono focus:outline-none focus:border-primary/30 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">Facility Timezone</label>
              <select
                value={profileData.timezone}
                onChange={(e) => setProfileData({ ...profileData, timezone: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST +05:30)</option>
                <option value="UTC">UTC (GMT +00:00)</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST +04:00)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT +08:00)</option>
              </select>
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-muted-foreground" />
                Contact / Concierge Email
              </label>
              <input
                type="email"
                value={profileData.contactEmail}
                onChange={(e) => setProfileData({ ...profileData, contactEmail: e.target.value })}
                placeholder="contact@company.com"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                Concierge Contact Phone
              </label>
              <input
                type="tel"
                value={profileData.contactPhone}
                onChange={(e) => setProfileData({ ...profileData, contactPhone: e.target.value })}
                placeholder="+91 98000 00000"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-muted-foreground block mb-1.5 font-medium">Facility Address / Headquarters</label>
              <input
                type="text"
                value={profileData.address}
                onChange={(e) => setProfileData({ ...profileData, address: e.target.value })}
                placeholder="Tower 4, Innovation Boulevard, Financial District"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">City</label>
              <input
                type="text"
                value={profileData.city}
                onChange={(e) => setProfileData({ ...profileData, city: e.target.value })}
                placeholder="Surat"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1.5 font-medium">Country</label>
              <input
                type="text"
                value={profileData.country}
                onChange={(e) => setProfileData({ ...profileData, country: e.target.value })}
                placeholder="India"
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-muted-foreground block mb-1.5 font-medium flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                Workplace Check-In Policy & Terms
              </label>
              <textarea
                rows={3}
                value={profileData.checkInPolicy}
                onChange={(e) => setProfileData({ ...profileData, checkInPolicy: e.target.value })}
                placeholder="Policy displayed on kiosks and printed invitation passes..."
                className="w-full px-3.5 py-2.5 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30 transition-colors text-xs"
              />
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: Notifications & Quiet Hours */}
      {activeTab === "NOTIFICATIONS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <Bell className="w-4 h-4 text-primary" />
                Notification Channels & Quiet Hours
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Enable alert delivery channels and schedule quiet hours to prevent off-hours disruptions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSavePolicies("Notification settings")}
              disabled={savingPolicy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
            >
              {savingPolicy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Channels
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Email Notifications</span>
                <span className="text-[11px] text-muted-foreground">
                  Transactional invitation emails and visitor arrival alerts via Mailjet.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.emailNotificationsEnabled}
                onChange={(e) =>
                  setPolicyData({ ...policyData, emailNotificationsEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Web Push Notifications</span>
                <span className="text-[11px] text-muted-foreground">
                  Browser push notifications for front-desk and security staff.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.webPushNotificationsEnabled}
                onChange={(e) =>
                  setPolicyData({ ...policyData, webPushNotificationsEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Slack Incoming Webhooks</span>
                <span className="text-[11px] text-muted-foreground">
                  Dispatch visitor alerts and security alerts to connected Slack channel.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.slackNotificationsEnabled}
                onChange={(e) =>
                  setPolicyData({ ...policyData, slackNotificationsEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Microsoft Teams Connector</span>
                <span className="text-[11px] text-muted-foreground">
                  Send Adaptive Cards to Microsoft Teams channel on visitor events.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.teamsNotificationsEnabled}
                onChange={(e) =>
                  setPolicyData({ ...policyData, teamsNotificationsEnabled: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-card/70 border border-border space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  Enable Notification Quiet Hours
                </span>
                <span className="text-[11px] text-muted-foreground block mt-0.5">
                  Non-critical notifications sent during quiet hours are queued and delivered when quiet hours end.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.quietHoursEnabled}
                onChange={(e) => setPolicyData({ ...policyData, quietHoursEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            {policyData.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border">
                <div>
                  <label className="text-muted-foreground block mb-1 font-medium">Quiet Hours Start</label>
                  <input
                    type="time"
                    value={policyData.quietHoursStart}
                    onChange={(e) => setPolicyData({ ...policyData, quietHoursStart: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                  />
                </div>
                <div>
                  <label className="text-muted-foreground block mb-1 font-medium">Quiet Hours End</label>
                  <input
                    type="time"
                    value={policyData.quietHoursEnd}
                    onChange={(e) => setPolicyData({ ...policyData, quietHoursEnd: e.target.value })}
                    className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Visitor Policies & Dynamic Required Fields */}
      {activeTab === "VISITORS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <Sliders className="w-4 h-4 text-primary" />
                Visitor Policies & Dynamic Required Fields
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configure admission limits, verification requirements, and dynamic form fields enforced on kiosks and staff desks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSavePolicies("Visitor policies")}
              disabled={savingPolicy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
            >
              {savingPolicy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Policies
            </button>
          </div>

          {/* Section A: Dynamic Form Required Fields */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-info uppercase tracking-wider">
              Dynamic Form Required Fields (Enforced Across Kiosk & Staff Desks)
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              {[
                { key: "requireCompany", label: "Company / Organization Name" },
                { key: "requireEmail", label: "Visitor Email Address" },
                { key: "requirePhone", label: "Visitor Mobile Phone" },
                { key: "requirePurpose", label: "Purpose of Visit" },
                { key: "requireIdNumber", label: "ID Proof Document Number" },
                { key: "requireHost", label: "Host Employee Selection" },
              ].map((field) => (
                <label
                  key={field.key}
                  className="flex items-center justify-between p-3 rounded-xl bg-card border border-border cursor-pointer hover:border-border transition-colors"
                >
                  <span className="text-muted-foreground font-medium">{field.label}</span>
                  <input
                    type="checkbox"
                    checked={(policyData as any)[field.key]}
                    onChange={(e) =>
                      setPolicyData({ ...policyData, [field.key]: e.target.checked })
                    }
                    className="w-4 h-4 rounded text-primary focus:ring-ring"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-border">
            <h4 className="text-xs font-bold text-info uppercase tracking-wider">
              Visitor Pre-registration
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-2 p-3 rounded-xl bg-card border border-border">
                <span className="font-semibold text-foreground">Check-in requirement</span>
                <select
                  value={policyData.preRegistrationRequired}
                  onChange={(e) =>
                    setPolicyData({
                      ...policyData,
                      preRegistrationRequired: e.target.value as OrgPolicy["preRegistrationRequired"],
                    })
                  }
                  className="rounded-lg bg-card border border-border px-3 py-2 text-muted-foreground"
                >
                  <option value="OFF">Off</option>
                  <option value="WARN">Warn but allow check-in</option>
                  <option value="BLOCK">Require an approved pre-registration</option>
                </select>
              </label>
              <label className="flex flex-col gap-2 p-3 rounded-xl bg-card border border-border">
                <span className="font-semibold text-foreground">Link expiry after visit ends (hours)</span>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={policyData.preRegistrationTokenTtlHours}
                  onChange={(e) =>
                    setPolicyData({
                      ...policyData,
                      preRegistrationTokenTtlHours: Math.min(720, Math.max(1, Number(e.target.value) || 24)),
                    })
                  }
                  className="rounded-lg bg-card border border-border px-3 py-2 text-muted-foreground"
                />
              </label>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-border">
            <h4 className="text-xs font-bold text-info uppercase tracking-wider">
              Self Check-in
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-2 p-3 rounded-xl bg-card border border-border">
                <span className="font-semibold text-foreground">Confirmation policy</span>
                <select
                  value={policyData.selfCheckinMode}
                  onChange={(e) =>
                    setPolicyData({
                      ...policyData,
                      selfCheckinMode: e.target.value as OrgPolicy["selfCheckinMode"],
                    })
                  }
                  className="rounded-lg bg-card border border-border px-3 py-2 text-muted-foreground"
                >
                  <option value="OFF">Off</option>
                  <option value="HOST_CONFIRM">Host confirms</option>
                  <option value="DESK_CONFIRM">Reception confirms</option>
                  <option value="AUTO_IF_PREREGISTERED">Auto-confirm pre-registered visitors; host confirms walk-ins</option>
                </select>
              </label>
              <label className="flex flex-col gap-2 p-3 rounded-xl bg-card border border-border">
                <span className="font-semibold text-foreground">Escalate to reception after (minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={policyData.selfCheckinEscalationMinutes}
                  onChange={(e) =>
                    setPolicyData({
                      ...policyData,
                      selfCheckinEscalationMinutes: Math.min(60, Math.max(1, Number(e.target.value) || 5)),
                    })
                  }
                  className="rounded-lg bg-card border border-border px-3 py-2 text-muted-foreground"
                />
              </label>
            </div>
            <p className="text-[11px] text-muted-foreground">
              A rotating desk QR is required. Self check-in is disabled unless an active desk point is configured.
            </p>
          </div>

          {/* Section B: Verification & NDA */}
          <div className="space-y-3 pt-2 border-t border-border">
            <h4 className="text-xs font-bold text-info uppercase tracking-wider">
              Verification & NDA Policies
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center justify-between p-3 rounded-xl bg-card border border-border cursor-pointer">
                <div>
                  <span className="font-semibold text-foreground block">Require Live Photo Verification</span>
                  <span className="text-[11px] text-muted-foreground">Capture webcam snapshot before printing badge.</span>
                </div>
                <input
                  type="checkbox"
                  checked={policyData.requirePhoto}
                  onChange={(e) => setPolicyData({ ...policyData, requirePhoto: e.target.checked })}
                  className="w-4 h-4 rounded text-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-card border border-border cursor-pointer">
                <div>
                  <span className="font-semibold text-foreground block">Require Government ID Proof</span>
                  <span className="text-[11px] text-muted-foreground">Requires Aadhaar / Passport / License selection.</span>
                </div>
                <input
                  type="checkbox"
                  checked={policyData.requireIdProof}
                  onChange={(e) => setPolicyData({ ...policyData, requireIdProof: e.target.checked })}
                  className="w-4 h-4 rounded text-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-card border border-border cursor-pointer">
                <div>
                  <span className="font-semibold text-foreground block">Require Digital NDA Signature</span>
                  <span className="text-[11px] text-muted-foreground">Requires e-signature on touchscreen or canvas.</span>
                </div>
                <input
                  type="checkbox"
                  checked={policyData.requireNda}
                  onChange={(e) => setPolicyData({ ...policyData, requireNda: e.target.checked })}
                  className="w-4 h-4 rounded text-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-card border border-border cursor-pointer">
                <div>
                  <span className="font-semibold text-foreground block">Allow NDA Multi-Visit Reuse</span>
                  <span className="text-[11px] text-muted-foreground">Skips re-signing for returning visitors within validity period.</span>
                </div>
                <input
                  type="checkbox"
                  checked={policyData.ndaReuseEnabled}
                  onChange={(e) => setPolicyData({ ...policyData, ndaReuseEnabled: e.target.checked })}
                  className="w-4 h-4 rounded text-primary"
                />
              </label>
            </div>
          </div>

          {/* Section C: Numeric Bounds */}
          <div className="space-y-3 pt-2 border-t border-border">
            <h4 className="text-xs font-bold text-info uppercase tracking-wider">
              Admission Limits & Booking Bounds
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Allow Unscheduled Walk-Ins</label>
                <select
                  value={policyData.allowWalkIn ? "true" : "false"}
                  onChange={(e) => setPolicyData({ ...policyData, allowWalkIn: e.target.value === "true" })}
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                >
                  <option value="true">Enabled (Walk-in permitted)</option>
                  <option value="false">Disabled (Pre-booked only)</option>
                </select>
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Advance Booking (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={policyData.advanceBookingDays}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, advanceBookingDays: parseInt(e.target.value) || 30 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Max Visit Duration (Hours)</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={policyData.maxVisitDurationHours}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, maxVisitDurationHours: parseInt(e.target.value) || 8 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">NDA Validity (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={policyData.ndaValidityDays}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, ndaValidityDays: parseInt(e.target.value) || 365 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Approval Rules */}
      {activeTab === "APPROVALS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-primary" />
                Invitation Approval & Operating Hours Rules
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Configure auto-approval, timeout escalation, and operating hours policy enforcement.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSavePolicies("Approval rules")}
              disabled={savingPolicy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
            >
              {savingPolicy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Rules
            </button>
          </div>

          <section aria-labelledby="walkin-approval-heading" className="space-y-3 border-b border-border pb-5">
            <div>
              <h4 id="walkin-approval-heading" className="text-xs font-bold uppercase tracking-wider text-info">
                Walk-in approval
              </h4>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Choose whether reception waits for the host or can complete check-in immediately.
              </p>
            </div>
            <fieldset className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <legend className="sr-only">Walk-in approval mode</legend>
              {([
                {
                  value: "REQUIRE_HOST",
                  title: "Require host approval",
                  description: "Keep the visitor waiting until the host approves.",
                },
                {
                  value: "AUTO_APPROVE",
                  title: "Automatically approve",
                  description: "Run standard entry checks, then issue the badge without host approval.",
                },
                {
                  value: "DESK_OVERRIDE",
                  title: "Allow desk override",
                  description: "Require host approval unless authorized staff record a reason.",
                },
              ] as const).map((option) => (
                <label key={option.value} className="flex min-h-28 cursor-pointer gap-3 rounded-xl border border-border bg-card p-4 hover:border-primary/30">
                  <input
                    type="radio"
                    name="walkinApprovalMode"
                    value={option.value}
                    checked={policyData.walkinApprovalMode === option.value}
                    onChange={() => setPolicyData({ ...policyData, walkinApprovalMode: option.value })}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-500"
                  />
                  <span>
                    <span className="block text-xs font-semibold text-foreground">{option.title}</span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">{option.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="max-w-xs">
              <label htmlFor="walkin-escalation-minutes" className="mb-1 block text-xs font-medium text-muted-foreground">
                Escalate pending approvals after (minutes)
              </label>
              <input
                id="walkin-escalation-minutes"
                type="number"
                min={1}
                max={1440}
                value={policyData.walkinApprovalEscalationMinutes}
                onChange={(event) =>
                  setPolicyData({
                    ...policyData,
                    walkinApprovalEscalationMinutes: Math.min(1440, Math.max(1, Number(event.target.value) || 10)),
                  })
                }
                className="min-h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-foreground focus:border-primary/30 focus:outline-none"
              />
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Auto-Approval Enabled</span>
                <span className="text-[11px] text-muted-foreground">
                  Automatically approve invitations without requiring manual host confirmation.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.autoApprovalEnabled}
                onChange={(e) => setPolicyData({ ...policyData, autoApprovalEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            <div className="p-4 rounded-xl bg-card border border-border flex items-center justify-between">
              <div>
                <span className="font-semibold text-foreground block">Escalate to Admin on Timeout</span>
                <span className="text-[11px] text-muted-foreground">
                  Route pending approval to reception/admin when host does not respond in time.
                </span>
              </div>
              <input
                type="checkbox"
                checked={policyData.escalateToAdminOnTimeout}
                onChange={(e) =>
                  setPolicyData({ ...policyData, escalateToAdminOnTimeout: e.target.checked })
                }
                className="w-4 h-4 rounded text-primary"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1 font-medium">Approval Timeout (Minutes)</label>
              <input
                type="number"
                min={5}
                max={1440}
                value={policyData.approvalTimeoutMinutes}
                onChange={(e) =>
                  setPolicyData({ ...policyData, approvalTimeoutMinutes: parseInt(e.target.value) || 60 })
                }
                className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1 font-medium">Working Hours Enforcement Mode</label>
              <select
                value={policyData.workingHoursEnforcement}
                onChange={(e) =>
                  setPolicyData({
                    ...policyData,
                    workingHoursEnforcement: e.target.value as "ALLOW" | "WARN" | "BLOCK",
                  })
                }
                className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
              >
                <option value="ALLOW">ALLOW (No check / Permit anytime)</option>
                <option value="WARN">WARN (Allow but log warning alert)</option>
                <option value="BLOCK">BLOCK (Strict: reject visits outside operating hours)</option>
              </select>
            </div>

            <div>
              <label className="text-muted-foreground block mb-1 font-medium">Parking Overstay Grace (Minutes)</label>
              <input
                type="number"
                min={0}
                max={1440}
                value={policyData.parkingOverstayGraceMinutes}
                onChange={(e) =>
                  setPolicyData({ ...policyData, parkingOverstayGraceMinutes: parseInt(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1 font-medium">Unarrived Parking Reservation Grace (Minutes)</label>
              <input
                type="number"
                min={1}
                max={1440}
                value={policyData.parkingNoShowGraceMinutes}
                onChange={(e) =>
                  setPolicyData({ ...policyData, parkingNoShowGraceMinutes: parseInt(e.target.value) || 30 })
                }
                className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
              />
            </div>

            <div>
              <label className="text-muted-foreground block mb-1 font-medium">Blacklisted Vehicle Enforcement</label>
              <select
                value={policyData.parkingBlacklistEnforcement}
                onChange={(e) =>
                  setPolicyData({ ...policyData, parkingBlacklistEnforcement: e.target.value as "WARN" | "BLOCK" })
                }
                className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
              >
                <option value="BLOCK">BLOCK check-in and parking</option>
                <option value="WARN">WARN and allow with security alert</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-border">
            <span className="text-xs font-semibold text-muted-foreground block mb-2">Operating Hours Schedule</span>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 text-[11px]">
              {Object.entries(policyData.workingHours).map(([day, sched]) => (
                <div key={day} className="p-2.5 rounded-xl bg-card border border-border text-center">
                  <span className="uppercase font-bold text-primary block">{day.slice(0, 3)}</span>
                  <span className={`text-[10px] ${sched.isOpen ? "text-success" : "text-muted-foreground"}`}>
                    {sched.isOpen ? `${sched.openTime} - ${sched.closeTime}` : "Closed"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Security & Session */}
      {activeTab === "SECURITY" && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary" />
                  Security Protocols & Password Policy
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Configure session idle timeout, brute-force lockout, and password complexity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSavePolicies("Security policy")}
                disabled={savingPolicy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
              >
                {savingPolicy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Security
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Session Idle Timeout (Minutes)</label>
                <input
                  type="number"
                  min={0}
                  max={480}
                  value={policyData.sessionIdleTimeoutMinutes}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, sessionIdleTimeoutMinutes: parseInt(e.target.value) || 30 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">0 disables idle expiration.</span>
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Absolute Session Lifetime (Hours)</label>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={policyData.sessionAbsoluteLifetimeHours}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, sessionAbsoluteLifetimeHours: parseInt(e.target.value) || 24 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Max Login Attempts (Brute Force)</label>
                <input
                  type="number"
                  min={3}
                  max={10}
                  value={policyData.maxLoginAttempts}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, maxLoginAttempts: parseInt(e.target.value) || 5 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Minimum Password Length</label>
                <input
                  type="number"
                  min={8}
                  max={64}
                  value={policyData.passwordMinLength}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, passwordMinLength: parseInt(e.target.value) || 10 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Password History Count</label>
                <input
                  type="number"
                  min={0}
                  max={24}
                  value={policyData.passwordHistoryCount}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, passwordHistoryCount: parseInt(e.target.value) || 5 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">Prevents re-use of last N passwords.</span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-card border border-border">
                <div>
                  <span className="font-semibold text-foreground block">Require Special Characters</span>
                  <span className="text-[10px] text-muted-foreground">At least one symbol (@#$%^&*).</span>
                </div>
                <input
                  type="checkbox"
                  checked={policyData.passwordRequireSpecial}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, passwordRequireSpecial: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-primary"
                />
              </div>
            </div>
          </div>

          {/* Active Sessions List */}
          <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                  <Laptop className="w-4 h-4 text-primary" />
                  Active Device Sessions ({sessions.length})
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Inspect currently logged-in devices and revoke sessions remotely.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={fetchSessions}
                  disabled={loadingSessions}
                  className="p-2 rounded-xl bg-card hover:bg-muted text-muted-foreground transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={triggerLogoutAllDevices}
                  className="px-3 py-2 rounded-xl bg-destructive/10 hover:bg-destructive border border-destructive/30 text-destructive text-xs font-bold transition-colors flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout All Devices
                </button>
              </div>
            </div>

            {loadingSessions ? (
              <div className="p-8 text-center text-muted-foreground text-xs">Loading active sessions...</div>
            ) : sessions.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-xs">No active sessions found.</div>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl bg-card border border-border flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        <Laptop className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{s.device || "Browser Session"}</span>
                          {s.isCurrent && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-success/10 text-success border border-success/30">
                              Current Device
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          IP: {s.ipAddress} • Logged in: {formatDateTime(s.createdAt)}
                        </span>
                      </div>
                    </div>
                    {!s.isCurrent && (
                      <button
                        type="button"
                        onClick={() => triggerRevokeSession(s.id, s.device)}
                        disabled={revokingId === s.id}
                        className="px-3 py-1.5 rounded-lg bg-destructive/10 hover:bg-destructive text-destructive border border-destructive/30 text-[11px] font-semibold transition-colors"
                      >
                        {revokingId === s.id ? "Revoking..." : "Revoke"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: Integrations */}
      {activeTab === "INTEGRATIONS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="border-b border-border pb-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Webhook className="w-4 h-4 text-primary" />
              Enterprise Integrations & Webhooks
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Connect Slack, Microsoft Teams, Google Calendar, and outbound webhooks for real-time dispatch.
            </p>
          </div>
          <IntegrationsManager
            initialWebhooks={initialWebhooks}
            initialIntegrations={initialIntegrations}
          />
        </div>
      )}

      {/* TAB 7: Lobby Kiosks */}
      {activeTab === "KIOSKS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="border-b border-border pb-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Tablet className="w-4 h-4 text-primary" />
              Lobby Kiosks & Hardware Terminal Management
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Securely pair touchscreen lobby tablets via one-time 8-digit pairing codes with rotating device tokens.
            </p>
          </div>
          <KioskManager />
        </div>
      )}

      {/* TAB 8: Data Retention & Privacy (DPDP Act 2023 / GDPR) */}
      {activeTab === "PRIVACY" && (
        <div className="space-y-6">
          {/* Section 1: Retention Periods */}
          <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                  <Database className="w-4 h-4 text-primary" />
                  Data Retention & DPDP Act 2023 Lifecycle
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Automated background purges and anonymization for biometric photos, ID proofs, and visitor records.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSavePolicies("Data retention policy")}
                disabled={savingPolicy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold transition-all shadow-glow-sm disabled:opacity-50"
              >
                {savingPolicy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Save Retention Limits
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Visitor Photos Retention (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={policyData.retentionPhotosDays}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, retentionPhotosDays: parseInt(e.target.value) || 90 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">Default: 90 days.</span>
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Digital Signatures Retention (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={policyData.retentionSignaturesDays}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, retentionSignaturesDays: parseInt(e.target.value) || 180 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">Default: 180 days.</span>
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">ID Proof Documents Retention (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={3650}
                  value={policyData.retentionIdProofsDays}
                  onChange={(e) =>
                    setPolicyData({ ...policyData, retentionIdProofsDays: parseInt(e.target.value) || 90 })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">Default: 90 days.</span>
              </div>

              <div>
                <label className="text-muted-foreground block mb-1 font-medium">Visitor Record Anonymization (Days)</label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  value={policyData.retentionVisitorRecordsDays}
                  onChange={(e) =>
                    setPolicyData({
                      ...policyData,
                      retentionVisitorRecordsDays: parseInt(e.target.value) || 365,
                    })
                  }
                  className="w-full px-3 py-2 bg-card border border-border rounded-xl text-foreground focus:outline-none focus:border-primary/30"
                />
                <span className="text-[10px] text-muted-foreground mt-1 block">Preserves aggregate check-in stats.</span>
              </div>
            </div>
          </div>

          {/* Section 2: Data Principal Tools (DPDP Act 2023 DSAR) */}
          <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
            <div className="border-b border-border pb-4">
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                <Shield className="w-4 h-4 text-info" />
                Data Principal Rights & Subject Access Tools (DSAR)
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Look up a visitor by phone or email to export their complete data file (JSON or PDF) or execute right-to-be-forgotten erasure.
              </p>
            </div>

            <form onSubmit={handleLookupVisitor} className="flex gap-2 max-w-lg">
              <input
                type="text"
                placeholder="Search visitor by phone (+91...) or email..."
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                className="flex-1 px-3.5 py-2.5 bg-card border border-border rounded-xl text-xs text-foreground focus:outline-none focus:border-primary/30"
              />
              <button
                type="submit"
                disabled={lookupLoading || !lookupQuery.trim()}
                className="px-4 py-2.5 bg-primary hover:bg-primary text-primary-foreground rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-50"
              >
                {lookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Lookup Subject
              </button>
            </form>

            {lookupError && (
              <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs">
                {lookupError}
              </div>
            )}

            {foundVisitor && (
              <div className="p-4 rounded-xl bg-card border border-border space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-foreground">{foundVisitor.name}</h4>
                    <span className="text-[11px] text-muted-foreground">
                      {foundVisitor.phone} {foundVisitor.email ? `• ${foundVisitor.email}` : ""} • {foundVisitor.company || "No company"}
                    </span>
                  </div>
                  <div className="text-[11px] text-muted-foreground sm:text-right">
                    <span>Total Visits: {foundVisitor.totalVisits}</span>
                    {foundVisitor.lastVisitAt && (
                      <span className="block text-muted-foreground">
                        Last entry: {formatDateTime(foundVisitor.lastVisitAt)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`/api/privacy/export?visitorId=${foundVisitor.id}&format=json`}
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border text-muted-foreground text-xs font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-info" />
                    Export Subject Data (JSON)
                  </a>

                  <a
                    href={`/api/privacy/export?visitorId=${foundVisitor.id}&format=pdf`}
                    download
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card hover:bg-muted border border-border text-muted-foreground text-xs font-semibold transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-primary" />
                    Export Subject Report (PDF)
                  </a>

                  <button
                    type="button"
                    onClick={() => triggerEraseVisitor(foundVisitor.id, foundVisitor.name)}
                    disabled={erasing}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-destructive/10 hover:bg-destructive border border-destructive/30 text-destructive text-xs font-bold transition-colors ml-auto"
                  >
                    {erasing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserX className="w-3.5 h-3.5" />}
                    Erase Subject PII
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 3: Consent Audit Records */}
          <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-success" />
                  Consent Audit Log (DPDP Act 2023)
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Immutable record of visitor consent captured at kiosk and invitation check-in.
                </p>
              </div>
              <button
                type="button"
                onClick={fetchConsents}
                disabled={loadingConsents}
                className="p-2 rounded-xl bg-card hover:bg-muted text-muted-foreground transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingConsents ? "animate-spin" : ""}`} />
              </button>
            </div>

            {loadingConsents ? (
              <div className="p-8 text-center text-muted-foreground text-xs">Loading consent entries...</div>
            ) : consents.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-xs">No consent logs recorded yet.</div>
            ) : (
              <div className="space-y-2">
                {consents.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-card border border-border flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-semibold text-foreground">{c.visitorName}</span>
                      <span className="text-[11px] text-muted-foreground block">
                        {c.visitorPhone || c.visitorEmail || "Direct Check-In"} • Policy {c.version}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-success font-semibold text-[11px] block">Consent Granted</span>
                      <span className="text-[10px] text-muted-foreground">{formatDateTime(c.consentedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 9: Background Jobs & Workers */}
      {activeTab === "WORKERS" && (
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-6">
          <div className="border-b border-border pb-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Cpu className="w-4 h-4 text-primary" />
              Automated Background Workers & Cron Jobs
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Execute recurring lifecycle tasks on-demand, including data retention purges and overdue checkouts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {/* Worker 1: Data Retention */}
            <div className="p-5 rounded-2xl bg-card border border-border space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-foreground text-sm">Data Retention Purge</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary border border-primary/30">
                    Cron Daily 02:00
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed text-[11px]">
                  Purges biometric photos older than {policyData.retentionPhotosDays} days, signatures older than {policyData.retentionSignaturesDays} days, and anonymizes inactive visitor profiles while preserving analytics.
                </p>
              </div>

              {workerMessages["Data Retention Purge"] && (
                <div className="p-2.5 rounded-xl bg-card border border-border text-muted-foreground text-[11px]">
                  {workerMessages["Data Retention Purge"]}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleRunWorker("Data Retention Purge", "/api/cron/data-retention")}
                disabled={workerRunning !== null}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {workerRunning === "Data Retention Purge" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Run Purge Now
              </button>
            </div>

            {/* Worker 2: Auto-Checkout */}
            <div className="p-5 rounded-2xl bg-card border border-border space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-foreground text-sm">Overstay Auto-Checkout</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary border border-primary/30">
                    Cron Daily 23:00
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed text-[11px]">
                  Scans open visits exceeding {policyData.maxVisitDurationHours} hours and marks them as auto-checked-out with departure security logs.
                </p>
              </div>

              {workerMessages["Auto Checkout"] && (
                <div className="p-2.5 rounded-xl bg-card border border-border text-muted-foreground text-[11px]">
                  {workerMessages["Auto Checkout"]}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleRunWorker("Auto Checkout", "/api/cron/auto-checkout")}
                disabled={workerRunning !== null}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {workerRunning === "Auto Checkout" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Run Auto-Checkout Now
              </button>
            </div>

            {/* Worker 3: Daily Activity Report */}
            <div className="p-5 rounded-2xl bg-card border border-border space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-foreground text-sm">Daily Activity Digest</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary border border-primary/30">
                    Cron Daily 19:30
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed text-[11px]">
                  Aggregates total visitors, security flags, approvals, and badge issues, emailing an executive summary report to facility administrators.
                </p>
              </div>

              {workerMessages["Daily Activity Digest"] && (
                <div className="p-2.5 rounded-xl bg-card border border-border text-muted-foreground text-[11px]">
                  {workerMessages["Daily Activity Digest"]}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleRunWorker("Daily Activity Digest", "/api/cron/daily-report")}
                disabled={workerRunning !== null}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {workerRunning === "Daily Activity Digest" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Dispatch Daily Digest Now
              </button>
            </div>

            {/* Worker 4: Imminent Reminders */}
            <div className="p-5 rounded-2xl bg-card border border-border space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-foreground text-sm">Imminent Visit Reminders</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary border border-primary/30">
                    Cron Every 15 Min
                  </span>
                </div>
                <p className="text-muted-foreground leading-relaxed text-[11px]">
                  Sends proactive reminders to hosts whose scheduled visitor arrivals are starting within the next 30 minutes.
                </p>
              </div>

              {workerMessages["Imminent Visit Reminders"] && (
                <div className="p-2.5 rounded-xl bg-card border border-border text-muted-foreground text-[11px]">
                  {workerMessages["Imminent Visit Reminders"]}
                </div>
              )}

              <button
                type="button"
                onClick={() => handleRunWorker("Imminent Visit Reminders", "/api/cron/imminent-reminders")}
                disabled={workerRunning !== null}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {workerRunning === "Imminent Visit Reminders" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                Trigger Reminders Check
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reusable Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmText={confirmDialog.confirmText}
        variant={confirmDialog.variant}
        onConfirm={confirmDialog.onConfirm}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
