import React from "react";
import prisma from "@/lib/db";
import { requirePagePermission } from "@/lib/rbac";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { SecurityGateClient } from "./SecurityGateClient";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { ShieldAlert } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await requirePagePermission("securityLogs.read");
  const t = await getTranslations("securityDesk");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <Card className="rounded-2xl border-border bg-card/80 shadow-sm" role="status">
        <EmptyState
          title={t("noOrganizationTitle")}
          description={t("noOrganizationDescription")}
          icon={<ShieldAlert aria-hidden="true" className="h-6 w-6" />}
        />
      </Card>
    );
  }

  try {
    const [blacklists, securityLogs, activeCount] = await Promise.all([
      prisma.blacklistVisitor.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.securityLog.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.checkIn.count({
        where: {
          status: "CHECKED_IN",
          visitor: { organizationId: orgId },
        },
      }),
    ]);

    return (
      <div className="space-y-6">
        <PageHeader
          title={t("pageTitle")}
          description={t("pageDescription")}
        />
        <Card className="flex flex-col gap-3 rounded-2xl border-border bg-card/80 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{t("nextStepTitle")}</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{t("nextStepDescription")}</p>
          </div>
          <Button asChild size="touch" className="min-h-11 shrink-0 rounded-xl">
            <Link href="/checkin">{t("openCheckinDesk")}</Link>
          </Button>
        </Card>

        <SecurityGateClient
          blacklists={blacklists}
          securityLogs={securityLogs}
          activeCount={activeCount}
        />
      </div>
    );
  } catch {
    return (
      <Card className="rounded-2xl border-border bg-card/80 shadow-sm" role="alert">
        <EmptyState
          title={t("dataLoadErrorTitle")}
          description={t("dataLoadErrorDescription")}
          icon={<ShieldAlert aria-hidden="true" className="h-6 w-6" />}
          actions={
            <Button asChild size="touch" className="min-h-11 rounded-xl">
              <Link href="/security">{t("retryLoad")}</Link>
            </Button>
          }
        />
      </Card>
    );
  }
}
