"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Printer, ShieldCheck, Building2, Calendar, UserCheck } from "lucide-react";
import { generateQRCodeDataUrl } from "@/lib/qr-client";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

export interface BadgeData {
  badgeNumber: string;
  visitorName: string;
  visitorCompany?: string | null;
  visitorTypeName?: string | null;
  badgeColor?: string;
  hostName: string;
  hostOffice?: string | null;
  photoUrl?: string | null;
  issueDate: string;
  token?: string;
  parkingSlot?: string;
}

export function BadgeCard({ data }: { data: BadgeData }) {
  const t = useTranslations("checkin");
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    if (!data) return;
    let active = true;
    setQrCodeUrl("");
    setQrError(false);
    const qrPayload = data.token || data.badgeNumber;
    generateQRCodeDataUrl(qrPayload)
      .then((url) => {
        if (active) setQrCodeUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [data]);

  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="printable-badge-area relative w-full max-w-[340px] overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm print:border-border print:bg-background print:text-foreground print:shadow-none">
        <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm">
              E
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">ENTRIVO</h4>
              <p className="text-[10px] font-medium text-muted-foreground">{t("visitorAccess")}</p>
            </div>
          </div>
          <div
            className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-foreground"
          >
            {data.visitorTypeName || t("guest")}
          </div>
        </div>

        <div className="mb-4 flex items-center gap-4">
          <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-xl border border-border bg-muted shadow-sm">
            {data.photoUrl ? (
              <Image src={data.photoUrl} alt={data.visitorName || t("visitor")} width={80} height={80} unoptimized className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary/10 text-xl font-bold text-primary">
                {data.visitorName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-bold text-foreground">{data.visitorName || t("guest")}</h3>
            <p className="truncate text-xs font-medium text-link">
              {data.visitorCompany || t("independent")}
            </p>
            <div className="mt-2 inline-flex items-center gap-1 rounded border border-border bg-muted px-2 py-1 font-mono text-[11px]">
              <span className="text-muted-foreground">{t("idLabel")}</span>
              <span className="font-bold text-foreground">{data.badgeNumber}</span>
            </div>
          </div>
        </div>

        <div className="mb-4 space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <UserCheck className="h-3.5 w-3.5 text-primary" /> {t("host")}
            </span>
            <span className="max-w-[170px] truncate font-semibold text-foreground">{data.hostName || t("host")}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Building2 className="h-3.5 w-3.5 text-primary" /> {t("officeArea")}
            </span>
            <span className="max-w-[170px] truncate font-medium text-foreground">
              {data.hostOffice || t("campusSuite")}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 text-primary" /> {t("date")}
            </span>
            <span className="font-mono text-[11px] text-foreground">{data.issueDate || t("today")}</span>
          </div>
          {data.parkingSlot && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted-foreground">{t("parkingSlot")}</span>
              <span className="font-semibold text-info">{data.parkingSlot}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="space-y-1 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-1 font-semibold text-success">
              <ShieldCheck className="h-3.5 w-3.5" /> {t("securityVerified")}
            </div>
            <div>{t("wearBadge")}</div>
            <div>{t("returnBadge")}</div>
          </div>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-card p-1 shadow-sm">
            {qrCodeUrl ? (
              <Image src={qrCodeUrl} alt={t("badgeQrAlt")} width={56} height={56} unoptimized className="h-full w-full" />
            ) : qrError ? (
              <span role="alert" className="text-center text-[8px] text-destructive">{t("qrGenerationFailed")}</span>
            ) : (
              <div className="font-mono text-[8px] text-muted-foreground">{t("loading")}</div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 no-print">
        <Button
          type="button"
          size="touch"
          onClick={handlePrint}
          className="rounded-xl"
        >
          <Printer aria-hidden="true" className="h-4 w-4" />
          {t("printBadge")}
        </Button>
      </div>
    </div>
  );
}
