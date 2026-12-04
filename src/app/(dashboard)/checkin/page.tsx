import React, { Suspense } from "react";
import prisma from "@/lib/db";
import { can, requirePagePermission } from "@/lib/rbac";
import { CheckinLoadError, CheckinTerminalClient } from "./CheckinTerminalClient";
import { PageHeader } from "@/components/ui/PageHeader";
import { NextStepHint } from "@/components/ui/NextStepHint";
import { Skeleton } from "@/components/ui/Feedback";
import { getOrgPolicy } from "@/lib/settings-registry";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

async function getDeskData(orgId: string, startOfToday: Date, endOfToday: Date) {
  const scheduledInvitations = await prisma.invitation.findMany({
    where: {
      scheduledDate: { gte: startOfToday, lte: endOfToday },
      status: "APPROVED",
      organizationId: orgId,
    },
    include: {
      visitor: { include: { visitorType: true, vehicles: { orderBy: { createdAt: "desc" } } } },
      hostEmployee: { include: { user: true, office: true } },
      meetingRoom: true,
    },
    orderBy: { startTime: "asc" },
  });

  const activeCheckIns = await prisma.checkIn.findMany({
    where: {
      status: "CHECKED_IN",
      visitor: { organizationId: orgId },
    },
    include: {
      visitor: { include: { visitorType: true } },
      hostEmployee: { include: { user: true } },
    },
    orderBy: { checkInTime: "desc" },
  });
  const parkingSlots = await prisma.parkingSlot.findMany({
    where: {
      isActive: true,
      lot: { organizationId: orgId, isActive: true },
      assignments: {
        none: {
          status: { in: ["RESERVED", "OCCUPIED", "OVERSTAY"] },
          reservedFrom: { lt: endOfToday },
          reservedUntil: { gt: startOfToday },
        },
      },
    },
    select: { id: true, code: true, type: true, lot: { select: { name: true } } },
    orderBy: [{ lot: { name: "asc" } }, { code: "asc" }],
  });
  const [pendingWalkins, { policy }] = await Promise.all([
    prisma.invitation.findMany({
      where: { organizationId: orgId, isWalkIn: true, status: "PENDING" },
      include: {
        visitor: true,
        hostEmployee: { include: { user: true } },
        approvals: {
          where: { status: "PENDING" },
          select: { escalatedAt: true },
          take: 1,
        },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
    getOrgPolicy(orgId),
  ]);
  return { scheduledInvitations, activeCheckIns, parkingSlots, pendingWalkins, policy };
}

export default async function CheckinDeskPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const user = await requirePagePermission("checkin.perform");
  const t = await getTranslations("checkinDesk");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        {t("noOrganization")}
      </div>
    );
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);
  const initialToken = typeof resolvedParams.token === "string" ? resolvedParams.token : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        breadcrumbs={[
          { label: t("visitorsBreadcrumb"), href: "/visitors" },
          { label: t("deskBreadcrumb") },
        ]}
      />
      <NextStepHint>
        {t("nextStepHint")}
      </NextStepHint>
      <Suspense fallback={<CheckinDeskSkeleton label={t("loading")} />}>
        <CheckinDeskContent
          orgId={orgId}
          startOfToday={startOfToday}
          endOfToday={endOfToday}
          initialToken={initialToken}
          canOverrideCompliance={can(user, "compliance.override")}
          canOverrideWalkin={can(user, "walkin.override")}
        />
      </Suspense>
    </div>
  );
}

function CheckinDeskSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} aria-busy="true" className="space-y-4">
      <div className="flex flex-wrap gap-3 rounded-xl border border-border bg-card p-3">
        <Skeleton className="h-12 w-28 rounded-lg" />
        <Skeleton className="h-12 w-28 rounded-lg" />
        <Skeleton className="ml-auto h-12 w-40 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="space-y-4 rounded-xl border border-border bg-card p-5">
            <Skeleton className="h-5 w-2/5 rounded-lg" />
            <Skeleton className="h-4 w-3/5 rounded-lg" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function CheckinDeskContent({
  orgId,
  startOfToday,
  endOfToday,
  initialToken,
  canOverrideCompliance,
  canOverrideWalkin,
}: {
  orgId: string;
  startOfToday: Date;
  endOfToday: Date;
  initialToken?: string;
  canOverrideCompliance: boolean;
  canOverrideWalkin: boolean;
}) {
  const t = await getTranslations("checkinDesk");
  let deskData: Awaited<ReturnType<typeof getDeskData>>;
  try {
    deskData = await getDeskData(orgId, startOfToday, endOfToday);
  } catch {
    return <CheckinLoadError />;
  }
  const { scheduledInvitations, activeCheckIns, parkingSlots, pendingWalkins, policy } = deskData;

  const formattedScheduled = scheduledInvitations.map((inv) => ({
    id: inv.id,
    token: inv.qrToken,
    visitorName: inv.visitor.name,
    company: inv.visitor.company || t("independent"),
    phone: inv.visitor.phone,
    email: inv.visitor.email,
    typeName: inv.visitor.visitorType?.name || t("guest"),
    hostName: inv.hostEmployee.user.name,
    office: inv.hostEmployee.office?.name,
    room: inv.meetingRoom?.name || t("generalLounge"),
    time: `${inv.startTime} - ${inv.endTime}`,
    purpose: inv.purpose,
    isBlacklisted: inv.visitor.isBlacklisted,
    blacklistReason: inv.visitor.blacklistReason,
    vehicleId: inv.visitor.vehicles[0]?.id ?? null,
    vehicleType: inv.visitor.vehicles[0]?.type ?? null,
    visitorId: inv.visitor.id,
    vehicles: inv.visitor.vehicles.map((vehicle) => ({
      id: vehicle.id,
      plateDisplay: vehicle.plateDisplay,
      type: vehicle.type,
    })),
  }));
  const formattedActive = activeCheckIns.map((checkIn) => ({
    id: checkIn.id,
    badgeNumber: checkIn.badgeNumber || t("badgeFallback"),
    visitorName: checkIn.visitor.name,
    company: checkIn.visitor.company || t("guest"),
    hostName: checkIn.hostEmployee.user.name,
    checkInTime: checkIn.checkInTime.toISOString(),
  }));

  return (
    <CheckinTerminalClient
      scheduledInvitations={formattedScheduled}
      activeCheckIns={formattedActive}
      pendingWalkins={pendingWalkins.map((invitation) => ({
        id: invitation.id,
        visitorName: invitation.visitor.name,
        company: invitation.visitor.company || t("independent"),
        hostName: invitation.hostEmployee.user.name,
        createdAt: invitation.createdAt.toISOString(),
        escalatedAt: invitation.approvals[0]?.escalatedAt?.toISOString() ?? null,
      }))}
      parkingSlots={parkingSlots.map((slot) => ({
        id: slot.id,
        label: `${slot.lot.name} / ${slot.code} (${slot.type})`,
        type: slot.type,
      }))}
      initialToken={initialToken}
      canOverrideCompliance={canOverrideCompliance}
      canOverrideWalkin={canOverrideWalkin}
      walkinApprovalMode={policy.walkinApprovalMode}
    />
  );
}
