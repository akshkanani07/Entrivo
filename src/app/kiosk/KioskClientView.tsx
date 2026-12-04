"use client";

import React, { useState, useEffect } from "react";
import {
  QrCode,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { z } from "zod";
import { CameraCapture } from "@/components/visitor/CameraCapture";
import { SignatureCanvas } from "@/components/visitor/SignatureCanvas";
import { BadgeCard, BadgeData } from "@/components/visitor/BadgeCard";
import confetti from "canvas-confetti";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";
import { OrgPolicy } from "@/lib/settings-schema";
import { addToOfflineQueue, findExpectedVisitorByQr } from "@/lib/offline-db";
import { notifyQueueChanged, syncOfflineQueue } from "@/lib/offline-sync";
import { Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEFAULT_LOCALE, normalizeLocale } from "@/i18n/locale";
import { persistLocalePreference } from "@/i18n/client";

interface EmployeeOption {
  id: string;
  user: { name: string; email: string };
  department?: { name: string } | null;
  office?: { name: string } | null;
}

interface VisitorTypeOption {
  id: string;
  name: string;
  badgeColor: string;
  requiresNDA?: boolean;
}

export function KioskClientView({
  orgName,
  kioskName,
  employees,
  visitorTypes,
  policy,
}: {
  orgName: string;
  kioskName?: string;
  employees: EmployeeOption[];
  visitorTypes: VisitorTypeOption[];
  policy?: OrgPolicy;
}) {
  const router = useRouter();
  const requestLocale = useLocale();
  const locale = normalizeLocale(requestLocale) ?? DEFAULT_LOCALE;
  const t = useTranslations("kiosk");
  const requireEmail = policy?.requireEmail ?? true;
  const requireCompany = policy?.requireCompany ?? true;
  const requirePurpose = policy?.requirePurpose ?? true;
  const requireIdProof = policy?.requireIdProof ?? true;
  const requireIdNumber = policy?.requireIdNumber ?? false;
  const requirePhoto = policy?.requirePhoto ?? true;
  const [step, setStep] = useState<"WELCOME" | "QR_CHECKIN" | "WALKIN_INFO" | "WALKIN_PHOTO" | "WALKIN_NDA" | "SUCCESS">("WELCOME");
  const [qrInput, setQrInput] = useState("");
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);

  // Walk-in form state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [purpose, setPurpose] = useState("");
  const [idProofType, setIdProofType] = useState("");
  const [idProofNumber, setIdProofNumber] = useState("");
  const [hostId, setHostId] = useState(employees[0]?.id || "");
  const [typeId, setTypeId] = useState(visitorTypes[0]?.id || "");
  const requireNda = (policy?.requireNda ?? true)
    || Boolean(visitorTypes.find((visitorType) => visitorType.id === typeId)?.requiresNDA);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [issuedBadge, setIssuedBadge] = useState<BadgeData | null>(null);

  const [isOnline, setIsOnline] = useState(true);

  const changeLocale = async (value: string) => {
    const nextLocale = normalizeLocale(value);
    if (!nextLocale) {
      toast.error(t("localeSaveFailed"));
      return;
    }

    try {
      await persistLocalePreference(nextLocale);
      router.refresh();
    } catch {
      toast.error(t("localeSaveFailed"));
    }
  };

  useEffect(() => {
    setIsOnline(navigator.onLine);
    const onOnline = () => {
      setIsOnline(true);
      void syncOfflineQueue();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Auto-reset timer when on success screen
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (step === "SUCCESS") {
      timer = setTimeout(() => {
        resetKiosk();
      }, 15000);
    }
    return () => clearTimeout(timer);
  }, [step]);

  const resetKiosk = () => {
    setStep("WELCOME");
    setQrInput("");
    setName("");
    setPhone("");
    setEmail("");
    setCompany("");
    setPurpose("");
    setIdProofType("");
    setIdProofNumber("");
    setPhotoUrl(null);
    setSignatureUrl(null);
    setConsentChecked(false);
    setIssuedBadge(null);
    setQrError(null);
  };

  const validateWalkinDetails = () => {
    const requiredText = (required: boolean, message: string) =>
      z.string().trim().superRefine((value, context) => {
        if (required && !value) {
          context.addIssue({ code: z.ZodIssueCode.custom, message });
        }
      });
    const emailSchema = z.string().trim().superRefine((value, context) => {
      if (requireEmail && !value) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: t("emailRequired") });
      } else if (value && !z.string().email().safeParse(value).success) {
        context.addIssue({ code: z.ZodIssueCode.custom, message: t("emailInvalid") });
      }
    });
    const result = z.object({
      name: requiredText(true, t("namePhoneRequired")),
      phone: z.string().trim().min(5, t("phoneInvalid")),
      email: emailSchema,
      company: requiredText(requireCompany, t("companyRequired")),
      purpose: requiredText(requirePurpose, t("purposeRequired")),
      idProofType: requiredText(requireIdProof, t("idProofTypeRequired")),
      idProofNumber: requiredText(requireIdNumber, t("idProofNumberRequired")),
      hostEmployeeId: z.string().min(1, t("selectHostRequired")),
    }).safeParse({
      name,
      phone,
      email,
      company,
      purpose,
      idProofType,
      idProofNumber,
      hostEmployeeId: hostId,
    });

    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? t("namePhoneRequired"));
      return false;
    }

    return true;
  };

  const handleQRVerify = async (codeToUse?: string) => {
    const token = codeToUse || qrInput.trim();
    if (!token) return;

    setQrLoading(true);
    setQrError(null);

    // If offline, check local IndexedDB expected visitors directory
    if (!navigator.onLine) {
      try {
        const localVisitor = await findExpectedVisitorByQr(token);
        if (localVisitor) {
          await addToOfflineQueue({
            type: "KIOSK_CHECKIN",
            endpoint: "/api/kiosk/checkin",
            payload: {
              invitationId: localVisitor.id,
              consentGiven: true,
              consentVersion: policy?.privacyPolicyNoticeVersion || "v1.0",
            },
          });
          notifyQueueChanged();

          setIssuedBadge({
            badgeNumber: "PASS-OFFLINE",
            visitorName: localVisitor.visitorName,
            visitorCompany: localVisitor.company || t("guest"),
            visitorTypeName: t("visitor"),
            badgeColor: "hsl(var(--primary))",
            hostName: localVisitor.hostName,
            issueDate: formatDateTime(new Date()),
            token: localVisitor.qrToken,
          });

          setStep("SUCCESS");
          toast.info(t("offlineCheckinQueued"));
          return;
        } else {
          setQrError(t("offlinePassNotFound"));
          return;
        }
      } catch (err: any) {
        setQrError(err?.message || t("offlineVerificationFailed"));
        return;
      } finally {
        setQrLoading(false);
      }
    }

    try {
      // 1. Verify token via kiosk-scoped endpoint
      const verifyRes = await fetch("/api/kiosk/verify-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (verifyRes.status === 401) {
        toast.error(t("sessionExpired"));
        router.push("/kiosk/pair");
        return;
      }

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        throw new Error(verifyData.error || t("invalidPass"));
      }

      // 2. Perform Checkin via kiosk-scoped endpoint
      const checkinRes = await fetch("/api/kiosk/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invitationId: verifyData.data.invitationId,
          consentGiven: true,
          consentVersion: "v1.0",
        }),
      });

      if (checkinRes.status === 401) {
        toast.error(t("sessionExpired"));
        router.push("/kiosk/pair");
        return;
      }

      const checkinData = await checkinRes.json();
      if (!checkinRes.ok) {
        throw new Error(checkinData.error || t("checkinFailed"));
      }
      if (verifyData.data.isPreRegistered) {
        toast.info(t("preregisteredVerified"));
      }
      if (checkinData.warnings?.length) toast.warning(checkinData.warnings.join(" "));

      try {
        void confetti({ particleCount: 70, spread: 60, disableForReducedMotion: true });
      } catch {}

      const item = checkinData?.data || checkinData?.checkIn;
      if (!item) {
        throw new Error(checkinData?.error || t("checkinConfirmationMissing"));
      }
      setIssuedBadge({
        badgeNumber: item?.badgeNumber || "BADGE",
        visitorName: item?.visitorName || item?.visitor?.name || t("guest"),
        visitorCompany: item?.visitorCompany || item?.visitor?.company || t("visitor"),
        visitorTypeName: t("visitor"),
        badgeColor: "hsl(var(--primary))",
        hostName: item?.hostName || item?.hostEmployee?.user?.name || t("host"),
        hostOffice: item?.hostOffice || t("mainOffice"),
        photoUrl: item?.photoUrl || null,
        issueDate: formatDateTime(item?.checkInTime || new Date()),
        token: item?.badgeNumber || item?.id || "BADGE",
      });

      setStep("SUCCESS");
    } catch (err: any) {
      if (!navigator.onLine || err.message?.includes("fetch")) {
        const localVisitor = await findExpectedVisitorByQr(token);
        if (localVisitor) {
          await addToOfflineQueue({
            type: "KIOSK_CHECKIN",
            endpoint: "/api/kiosk/checkin",
            payload: {
              invitationId: localVisitor.id,
              consentGiven: true,
              consentVersion: policy?.privacyPolicyNoticeVersion || "v1.0",
            },
          });
          notifyQueueChanged();
          setIssuedBadge({
            badgeNumber: "PASS-OFFLINE",
            visitorName: localVisitor.visitorName,
            visitorCompany: localVisitor.company || t("guest"),
            visitorTypeName: t("visitor"),
            badgeColor: "hsl(var(--primary))",
            hostName: localVisitor.hostName,
            issueDate: formatDateTime(new Date()),
            token: localVisitor.qrToken,
          });
          setStep("SUCCESS");
          toast.info(t("networkDroppedCheckin"));
          return;
        }
      }
      setQrError(err.message || t("passCheckinFailed"));
    } finally {
      setQrLoading(false);
    }
  };

  const handleWalkinComplete = async () => {
    if (!validateWalkinDetails()) {
      setStep("WALKIN_INFO");
      return;
    }
    if (requirePhoto && !photoUrl) {
      toast.error(t("photoRequired"));
      setStep("WALKIN_PHOTO");
      return;
    }
    if (requireNda && !signatureUrl) {
      toast.error(t("signatureRequired"));
      return;
    }
    if (!consentChecked) {
      toast.error(t("consentRequired"));
      return;
    }

    setSubmitting(true);

    if (!navigator.onLine) {
      try {
        await addToOfflineQueue({
          type: "KIOSK_WALKIN",
          endpoint: "/api/kiosk/walkin",
          payload: {
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            company: company.trim() || undefined,
            purpose: purpose.trim() || "Self-Checkin Workplace Visit",
            idProofType: idProofType.trim() || undefined,
            idProofNumber: idProofNumber.trim() || undefined,
            hostEmployeeId: hostId,
            visitorTypeId: typeId || null,
            photoUrl,
            signatureUrl,
            consentGiven: true,
            consentVersion: policy?.privacyPolicyNoticeVersion || "v1.0",
          },
        });
        notifyQueueChanged();

        try {
          void confetti({ particleCount: 70, spread: 60, disableForReducedMotion: true });
        } catch {}

        const selectedHost = employees.find((e) => e.id === hostId);
        setIssuedBadge({
          badgeNumber: "WALKIN-OFFLINE",
          visitorName: name.trim(),
          visitorCompany: company.trim() || t("guest"),
          visitorTypeName: t("visitor"),
          badgeColor: "hsl(var(--primary))",
          hostName: selectedHost?.user?.name || t("host"),
          hostOffice: selectedHost?.office?.name || t("mainReception"),
          photoUrl: photoUrl || null,
          issueDate: formatDateTime(new Date()),
          token: "WALKIN-OFFLINE",
        });

        setStep("SUCCESS");
        toast.info(t("offlineWalkinQueued"));
        return;
      } catch (err: any) {
        toast.error(err.message || t("offlineWalkinFailed"));
        return;
      } finally {
        setSubmitting(false);
      }
    }

    try {
      const res = await fetch("/api/kiosk/walkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || undefined,
          company: company.trim() || undefined,
          purpose: purpose.trim() || "Self-Checkin Workplace Visit",
          idProofType: idProofType.trim() || undefined,
          idProofNumber: idProofNumber.trim() || undefined,
          hostEmployeeId: hostId,
          visitorTypeId: typeId || null,
          photoUrl,
          signatureUrl,
          consentGiven: true,
          consentVersion: policy?.privacyPolicyNoticeVersion || "v1.0",
        }),
      });

      if (res.status === 401) {
        toast.error(t("sessionExpired"));
        router.push("/kiosk/pair");
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t("checkinFailed"));
      }

      try {
        void confetti({ particleCount: 80, spread: 70, disableForReducedMotion: true });
      } catch {}

      const item = data?.data || data?.checkIn;
      if (!item) {
        throw new Error(data?.error || t("walkinConfirmationMissing"));
      }
      setIssuedBadge({
        badgeNumber: item?.badgeNumber || "BADGE",
        visitorName: item?.visitorName || item?.visitor?.name || t("guest"),
        visitorCompany: item?.visitorCompany || item?.visitor?.company || t("visitor"),
        visitorTypeName: t("visitor"),
        badgeColor: "hsl(var(--primary))",
        hostName: item?.hostName || item?.hostEmployee?.user?.name || t("host"),
        hostOffice: item?.hostOffice || t("mainOffice"),
        photoUrl: item?.photoUrl || null,
        issueDate: formatDateTime(item?.checkInTime || new Date()),
        token: item?.badgeNumber || item?.id || "BADGE",
      });

      setStep("SUCCESS");
    } catch (err: any) {
      if (!navigator.onLine || err.message?.includes("fetch")) {
        await addToOfflineQueue({
          type: "KIOSK_WALKIN",
          endpoint: "/api/kiosk/walkin",
          payload: {
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim() || undefined,
            company: company.trim() || undefined,
            purpose: purpose.trim() || "Self-Checkin Workplace Visit",
            idProofType: idProofType.trim() || undefined,
            idProofNumber: idProofNumber.trim() || undefined,
            hostEmployeeId: hostId,
            visitorTypeId: typeId || null,
            photoUrl,
            signatureUrl,
            consentGiven: true,
            consentVersion: policy?.privacyPolicyNoticeVersion || "v1.0",
          },
        });
        notifyQueueChanged();
        const selectedHost = employees.find((e) => e.id === hostId);
        setIssuedBadge({
          badgeNumber: "WALKIN-OFFLINE",
          visitorName: name.trim(),
          visitorCompany: company.trim() || t("guest"),
          visitorTypeName: t("visitor"),
          badgeColor: "hsl(var(--primary))",
          hostName: selectedHost?.user?.name || t("host"),
          hostOffice: selectedHost?.office?.name || t("mainReception"),
          photoUrl: photoUrl || null,
          issueDate: formatDateTime(new Date()),
          token: "WALKIN-OFFLINE",
        });
        setStep("SUCCESS");
        toast.info(t("networkDroppedWalkin"));
        return;
      }
      toast.error(err.message || t("checkinFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const walkinStep = step === "WALKIN_INFO" ? 1 : step === "WALKIN_PHOTO" ? 2 : step === "WALKIN_NDA" ? 3 : 0;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-7xl flex-col px-4 text-foreground sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 py-4 sm:py-5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck aria-hidden="true" className="size-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">{orgName}</h1>
              {kioskName && (
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                  {kioskName}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">{t("welcomeTagline")}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-xs font-medium ${isOnline ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>
            {isOnline
              ? <Wifi aria-hidden="true" className="size-4" />
              : <WifiOff aria-hidden="true" className="size-4" />}
            <span>{isOnline ? t("onlineStatus") : t("offlineStatus")}</span>
          </div>
          <Select value={locale} onValueChange={(value) => void changeLocale(value)}>
            <SelectTrigger aria-label={t("language")} className="h-12 w-auto min-w-32 bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("languageEnglish")}</SelectItem>
              <SelectItem value="hi">{t("languageHindi")}</SelectItem>
              <SelectItem value="gu">{t("languageGujarati")}</SelectItem>
            </SelectContent>
          </Select>
          {step !== "WELCOME" && (
            <Button type="button" variant="secondary" size="touch" className="h-12" onClick={resetKiosk}>
              <RotateCcw aria-hidden="true" className="size-4" />
              {t("startOver")}
            </Button>
          )}
        </div>
      </header>

      {walkinStep > 0 && (
        <div className="mx-auto flex w-full max-w-xl items-center gap-3 pt-6" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={walkinStep} aria-label={t("stepOf", { step: walkinStep, total: 3 })}>
          {[1, 2, 3].map((currentStep) => (
            <span
              key={currentStep}
              className={`h-2 flex-1 rounded-full ${currentStep <= walkinStep ? "bg-primary" : "bg-muted"}`}
            />
          ))}
          <span className="sr-only">{t("stepOf", { step: walkinStep, total: 3 })}</span>
        </div>
      )}

      {/* Screen 1: Welcome Options */}
      {step === "WELCOME" && (
        <section className="flex flex-1 flex-col justify-center py-8 text-center sm:py-12">
          <div className="mx-auto max-w-3xl space-y-4">
            <span className="inline-flex rounded-full bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              {t("lobbyKiosk")}
            </span>
            <h2 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
              {t("selectCheckinOption")}
            </h2>
            <p className="mx-auto max-w-2xl text-base leading-7 text-muted-foreground">
              {t("welcomeDescription")}
            </p>
          </div>

          <div className="mx-auto mt-8 grid w-full max-w-4xl grid-cols-1 gap-4 sm:mt-10 sm:grid-cols-2 sm:gap-6">
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => setStep("QR_CHECKIN")}
              className="h-auto min-h-56 w-full flex-col items-start justify-between whitespace-normal rounded-2xl border-border bg-card p-6 text-left text-foreground shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring sm:min-h-64 sm:p-8"
            >
              <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <QrCode aria-hidden="true" className="size-7" />
              </div>
              <div className="w-full">
                <h3 className="text-xl font-semibold text-foreground">
                  {t("haveQrPass")}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("qrPassDescription")}
                </p>
              </div>
              <span className="mt-6 flex w-full items-center justify-between text-sm font-semibold text-primary">
                <span>{t("scanPrintBadge")}</span>
                <ArrowRight aria-hidden="true" className="size-5" />
              </span>
            </Button>

            {policy?.allowWalkIn === false ? (
              <div aria-disabled="true" className="flex min-h-56 flex-col justify-between rounded-2xl border border-border bg-card p-6 opacity-70 sm:min-h-64 sm:p-8">
                <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                  <UserPlus aria-hidden="true" className="size-7" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-foreground">{t("walkinsDisabled")}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {t("walkinsDisabledDescription")}
                  </p>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="touch"
                onClick={() => setStep("WALKIN_INFO")}
                className="h-auto min-h-56 w-full flex-col items-start justify-between whitespace-normal rounded-2xl border-border bg-card p-6 text-left text-foreground shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring sm:min-h-64 sm:p-8"
              >
                <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-info/10 text-info">
                  <UserPlus aria-hidden="true" className="size-7" />
                </div>
                <div className="w-full">
                  <h3 className="text-xl font-semibold text-foreground">
                    {t("walkinVisitor")}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {t("walkinDescription")}
                  </p>
                </div>
                <span className="mt-6 flex w-full items-center justify-between text-sm font-semibold text-info">
                  <span>{t("registerEntry")}</span>
                  <ArrowRight aria-hidden="true" className="size-5" />
                </span>
              </Button>
            )}
          </div>
        </section>
      )}

      {/* Screen 2: QR Pass Scan / Enter Token */}
      {step === "QR_CHECKIN" && (
        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 py-6 sm:py-10">
          <div className="space-y-2 text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("presentQrPass")}</h2>
            <p className="text-base leading-7 text-muted-foreground">{t("qrPassInstructions")}</p>
          </div>

          <Card className="space-y-5 rounded-2xl border-border p-4 shadow-sm sm:p-6">
            <div className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-xl bg-primary/5 text-center">
              <QrCode aria-hidden="true" className="size-12 text-primary motion-safe:animate-pulse" />
              <span className="text-sm font-medium text-muted-foreground">{t("touchscreenReady")}</span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                type="text"
                aria-label={t("tokenPlaceholder")}
                placeholder={t("tokenPlaceholder")}
                value={qrInput}
                onChange={(event) => setQrInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && void handleQRVerify()}
                className="h-14 min-w-0 flex-1 text-base"
              />
              <Button
                type="button"
                size="touch"
                className="h-14 min-w-44 text-base"
                onClick={() => void handleQRVerify()}
                disabled={qrLoading || !qrInput}
              >
                {qrLoading
                  ? <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
                  : t("verifyCheckin")}
              </Button>
            </div>

            {qrError && (
              <Alert variant="destructive">
                <AlertDescription>{qrError}</AlertDescription>
              </Alert>
            )}
          </Card>

          <div className="text-center">
            <Button type="button" variant="ghost" size="touch" className="h-14 text-base" onClick={() => setStep("WELCOME")}>
              <ArrowLeft aria-hidden="true" className="size-5" />
              {t("backToOptions")}
            </Button>
          </div>
        </section>
      )}

      {/* Screen 3: Walk-in Step 1 - Visitor Info */}
      {step === "WALKIN_INFO" && (
        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center space-y-5 py-6 sm:py-8">
          <div className="text-center">
            <span className="text-sm font-semibold text-primary">
              {t("stepOf", { step: 1, total: 3 })}
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("visitorDetails")}</h2>
          </div>

          <Card className="space-y-5 rounded-2xl border-border p-5 shadow-sm sm:p-7">
            <div>
              <Label htmlFor="kiosk-visitor-name" className="mb-2 block">{t("fullNameRequired")}</Label>
              <Input
                id="kiosk-visitor-name"
                type="text"
                required
                placeholder={t("namePlaceholder")}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-14 text-base"
              />
            </div>

            <div>
              <Label htmlFor="kiosk-visitor-phone" className="mb-2 block">{t("mobilePhoneRequired")}</Label>
              <Input
                id="kiosk-visitor-phone"
                type="tel"
                required
                placeholder={t("phonePlaceholder")}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="h-14 text-base"
              />
            </div>

            {requireEmail && (
              <div>
                <Label htmlFor="kiosk-visitor-email" className="mb-2 block">{t("emailAddress")} *</Label>
                <Input
                  id="kiosk-visitor-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder={t("emailPlaceholder")}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="h-14 text-base"
                />
              </div>
            )}

            <div>
              <Label htmlFor="kiosk-visitor-company" className="mb-2 block">
                {t("companyName")}{requireCompany ? " *" : ""}
              </Label>
              <Input
                id="kiosk-visitor-company"
                type="text"
                placeholder={t("companyPlaceholder")}
                value={company}
                onChange={(event) => setCompany(event.target.value)}
                className="h-14 text-base"
              />
            </div>

            {requirePurpose && (
              <div>
                <Label htmlFor="kiosk-visitor-purpose" className="mb-2 block">{t("purpose")} *</Label>
                <Input
                  id="kiosk-visitor-purpose"
                  type="text"
                  required
                  placeholder={t("purposePlaceholder")}
                  value={purpose}
                  onChange={(event) => setPurpose(event.target.value)}
                  className="h-14 text-base"
                />
              </div>
            )}

            {requireIdProof && (
              <div>
                <Label htmlFor="kiosk-visitor-id-type" className="mb-2 block">{t("idProofType")} *</Label>
                <Input
                  id="kiosk-visitor-id-type"
                  type="text"
                  required
                  placeholder={t("idProofTypePlaceholder")}
                  value={idProofType}
                  onChange={(event) => setIdProofType(event.target.value)}
                  className="h-14 text-base"
                />
              </div>
            )}

            {requireIdNumber && (
              <div>
                <Label htmlFor="kiosk-visitor-id-number" className="mb-2 block">{t("idProofNumber")} *</Label>
                <Input
                  id="kiosk-visitor-id-number"
                  type="text"
                  required
                  placeholder={t("idProofNumberPlaceholder")}
                  value={idProofNumber}
                  onChange={(event) => setIdProofNumber(event.target.value)}
                  className="h-14 text-base"
                />
              </div>
            )}

            <div>
              <Label htmlFor="kiosk-host" className="mb-2 block">
                {t("selectHostRequired")}
              </Label>
              <Select value={hostId} onValueChange={setHostId}>
                <SelectTrigger id="kiosk-host" className="h-14 text-base">
                  <SelectValue placeholder={t("selectHostRequired")} />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((employee) => (
                    <SelectItem key={employee.id} value={employee.id}>
                      {employee.user.name} ({employee.department?.name || t("general")})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              size="touch"
              className="h-14 w-full text-base"
              onClick={() => {
                if (!validateWalkinDetails()) return;
                setStep("WALKIN_PHOTO");
              }}
            >
              {t("nextPhoto")}
              <ArrowRight aria-hidden="true" className="size-5" />
            </Button>
          </Card>
        </section>
      )}

      {/* Screen 4: Walk-in Step 2 - Photo */}
      {step === "WALKIN_PHOTO" && (
        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center space-y-5 py-6 sm:py-8">
          <div>
            <span className="text-sm font-semibold text-primary">
              {t("stepOf", { step: 2, total: 3 })}
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("visitorPhoto")}</h2>
            <p className="mt-2 text-base leading-7 text-muted-foreground">{t("photoUsage")}</p>
          </div>

          <Card className="flex flex-col items-center gap-6 rounded-2xl border-border p-5 shadow-sm sm:p-7">
            <CameraCapture
              onCapture={(url) => setPhotoUrl(url)}
              onClear={() => setPhotoUrl(null)}
              initialImage={photoUrl}
            />

            <div className="flex w-full flex-col gap-3 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                size="touch"
                className="h-14 flex-1 text-base"
                onClick={() => setStep("WALKIN_INFO")}
              >
                {t("back")}
              </Button>
              <Button
                type="button"
                size="touch"
                className="h-14 flex-1 text-base"
                onClick={() => {
                  if (requirePhoto && !photoUrl) {
                    toast.error(t("photoRequired"));
                    return;
                  }
                  setStep("WALKIN_NDA");
                }}
              >
                {t("nextAgreement")}
                <ArrowRight aria-hidden="true" className="size-5" />
              </Button>
            </div>
          </Card>
        </section>
      )}

      {/* Screen 5: Walk-in Step 3 - Digital Agreement */}
      {step === "WALKIN_NDA" && (
        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center space-y-5 py-6 sm:py-8">
          <div className="text-center">
            <span className="text-sm font-semibold text-primary">
              {t("stepOf", { step: 3, total: 3 })}
            </span>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("policySignature")}</h2>
            <p className="mt-2 text-base leading-7 text-muted-foreground">{t("reviewPolicy")}</p>
          </div>

          <Card className="space-y-5 rounded-2xl border-border p-5 shadow-sm sm:p-7">
            <div className="max-h-40 overflow-y-auto rounded-xl bg-muted p-4 text-sm leading-6 text-muted-foreground">
              {t("badgePolicy")}
            </div>

            <SignatureCanvas onSave={(url) => setSignatureUrl(url)} />

            <div className="flex items-start gap-4 rounded-xl bg-muted/70 p-4">
              <Checkbox
                id="kiosk-consent"
                checked={consentChecked}
                onCheckedChange={(checked) => setConsentChecked(checked === true)}
                className="mt-1 size-6"
              />
              <Label htmlFor="kiosk-consent" className="cursor-pointer text-sm font-normal leading-6 text-muted-foreground">
                {t("consentText", { photoDays: policy?.retentionPhotosDays ?? 90, signatureDays: policy?.retentionSignaturesDays ?? 180 })}{" "}
                <a href="/privacy" target="_blank" rel="noreferrer" className="font-medium text-link underline underline-offset-2">
                  {t("privacyPolicyVersion", { version: policy?.privacyPolicyNoticeVersion ?? "v1.0" })}
                </a>{" "}
                {t("andAccept")}{" "}
                <a href="/terms" target="_blank" rel="noreferrer" className="font-medium text-link underline underline-offset-2">
                  {t("termsOfService")}
                </a>.
              </Label>
            </div>

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <Button
                type="button"
                variant="secondary"
                size="touch"
                className="h-14 flex-1 text-base"
                onClick={() => setStep("WALKIN_PHOTO")}
              >
                {t("back")}
              </Button>
              <Button
                type="button"
                size="touch"
                className="h-14 flex-1 text-base"
                onClick={handleWalkinComplete}
                disabled={submitting}
              >
                {submitting
                  ? <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
                  : t("completePrint")}
              </Button>
            </div>
          </Card>
        </section>
      )}

      {/* Screen 6: Success & Badge Screen */}
      {step === "SUCCESS" && issuedBadge && (
        <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center space-y-5 py-6 text-center sm:py-8">
          <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="size-8" />
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t("checkinComplete")}</h2>
            <p className="mt-2 text-base leading-7 text-muted-foreground">
              {t("badgeIssued", { name: issuedBadge.visitorName })}
            </p>
          </div>

          <BadgeCard data={issuedBadge} />

          <p className="text-sm text-muted-foreground">
            {t("kioskResetNotice")}
          </p>
        </section>
      )}
      <footer className="flex items-center justify-between gap-4 border-t border-border/70 py-4 text-xs text-muted-foreground">
        <span>{t("helpDesk")}</span>
        <span className="font-medium text-primary">{t("brand")}</span>
      </footer>
    </div>
  );
}
