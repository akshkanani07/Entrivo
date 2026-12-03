import React from "react";
import prisma from "@/lib/db";
import { can, requireAnyPagePermission } from "@/lib/rbac";
import { Prisma } from "@prisma/client";
import Link from "next/link";
import { Plus, ClipboardCheck } from "lucide-react";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function InvitationsPage() {
  const user = await requireAnyPagePermission(["invitations.read.all", "invitations.read.own"]);
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No organization associated with this account.
      </div>
    );
  }

  const where: Prisma.InvitationWhereInput = { organizationId: orgId };
  if (user.role === "EMPLOYEE" && user.employeeId) {
    where.hostEmployeeId = user.employeeId;
  }

  const invitations = await prisma.invitation.findMany({
    where,
    include: {
      visitor: { include: { visitorType: true } },
      hostEmployee: { include: { user: true } },
      meetingRoom: true,
      preRegistrations: { select: { status: true, completeness: true, visitorId: true } },
      visitors: { select: { visitorId: true } },
    },
    orderBy: { scheduledDate: "asc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            Visitor Invitations & Passes
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Pre-register guests, generate digital entry QR passes, and automate guest arrival notifications.
          </p>
        </div>

        <Link
          href="/preregistrations"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-muted hover:bg-muted text-primary text-xs font-semibold border border-border transition-all"
        >
          <ClipboardCheck className="w-4 h-4" />
          Review queue
        </Link>
        <Link
          href="/invitations/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold shadow-glow transition-all"
        >
          <Plus className="w-4 h-4" />
          Send New Invitation
        </Link>
        {can(user, "invitations.create") && (
          <Link href="/invitations/group" className="rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground">
            Group invitation
          </Link>
        )}
        {can(user, "invitations.series.manage") && (
          <Link href="/invitations/series" className="rounded-xl border border-primary/30 bg-primary/10 px-4 py-2 text-xs font-semibold text-primary">
            Recurring visits
          </Link>
        )}
        {can(user, "invitations.bulk") && (
          <Link href="/invitations/bulk" className="rounded-xl border border-border bg-muted px-4 py-2 text-xs font-semibold text-muted-foreground">
            Bulk CSV
          </Link>
        )}
      </div>

      {/* Invitations Table */}
      <div className="glass-card rounded-2xl border border-primary/30 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-card/80 border-b border-border text-muted-foreground font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Visitor</th>
                <th className="py-3 px-4">Host Employee</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Meeting Room</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Pre-registration</th>
                <th className="py-3 px-4">Pass</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {invitations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    No visitor invitations created yet. Click &quot;Send New Invitation&quot; to start.
                  </td>
                </tr>
              ) : (
                invitations.map((inv) => {
                  const preregistration = inv.preRegistrations.find((item) => item.visitorId === inv.visitorId);
                  return (
                  <tr key={inv.id} className="hover:bg-card/40 transition-colors">
                    {/* Visitor */}
                    <td className="py-3.5 px-4">
                      <div>
                        <Link
                          href={`/invitations/${inv.id}`}
                          className="block font-bold text-primary hover:text-primary hover:underline"
                        >
                          {inv.visitor.name}
                        </Link>
                        <span className="text-[11px] text-muted-foreground">{inv.visitor.company}</span>
                        <span className="text-[10px] text-muted-foreground font-mono">{inv.visitor.phone}</span>
                        {inv.visitors.length > 1 && <span className="mt-1 block text-[10px] text-primary">+ {inv.visitors.length - 1} more visitors</span>}
                      </div>
                    </td>

                    {/* Host */}
                    <td className="py-3.5 px-4 font-semibold text-muted-foreground">
                      {inv.hostEmployee.user.name}
                    </td>

                    {/* Date & Time */}
                    <td className="py-3.5 px-4">
                      <div className="space-y-0.5">
                        <span className="text-muted-foreground font-semibold block">
                          {formatDate(inv.scheduledDate)}
                        </span>
                        <span className="text-[10px] font-mono text-info">
                          {inv.startTime} - {inv.endTime}
                        </span>
                      </div>
                    </td>

                    {/* Meeting Room */}
                    <td className="py-3.5 px-4 text-muted-foreground">
                      {inv.meetingRoom?.name || "General Reception Lounge"}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          inv.status === "COMPLETED"
                            ? "bg-success/10 text-success border border-success/30"
                            : inv.status === "APPROVED"
                            ? "bg-primary/10 text-primary border border-primary/30"
                            : "bg-warning/10 text-warning border border-warning/30"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      {preregistration ? (
                        <div className="min-w-28">
                          <span className="text-[10px] font-semibold text-muted-foreground">
                            {preregistration.status.replace("_", " ")} · {preregistration.completeness}%
                          </span>
                          <div
                            className="mt-1 h-1.5 rounded-full bg-muted"
                            role="progressbar"
                            aria-label="Pre-registration completeness"
                            aria-valuenow={preregistration.completeness}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className="h-full rounded-full bg-primary/100"
                              style={{ width: `${preregistration.completeness}%` }}
                            />
                          </div>
                        </div>
                      ) : <span className="text-[10px] text-muted-foreground">Not linked</span>}
                    </td>

                    {/* Pass access is kept on the authorized invitation detail page. */}
                    <td className="py-3.5 px-4 text-[11px] text-muted-foreground">
                      Protected pass
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/invitations/${inv.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-muted hover:bg-muted text-primary border border-border text-xs font-semibold transition-colors"
                      >
                        <span>Details</span>
                      </Link>
                      {inv.visitors.length > 1 && (
                        <Link href={`/invitations/${inv.id}/group`} className="ml-2 inline-flex items-center rounded-lg border border-border px-3 py-1 text-xs text-muted-foreground">
                          Group check-in
                        </Link>
                      )}
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
