import prisma from "@/lib/db";
import { requirePagePermission } from "@/lib/rbac";
import { getTranslations } from "next-intl/server";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const t = await getTranslations("dashboard");
  const user = await requirePagePermission("dashboard.view");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <Card variant="bordered" role="status">
        <EmptyState
          title={t("noOrganizationTitle")}
          description={t("noOrganizationDescription")}
        />
      </Card>
    );
  }

  const branches = await prisma.branch.findMany({
    where: { organizationId: orgId, deletedAt: null },
    select: { id: true, name: true, code: true },
    orderBy: { name: "asc" },
  });

  return (
    <DashboardClient
      branches={branches}
      userRole={user.role}
      userId={user.id}
      userName={user.name}
    />
  );
}
