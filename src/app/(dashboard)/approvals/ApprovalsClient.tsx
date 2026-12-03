"use client";

import React, { useState } from "react";
import { CheckCircle2, XCircle, Clock, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { StatusPill } from "@/components/ui/StatusPill";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface ApprovalItem {
  id: string;
  invitationId: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  step: string;
  isWalkIn: boolean;
  escalatedAt: string | null;
  visitorName: string;
  visitorNames: string[];
  visitorCompany?: string | null;
  visitorType: string;
  hostName: string;
  purpose: string;
  date: string;
  time: string;
  room: string;
  createdAt: string;
}

export function ApprovalsClient({ initialApprovals }: { initialApprovals: ApprovalItem[] }) {
  const router = useRouter();
  const [approvals, setApprovals] = useState<ApprovalItem[]>(initialApprovals);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleAction = async (approvalId: string, action: "APPROVED" | "REJECTED") => {
    setLoadingId(approvalId);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalId, action }),
      });

      if (res.ok) {
        setApprovals((prev) =>
          prev.map((a) => (a.id === approvalId ? { ...a, status: action } : a))
        );
        router.refresh();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const pendingList = approvals.filter((a) => a.status === "PENDING");
  const historyList = approvals.filter((a) => a.status !== "PENDING");

  return (
    <div className="space-y-6">
      {/* Pending Section */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Clock className="w-4 h-4 text-warning" />
            Pending Action Queue ({pendingList.length})
          </h2>
        </div>

        {pendingList.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            No pending approval requests. All visitor requests are up to date!
          </div>
        ) : (
          <div className="space-y-3">
            {pendingList.map((app) => (
              <div
                key={app.id}
                className="p-4 rounded-xl bg-muted border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground text-sm">{app.visitorName}</span>
                    <Badge tone="neutral" className="text-[9px] uppercase">{app.visitorType}</Badge>
                    {app.isWalkIn && <StatusPill tone="info">Walk-in</StatusPill>}
                    {app.escalatedAt && <StatusPill tone="danger">Escalated</StatusPill>}
                    <span className="text-xs text-muted-foreground">({app.visitorCompany})</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Host: <strong className="text-foreground">{app.hostName}</strong> • {formatDate(app.date)} at {app.time}
                  </p>
                  <p className="text-xs text-muted-foreground font-medium">Purpose: {app.purpose}</p>
                  {app.visitorNames.length > 1 && (
                    <p className="text-xs text-muted-foreground">Group: {app.visitorNames.join(", ")}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <Button variant="destructive" size="sm"
                    onClick={() => handleAction(app.id, "REJECTED")}
                    disabled={loadingId === app.id}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Decline
                  </Button>
                  <Button variant="default" size="sm"
                    onClick={() => handleAction(app.id, "APPROVED")}
                    disabled={loadingId === app.id}
                  >
                    {loadingId === app.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Approve Entry
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* History Section */}
      <section className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <h2 className="text-sm font-bold text-foreground">Approval History</h2>
        {historyList.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">No past approvals yet.</div>
        ) : (
          <div className="space-y-2">
            {historyList.map((app) => (
              <div
                key={app.id}
                className="p-3 rounded-xl bg-muted border border-border flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-foreground">{app.visitorName}</span>
                  <span className="text-muted-foreground ml-2">Host: {app.hostName}</span>
                </div>
                <StatusPill tone={app.status === "APPROVED" ? "success" : "danger"}>
                  {app.status}
                </StatusPill>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
