import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "crypto";
import prisma from "@/lib/db";
import { KioskClientView } from "./KioskClientView";
import { checkScheduleAndHolidayPolicy, getOrgPolicy } from "@/lib/settings-registry";
import { Clock, CalendarX, Building2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/Card";

export const dynamic = "force-dynamic";

export default async function KioskPage() {
  const t = await getTranslations("kiosk");
  const cookieStore = await cookies();
  const rawToken = cookieStore.get("kiosk_token")?.value;

  // If kiosk token cookie is missing, redirect immediately to the hardware pairing page
  if (!rawToken || rawToken.length < 32) {
    redirect("/kiosk/pair");
  }

  // Look up kiosk by SHA-256 hash of device token
  const deviceTokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const kiosk = await prisma.kiosk.findUnique({
    where: { deviceTokenHash },
    include: {
      organization: {
        include: {
          visitorTypes: true,
          employees: {
            include: {
              user: { select: { name: true, email: true } },
              department: true,
              office: true,
            },
          },
        },
      },
    },
  });

  const now = new Date();
  if (!kiosk || !kiosk.isActive || (kiosk.expiresAt && kiosk.expiresAt < now)) {
    redirect("/kiosk/pair");
  }

  const org = kiosk.organization;

  const [{ policy }, scheduleCheck] = await Promise.all([
    getOrgPolicy(org.id),
    checkScheduleAndHolidayPolicy(org.id, new Date()),
  ]);
  if (!scheduleCheck.canProceed) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 text-foreground">
        <Card className="w-full max-w-xl space-y-6 rounded-2xl p-6 text-center shadow-lg sm:p-10">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-warning/10 text-warning">
            {scheduleCheck.isHoliday
              ? <CalendarX aria-hidden="true" className="size-8" />
              : <Clock aria-hidden="true" className="size-8" />}
          </div>

          <div className="space-y-3">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-sm font-medium text-muted-foreground">
              <Building2 aria-hidden="true" className="size-4 text-primary" />
              <span>{org.name}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {scheduleCheck.isHoliday ? t("closedHolidayTitle") : t("closedTitle")}
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              {scheduleCheck.reason || t("closedFallback")}
            </p>
          </div>

          <div className="space-y-1 rounded-2xl bg-muted/70 p-5 text-left">
            <p className="font-semibold text-foreground">{t("closedAssistanceTitle")}</p>
            <p className="text-sm leading-6 text-muted-foreground">{t("closedAssistanceDescription")}</p>
          </div>

          <p className="text-xs text-muted-foreground">
            {kiosk.name} <span aria-hidden="true">·</span> {t("terminalActive")}
          </p>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <KioskClientView
        orgName={org.name}
        kioskName={kiosk.name}
        employees={org.employees}
        visitorTypes={org.visitorTypes}
        policy={policy}
      />
    </main>
  );
}
