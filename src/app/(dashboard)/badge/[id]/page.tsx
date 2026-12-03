import React from "react";
import prisma from "@/lib/db";
import { requirePagePermission } from "@/lib/rbac";
import { notFound } from "next/navigation";
import { BadgeCard } from "@/components/visitor/BadgeCard";
import { formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

export default async function BadgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requirePagePermission("visitors.read");
  const t = await getTranslations("checkinDesk");
  const badgeT = await getTranslations("checkin");

  if (!user.organizationId) {
    notFound();
  }

  const checkIn = await prisma.checkIn.findFirst({
    where: {
      id,
      visitor: { organizationId: user.organizationId },
    },
    include: {
      visitor: { include: { visitorType: true } },
      hostEmployee: { include: { user: true, office: true } },
      badges: { take: 1 },
    },
  });

  if (!checkIn) {
    notFound();
  }

  const badgeData = {
    badgeNumber: checkIn.badgeNumber || checkIn.id,
    visitorName: checkIn.visitor?.name || badgeT("visitor"),
    visitorCompany: checkIn.visitor?.company || badgeT("guest"),
    visitorTypeName: checkIn.visitor?.visitorType?.name || badgeT("visitor"),
    badgeColor: checkIn.visitor?.visitorType?.badgeColor || "hsl(var(--primary))",
    hostName: checkIn.hostEmployee?.user?.name || badgeT("host"),
    hostOffice: checkIn.hostEmployee?.office?.name || badgeT("campusSuite"),
    photoUrl: checkIn.photoUrl || checkIn.visitor?.avatarUrl || null,
    issueDate: formatDateTime(checkIn.checkInTime),
    token: checkIn.badgeNumber || checkIn.id,
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title={t("badge")}
        breadcrumbs={[
          { label: t("visitorsBreadcrumb"), href: "/visitors" },
          { label: t("badge") },
        ]}
      />
      <Card className="flex flex-col items-center rounded-2xl p-4 sm:p-8">
        <BadgeCard data={badgeData} />
      </Card>
    </div>
  );
}
