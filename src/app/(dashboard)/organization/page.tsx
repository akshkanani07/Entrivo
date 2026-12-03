import React from "react";
import prisma from "@/lib/db";
import { requirePagePermission } from "@/lib/rbac";
import {
  Building2,
  MapPin,
  Clock,
  Shield,
  Layers,
  Users,
  Briefcase,
  Plus,
  CheckCircle2,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function OrganizationPage() {
  const user = await requirePagePermission("org.manage");
  const orgId = user.organizationId;

  if (!orgId) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        No organization associated with this account.
      </div>
    );
  }

  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    include: {
      branches: {
        include: {
          offices: {
            include: { meetingRooms: true, employees: true },
          },
        },
      },
      departments: {
        include: { employees: true },
      },
      visitorTypes: true,
      settings: true,
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
            Workplace Organization Setup
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Enterprise structure: Multi-branch campuses, offices, departments, security policies, and working hours.
          </p>
        </div>
      </div>

      {/* Profile & Campus Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Company Card */}
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center font-bold text-primary-foreground text-lg shadow-glow">
              {org?.name.charAt(0) || "E"}
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">{org?.name}</h2>
              <span className="text-[11px] text-primary font-mono">slug: {org?.slug}</span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-muted-foreground border-t border-border pt-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Domain:</span>
              <span className="font-semibold text-muted-foreground">{org?.domain || "entrivo.com"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Location:</span>
              <span className="text-muted-foreground">{org?.city}, {org?.country}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Working Hours:</span>
              <span className="font-mono text-info">{org?.workingHours}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Contact:</span>
              <span className="text-muted-foreground">{org?.contactEmail}</span>
            </div>
          </div>

          <div className="p-3 bg-card rounded-xl border border-border text-xs space-y-1">
            <span className="text-muted-foreground font-semibold block uppercase text-[10px]">Campus Address:</span>
            <p className="text-muted-foreground">{org?.address}</p>
          </div>
        </div>

        {/* Departments Breakdown */}
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary" />
              Departments ({org?.departments.length || 0})
            </h3>
          </div>

          <div className="space-y-2">
            {org?.departments.map((dept) => (
              <div
                key={dept.id}
                className="p-3 rounded-xl bg-card/70 border border-border flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-bold text-foreground block">{dept.name}</span>
                  <span className="text-[10px] text-muted-foreground font-mono">{dept.code}</span>
                </div>
                <span className="text-xs text-muted-foreground font-mono">
                  {dept.employees.length} hosts
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Visitor Policies */}
        <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
            <Shield className="w-4 h-4 text-success" />
            Check-In & Security Policies
          </h3>

          <div className="space-y-2.5 text-xs text-muted-foreground">
            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-card/60 border border-border">
              <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block text-foreground">Government ID Required</strong>
                <p className="text-[11px] text-muted-foreground">All guests must present ID proof during entry</p>
              </div>
            </div>

            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-card/60 border border-border">
              <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block text-foreground">Digital Pass & Badge Protocol</strong>
                <p className="text-[11px] text-muted-foreground">Visitors must wear physical or digital badges</p>
              </div>
            </div>

            <div className="flex items-start gap-2 p-2.5 rounded-xl bg-card/60 border border-border">
              <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0 mt-0.5" />
              <div>
                <strong className="block text-foreground">Real-Time Host Escort</strong>
                <p className="text-[11px] text-muted-foreground">Hosts must escort vendors and interviewees</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Branches & Offices Section */}
      <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Building2 className="w-4 h-4 text-info" />
              Campus Branches & Facility Offices
            </h3>
            <p className="text-xs text-muted-foreground">Configured premises, buildings, floors, and meeting rooms</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {org?.branches.map((b) => (
            <div key={b.id} className="p-5 rounded-2xl bg-card/80 border border-border space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-sm font-bold text-foreground">{b.name}</h4>
                  <p className="text-xs text-muted-foreground">{b.address}</p>
                </div>
                <span className="text-xs font-mono font-bold text-info bg-info/10 px-2 py-0.5 rounded border border-info/30">
                  {b.code}
                </span>
              </div>

              <div className="space-y-2 pt-2 border-t border-border">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Offices & Floors ({b.offices.length}):
                </span>
                {b.offices.map((off) => (
                  <div key={off.id} className="p-2.5 rounded-xl bg-card/60 border border-border text-xs space-y-1">
                    <div className="flex justify-between font-semibold text-muted-foreground">
                      <span>{off.name}</span>
                      <span className="text-muted-foreground text-[10px]">{off.floor} • {off.building}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Rooms: {off.meetingRooms.map((r) => `${r.name} (${r.capacity} seats)`).join(", ") || "None"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
