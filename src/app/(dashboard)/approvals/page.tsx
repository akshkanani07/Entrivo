import React from "react";
import type { Prisma } from "@prisma/client";
import prisma from "@/lib/db";
import { requirePagePermission } from "@/lib/rbac";
import { ApprovalsClient } from "./ApprovalsClient";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const user = await requirePagePermission("approvals.act");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No organization associated with this account.
      </div>
    );
  }

  const whereClause: Prisma.ApprovalWhereInput = {
    invitation: { organizationId: orgId },
  };

  if (user.role === "EMPLOYEE" && user.employeeId) {
    whereClause.approverId = user.employeeId;
  }

  const approvals = await prisma.approval.findMany({
    where: whereClause,
    include: {
      invitation: {
        include: {
          visitor: { include: { visitorType: true } },
          visitors: {
            include: { visitor: { select: { name: true } } },
            orderBy: { createdAt: "asc" },
          },
          hostEmployee: { include: { user: true } },
          meetingRoom: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formattedApprovals = approvals.map((app) => ({
    id: app.id,
    invitationId: app.invitationId,
    status: app.status,
    step: app.step,
    isWalkIn: app.invitation.isWalkIn,
    escalatedAt: app.escalatedAt?.toISOString() ?? null,
    visitorName: app.invitation.visitor.name,
    visitorNames: app.invitation.visitors.map((member) => member.visitor.name),
    visitorCompany: app.invitation.visitor.company,
    visitorType: app.invitation.visitor.visitorType?.name || "Guest",
    hostName: app.invitation.hostEmployee.user.name,
    purpose: app.invitation.purpose,
    date: app.invitation.scheduledDate.toISOString(),
    time: `${app.invitation.startTime} - ${app.invitation.endTime}`,
    room: app.invitation.meetingRoom?.name || "Suite Alpha",
    createdAt: app.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
          Visitor Approvals Workflow
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Review, approve, or decline upcoming high-security and VIP visitor access requests.
        </p>
      </div>

      <ApprovalsClient initialApprovals={formattedApprovals} />
    </div>
  );
}
