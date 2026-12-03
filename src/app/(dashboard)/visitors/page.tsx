import React from "react";
import prisma from "@/lib/db";
import { can, requirePagePermission } from "@/lib/rbac";
import Link from "next/link";
import { UserPlus, Mail } from "lucide-react";
import { formatTime } from "@/lib/utils";
import { VisitorsClientList } from "./VisitorsClientList";
import { maskIdNumber } from "@/lib/preregistration";
import { PageHeader } from "@/components/ui/PageHeader";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/Button";
import { isActiveVisit } from "@/lib/visit-predicates";

export const dynamic = "force-dynamic";

export default async function VisitorsPage() {
  const t = await getTranslations("visitorList");
  const user = await requirePagePermission("visitors.read");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-muted-foreground">
        {t("noOrganization")}
      </div>
    );
  }

  const visitors = await prisma.visitor.findMany({
    where: { organizationId: orgId },
    include: {
      visitorType: true,
      checkIns: {
        orderBy: { checkInTime: "desc" },
      take: 5,
        where: { deletedAt: null },
        include: {
          checkOut: true,
          hostEmployee: {
            include: { user: true, office: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const visitorTypes = await prisma.visitorType.findMany({
    where: { organizationId: orgId },
  });

  const formattedVisitors = visitors.map((v) => {
    const latest = v.checkIns[0];
    const isCheckedIn = latest ? isActiveVisit(latest.status, latest.checkOut?.checkOutTime) : false;

    return {
      id: v.id,
      visitorTypeId: v.visitorTypeId,
      name: v.name,
      email: v.email,
      phone: v.phone,
      company: v.company,
      avatarUrl: v.avatarUrl,
      idProofType: v.idProofType,
      idProofNumber:
        v.idProofNumberMasked ||
        (v.idProofNumber
          ? v.idProofNumber.includes(":")
            ? t("storedSecurely")
            : maskIdNumber(v.idProofNumber)
          : null),
      isBlacklisted: v.isBlacklisted,
      isVip: v.isVip,
      isRegularVendor: v.isRegularVendor,
      blacklistReason: v.blacklistReason,
      typeName: v.visitorType?.name ?? null,
      isCheckedIn,
      visitStatus: latest?.status ?? null,
      activeCheckInId: isCheckedIn && latest ? latest.id : null,
      activeBadgeNumber: isCheckedIn && latest ? latest.badgeNumber : null,
      checkInTime: latest ? formatTime(latest.checkInTime) : null,
      lastVisitAt: latest?.checkInTime.toISOString() ?? null,
      hostName: latest?.hostEmployee?.user?.name ?? null,
      lastVisits: v.checkIns.map((checkIn) => ({
        id: checkIn.id,
        checkInTime: checkIn.checkInTime.toISOString(),
        checkOutTime: checkIn.checkOut?.checkOutTime?.toISOString() ?? null,
        status: checkIn.status,
        badgeNumber: checkIn.badgeNumber,
        hostName: checkIn.hostEmployee?.user?.name ?? null,
      })),
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            {can(user, "visitors.write") && <Button asChild className="min-h-11"><Link href="/visitors/new"><UserPlus aria-hidden="true" className="h-4 w-4" />{t("registerWalkin")}</Link></Button>}
            {can(user, "invitations.create") && <Button asChild variant="outline" className="min-h-11"><Link href="/invitations/new"><Mail aria-hidden="true" className="h-4 w-4" />{t("inviteVisitor")}</Link></Button>}
          </>
        }
      />
      <VisitorsClientList
        initialVisitors={formattedVisitors}
        visitorTypes={visitorTypes}
        canManageVisitors={can(user, "visitors.write")}
        canDeleteVisitors={can(user, "visitors.delete")}
        canManageBlacklist={can(user, "blacklist.manage")}
        canInvite={can(user, "invitations.create")}
      />
    </div>
  );
}
