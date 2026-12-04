"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { CameraCapture } from "@/components/visitor/CameraCapture";
import { SignatureCanvas } from "@/components/visitor/SignatureCanvas";
import { BadgeCard, BadgeData } from "@/components/visitor/BadgeCard";
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Check,
  CheckCircle2,
  ChevronDown,
  Loader2,
  Mail,
  Phone,
  ShieldAlert,
  Sparkles,
  User,
} from "lucide-react";
import confetti from "canvas-confetti";
import { formatDateTime } from "@/lib/utils";
import { OrgPolicy } from "@/lib/settings-schema";
import { NextStepHint } from "@/components/ui/NextStepHint";
import { StatusPill } from "@/components/ui/StatusPill";
import { Button } from "@/components/ui/Button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CapturedVehicle, VehicleCaptureFields } from "@/components/visitor/VehicleCaptureFields";
import { isValidForeignPlateNumber, isValidIndianPlateNumber } from "@/lib/plate";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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

type WalkinField =
  | "name"
  | "phone"
  | "email"
  | "company"
  | "hostEmployeeId"
  | "purpose"
  | "idProofNumber";

export function WalkinForm({
  employees,
  visitorTypes,
  policy,
  requireNda = false,
  initialVisitor,
  savedVehicles = [],
}: {
  employees: EmployeeOption[];
  visitorTypes: VisitorTypeOption[];
  policy?: OrgPolicy;
  requireNda?: boolean;
  initialVisitor?: {
    name: string;
    email: string;
    phone: string;
    company: string | null;
    visitorTypeId: string | null;
  } | null;
  savedVehicles?: Array<{ id: string; plateDisplay: string; type: string }>;
}) {
  const router = useRouter();
  const t = useTranslations("walkinDesk");
  const defaultPurpose = t("defaults.purpose");
  const initialFormData = {
    name: initialVisitor?.name || "",
    phone: initialVisitor?.phone || "",
    email: initialVisitor?.email || "",
    company: initialVisitor?.company || "",
    visitorTypeId: initialVisitor?.visitorTypeId || visitorTypes[0]?.id || "",
    hostEmployeeId: employees[0]?.id || "",
    purpose: defaultPurpose,
    idProofType: "Aadhaar / National ID",
    idProofNumber: "",
  };
  const [formData, setFormData] = useState(initialFormData);
  const [vehicleEnabled, setVehicleEnabled] = useState(false);
  const [capturedVehicle, setCapturedVehicle] = useState<CapturedVehicle | null>(null);

  const selectedType = visitorTypes.find((type) => type.id === formData.visitorTypeId);
  const isNdaRequired = (policy?.requireNda ?? requireNda) || (selectedType?.requiresNDA ?? false);
  const isPhotoRequired = policy?.requirePhoto ?? true;
  const isCompanyRequired = policy?.requireCompany ?? true;
  const isEmailRequired = policy?.requireEmail ?? true;
  const isPurposeRequired = policy?.requirePurpose ?? true;
  const isIdNumberRequired = policy?.requireIdNumber ?? false;
  const isWalkInAllowed = policy?.allowWalkIn ?? true;

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<WalkinField, string>>>({});
  const [issuedBadge, setIssuedBadge] = useState<BadgeData | null>(null);
  const [approvalRequest, setApprovalRequest] = useState<{
    visitorName: string;
    hostName: string;
    passUrl: string;
  } | null>(null);
  const [step, setStep] = useState(1);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [hostPickerOpen, setHostPickerOpen] = useState(false);
  const isDirty = Object.keys(initialFormData).some((key) => formData[key as keyof typeof formData] !== initialFormData[key as keyof typeof initialFormData]) || Boolean(photoUrl || signatureUrl);
  const requestLeave = () => { if (isDirty) setConfirmLeave(true); else router.push("/visitors"); };
  const stepTitles = [t("steps.visitor"), t("steps.meeting"), t("steps.verification")];

  const updateField = (field: keyof typeof formData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => {
      if (!(field in current)) return current;
      const next = { ...current };
      delete next[field as WalkinField];
      return next;
    });
    setError(null);
  };

  const validateStep = () => {
    const visitorSchema = z.object({
      name: z.string().trim().min(1, t("validation.nameRequired")).max(200, t("validation.nameTooLong")),
      phone: z.string().trim().min(5, t("validation.phoneInvalid")).max(40, t("validation.phoneTooLong")),
      email: z.string().trim().max(254, t("validation.emailTooLong")).superRefine((value, context) => {
        if (isEmailRequired && !value) {
          context.addIssue({ code: z.ZodIssueCode.custom, message: t("validation.emailRequired") });
        } else if (value && !z.string().email().safeParse(value).success) {
          context.addIssue({ code: z.ZodIssueCode.custom, message: t("validation.emailInvalid") });
        }
      }),
      company: z.string().trim().max(200, t("validation.companyTooLong")).superRefine((value, context) => {
        if (isCompanyRequired && !value) {
          context.addIssue({ code: z.ZodIssueCode.custom, message: t("validation.companyRequired") });
        }
      }),
    });
    const meetingSchema = z.object({
      hostEmployeeId: z.string().min(1, t("validation.hostRequired")),
      purpose: z.string().trim().max(500, t("validation.purposeTooLong")).superRefine((value, context) => {
        if (isPurposeRequired && !value) {
          context.addIssue({ code: z.ZodIssueCode.custom, message: t("validation.purposeRequired") });
        }
      }),
      idProofNumber: z.string().trim().max(100, t("validation.idNumberTooLong")).superRefine((value, context) => {
        if (isIdNumberRequired && !value) {
          context.addIssue({ code: z.ZodIssueCode.custom, message: t("validation.idNumberRequired") });
        }
      }),
    });

    const result = step === 1 ? visitorSchema.safeParse(formData) : meetingSchema.safeParse(formData);
    if (result.success) {
      setFieldErrors({});
      return true;
    }

    const nextErrors: Partial<Record<WalkinField, string>> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as WalkinField;
      if (!nextErrors[field]) nextErrors[field] = issue.message;
    }
    setFieldErrors(nextErrors);
    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      requestAnimationFrame(() => document.getElementById(`walkin-${firstInvalidField}`)?.focus());
    }
    return false;
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (step < 3) {
      if (!validateStep()) return;
      setStep((current) => current + 1);
      return;
    }

    void submitWalkin(event);
  };

  const submitWalkin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isWalkInAllowed) {
      setError(t("errors.walkinsDisabled"));
      return;
    }
    if (!formData.name || !formData.phone || !formData.hostEmployeeId) {
      setError(t("errors.requiredVisitorDetails"));
      return;
    }
    if (isCompanyRequired && !formData.company.trim()) {
      setError(t("errors.companyRequired"));
      return;
    }
    if (isEmailRequired && !formData.email.trim()) {
      setError(t("errors.emailRequired"));
      return;
    }
    if (isPurposeRequired && !formData.purpose.trim()) {
      setError(t("errors.purposeRequired"));
      return;
    }
    if (isIdNumberRequired && !formData.idProofNumber.trim()) {
      setError(t("errors.idNumberRequired"));
      return;
    }
    if (isPhotoRequired && !photoUrl) {
      setError(t("errors.photoRequired"));
      return;
    }
    if (isNdaRequired && !signatureUrl) {
      setError(t("errors.signatureRequired"));
      return;
    }
    if (vehicleEnabled && capturedVehicle && !capturedVehicle.vehicleId) {
      const isValid = capturedVehicle.otherPlate
        ? isValidForeignPlateNumber(capturedVehicle.plateNumber)
        : isValidIndianPlateNumber(capturedVehicle.plateNumber);
      if (!capturedVehicle.plateNumber || !isValid) {
        setError(capturedVehicle.otherPlate ? t("vehicle.invalidForeignPlate") : t("vehicle.invalidIndianPlate"));
        return;
      }
    }
    if (vehicleEnabled && !capturedVehicle) {
      setError(t("vehicle.plateRequired"));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/visitors/walkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          email: formData.email?.trim() || null,
          company: formData.company?.trim() || null,
          visitorTypeId: formData.visitorTypeId || null,
          idProofType: formData.idProofType || null,
          idProofNumber: formData.idProofNumber?.trim() || null,
          purpose: formData.purpose?.trim() || null,
          photoUrl: photoUrl || null,
          signatureUrl: signatureUrl || null,
          consentGiven: true,
          consentVersion: "v1.0",
          vehicle: vehicleEnabled && capturedVehicle
            ? capturedVehicle.vehicleId
              ? { vehicleId: capturedVehicle.vehicleId }
              : {
                  type: capturedVehicle.type,
                  plateNumber: capturedVehicle.plateNumber,
                  otherPlate: capturedVehicle.otherPlate,
                }
            : undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("errors.registrationFailed"));
      }

      try {
        const animation = confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
        if (animation) {
          void animation.catch((animationError: unknown) => {
            console.error("Walk-in confirmation animation failed.", animationError);
          });
        }
      } catch (animationError: unknown) {
        console.error("Walk-in confirmation animation failed.", animationError);
      }

      const checkIn = data?.checkIn || data?.data;
      if (data?.approvalRequired) {
        setApprovalRequest({
          visitorName: data?.invitation?.visitor?.name || formData.name,
          hostName: data?.invitation?.host?.name || t("defaults.host"),
          passUrl: data?.invitation?.passUrl,
        });
        return;
      }
      if (!checkIn) {
        throw new Error(data?.error || t("errors.confirmationMissing"));
      }

      setIssuedBadge({
        badgeNumber: checkIn?.badgeNumber || t("defaults.badge"),
        visitorName: checkIn?.visitor?.name || formData.name || t("defaults.guest"),
        visitorCompany: checkIn?.visitor?.company || formData.company || t("defaults.guest"),
        visitorTypeName: checkIn?.visitor?.visitorTypeName || t("defaults.visitor"),
        badgeColor: checkIn?.visitor?.badgeColor || "hsl(var(--primary))",
        hostName: checkIn?.host?.name || checkIn?.hostEmployee?.user?.name || t("defaults.host"),
        hostOffice: checkIn?.host?.office || checkIn?.hostEmployee?.office?.name || t("defaults.reception"),
        photoUrl: checkIn?.visitor?.avatarUrl || photoUrl,
        issueDate: formatDateTime(checkIn?.checkInTime || new Date()),
        token: checkIn?.badgeNumber || checkIn?.id || t("defaults.badge"),
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : t("errors.registrationFailed"));
    } finally {
      setLoading(false);
    }
  };

  const fieldError = (field: WalkinField) =>
    fieldErrors[field] ? (
      <p id={`walkin-${field}-error`} className="mt-1.5 text-sm text-destructive">
        {fieldErrors[field]}
      </p>
    ) : null;

  const fieldClassName = "h-11 rounded-xl border-input bg-background text-sm";

  if (approvalRequest) {
    return (
      <div className="space-y-5">
        <Card className="space-y-4 rounded-2xl p-5 text-center sm:p-8">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10 text-warning">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
          </div>
          <div>
            <StatusPill tone="warning">{t("approval.status")}</StatusPill>
            <h2 className="mt-3 text-xl font-semibold text-foreground">{t("approval.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("approval.description", {
                visitor: approvalRequest.visitorName,
                host: approvalRequest.hostName,
              })}
            </p>
          </div>
        </Card>
        <NextStepHint href={approvalRequest.passUrl} title={t("nextStep")} actionLabel={t("approval.openPass")}>
          {t("approval.nextStepDescription")}
        </NextStepHint>
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="rounded-xl"
            onClick={() => {
              setApprovalRequest(null);
              setStep(1);
              setPhotoUrl(null);
              setSignatureUrl(null);
            }}
          >
            {t("actions.registerAnother")}
          </Button>
        </div>
      </div>
    );
  }

  if (issuedBadge) {
    return (
      <div className="space-y-5">
        <Card className="space-y-5 rounded-2xl p-5 text-center sm:p-8">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8" />
          </div>
          <div>
            <StatusPill tone="success">{t("success.status")}</StatusPill>
            <h2 className="mt-3 text-xl font-semibold text-foreground">{t("success.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("success.badgeIssued", { badge: issuedBadge.badgeNumber })}
            </p>
          </div>
          <BadgeCard data={issuedBadge} />
        </Card>
        <NextStepHint href="/checkin" title={t("nextStep")} actionLabel={t("success.openDesk")}>
          {t("success.nextStepDescription")}
        </NextStepHint>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            variant="outline"
            size="touch"
            className="rounded-xl"
            onClick={() => {
              setIssuedBadge(null);
              setFormData({
                name: "",
                phone: "",
                email: "",
                company: "",
                visitorTypeId: visitorTypes[0]?.id || "",
                hostEmployeeId: employees[0]?.id || "",
                purpose: defaultPurpose,
                idProofType: "Aadhaar / National ID",
                idProofNumber: "",
              });
              setPhotoUrl(null);
              setSignatureUrl(null);
              setStep(1);
            }}
          >
            {t("actions.registerAnother")}
          </Button>
          <Button type="button" size="touch" className="rounded-xl" onClick={requestLeave}>
            {t("success.openDirectory")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5 pb-36 md:pb-0">
      {!isWalkInAllowed && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <ShieldAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">{t("policy.disabledTitle")}</p>
            <p className="mt-1">{t("policy.disabledDescription")}</p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
        >
          <ShieldAlert aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <nav aria-label={t("stepper.label")} className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {t("stepper.stepOf", { step, total: 3 })}
            </p>
            <h2 className="mt-1 text-base font-semibold text-foreground">{stepTitles[step - 1]}</h2>
          </div>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            {Math.round((step / 3) * 100)}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t("stepper.progress")}
          aria-valuemin={1}
          aria-valuemax={3}
          aria-valuenow={step}
          className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${(step / 3) * 100}%` }} />
        </div>
        <ol className="grid grid-cols-3 gap-2">
          {stepTitles.map((stepTitle, index) => {
            const itemStep = index + 1;
            const isCurrent = step === itemStep;
            const isComplete = step > itemStep;
            return (
              <li
                key={stepTitle}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex min-w-0 items-center gap-2 rounded-xl px-2 py-2 text-xs sm:px-3 ${
                  isCurrent ? "bg-primary/10 text-primary" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    isCurrent
                      ? "bg-primary text-primary-foreground"
                      : isComplete
                        ? "bg-success/10 text-success"
                        : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isComplete ? <Check aria-hidden="true" className="h-4 w-4" /> : itemStep}
                </span>
                <span className="min-w-0 truncate font-medium">{stepTitle}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 && (
        <Card className="space-y-5 rounded-2xl p-4 sm:p-6">
          <div>
            <h2 className="text-lg font-semibold text-foreground">{t("visitor.title")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("visitor.description")}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="walkin-name">{t("fields.name")} *</Label>
              <div className="relative">
                <User aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="walkin-name"
                  autoFocus
                  autoComplete="name"
                  required
                  maxLength={200}
                  value={formData.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={fieldErrors.name ? "walkin-name-error" : undefined}
                  className={`${fieldClassName} pl-10`}
                />
              </div>
              {fieldError("name")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="walkin-phone">{t("fields.phone")} *</Label>
              <div className="relative">
                <Phone aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="walkin-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  minLength={5}
                  maxLength={40}
                  placeholder={t("placeholders.phone")}
                  value={formData.phone}
                  onChange={(event) => updateField("phone", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  aria-describedby={fieldErrors.phone ? "walkin-phone-error" : undefined}
                  className={`${fieldClassName} pl-10`}
                />
              </div>
              {fieldError("phone")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="walkin-email">
                {t("fields.email")} {isEmailRequired ? "*" : `(${t("optional")})`}
              </Label>
              <div className="relative">
                <Mail aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="walkin-email"
                  type="email"
                  autoComplete="email"
                  required={isEmailRequired}
                  maxLength={254}
                  placeholder={t("placeholders.email")}
                  value={formData.email}
                  onChange={(event) => updateField("email", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "walkin-email-error" : undefined}
                  className={`${fieldClassName} pl-10`}
                />
              </div>
              {fieldError("email")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="walkin-company">
                {t("fields.company")} {isCompanyRequired ? "*" : `(${t("optional")})`}
              </Label>
              <div className="relative">
                <Building aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="walkin-company"
                  autoComplete="organization"
                  required={isCompanyRequired}
                  maxLength={200}
                  placeholder={t("placeholders.company")}
                  value={formData.company}
                  onChange={(event) => updateField("company", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.company)}
                  aria-describedby={fieldErrors.company ? "walkin-company-error" : undefined}
                  className={`${fieldClassName} pl-10`}
                />
              </div>
              {fieldError("company")}
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="walkin-type">{t("fields.visitorType")}</Label>
              <Select value={formData.visitorTypeId} onValueChange={(value) => updateField("visitorTypeId", value)}>
                <SelectTrigger id="walkin-type" disabled={visitorTypes.length === 0} className={fieldClassName}>
                  <SelectValue placeholder={visitorTypes.length === 0 ? t("defaults.generalVisitor") : t("fields.visitorType")} />
                </SelectTrigger>
                <SelectContent>
                  {visitorTypes.map((type) => <SelectItem key={type.id} value={type.id}>{type.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <VehicleCaptureFields
            enabled={vehicleEnabled}
            onEnabledChange={setVehicleEnabled}
            value={capturedVehicle}
            onChange={setCapturedVehicle}
            savedVehicles={savedVehicles}
            copy={{
              arrivingByVehicle: t("vehicle.arrivingByVehicle"),
              vehicleType: t("vehicle.vehicleType"),
              plateNumber: t("vehicle.plateNumber"),
              otherPlate: t("vehicle.otherPlate"),
              savedVehicle: t("vehicle.savedVehicle"),
              addNewVehicle: t("vehicle.addNewVehicle"),
              normalizationPreview: t("vehicle.normalizationPreview"),
              invalidIndianPlate: t("vehicle.invalidIndianPlate"),
              invalidForeignPlate: t("vehicle.invalidForeignPlate"),
            }}
          />
        </Card>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <Card className="space-y-5 rounded-2xl p-4 sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-foreground">{t("meeting.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("meeting.description")}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="walkin-host">{t("fields.host")} *</Label>
              <Popover open={hostPickerOpen} onOpenChange={setHostPickerOpen}>
                <PopoverTrigger asChild><Button id="walkin-host" type="button" variant="outline" disabled={employees.length === 0} aria-invalid={Boolean(fieldErrors.hostEmployeeId)} aria-describedby={fieldErrors.hostEmployeeId ? "walkin-hostEmployeeId-error" : undefined} className={`${fieldClassName} justify-between font-normal`}><span className="flex min-w-0 items-center gap-2">{formData.hostEmployeeId && <UserAvatar name={employees.find((employee) => employee.id === formData.hostEmployeeId)?.user.name ?? ""} size="sm" seed={formData.hostEmployeeId}/>}<span className="truncate">{employees.find((employee) => employee.id === formData.hostEmployeeId)?.user.name || (employees.length === 0 ? t("meeting.noHosts") : t("fields.host"))}</span></span><ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" /></Button></PopoverTrigger>
                <PopoverContent className="w-[min(26rem,calc(100vw-2rem))] p-0" align="start"><Command><CommandInput placeholder={t("meeting.searchHosts")} aria-label={t("meeting.searchHosts")}/><CommandList><CommandEmpty>{t("meeting.noHostMatches")}</CommandEmpty>{employees.map((employee) => <CommandItem key={employee.id} value={`${employee.user.name} ${employee.user.email} ${employee.department?.name ?? ""}`} onSelect={() => { updateField("hostEmployeeId", employee.id); setHostPickerOpen(false); }}><UserAvatar name={employee.user.name} size="sm" seed={employee.id}/><span className="min-w-0"><span className="block truncate">{employee.user.name}</span>{employee.department?.name && <span className="block truncate text-xs text-muted-foreground">{employee.department.name}</span>}</span></CommandItem>)}</CommandList></Command></PopoverContent>
              </Popover>
              {fieldError("hostEmployeeId")}
              {employees.length === 0 && (
                <p className="pt-1 text-sm text-destructive">{t("meeting.addHost")}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="walkin-purpose">
                {t("fields.purpose")} {isPurposeRequired ? "*" : `(${t("optional")})`}
              </Label>
              <Input
                id="walkin-purpose"
                required={isPurposeRequired}
                maxLength={500}
                placeholder={t("placeholders.purpose")}
                value={formData.purpose}
                onChange={(event) => updateField("purpose", event.target.value)}
                aria-invalid={Boolean(fieldErrors.purpose)}
                aria-describedby={fieldErrors.purpose ? "walkin-purpose-error" : undefined}
                className={fieldClassName}
              />
              {fieldError("purpose")}
            </div>
          </Card>
          <Card className="space-y-5 rounded-2xl p-4 sm:p-6">
            <div>
              <h3 className="text-base font-semibold text-foreground">{t("identity.title")}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t("identity.description")}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="walkin-id-type">
                  {t("fields.idType")} {policy?.requireIdProof ? "*" : `(${t("optional")})`}
                </Label>
                <Select value={formData.idProofType} onValueChange={(value) => updateField("idProofType", value)}>
                  <SelectTrigger id="walkin-id-type" className={fieldClassName}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Aadhaar / National ID">{t("identity.options.nationalId")}</SelectItem>
                    <SelectItem value="Passport">{t("identity.options.passport")}</SelectItem>
                    <SelectItem value="Driving License">{t("identity.options.drivingLicense")}</SelectItem>
                    <SelectItem value="Corporate ID Card">{t("identity.options.corporateId")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="walkin-id-number">
                  {t("fields.idNumber")} {isIdNumberRequired ? "*" : `(${t("optional")})`}
                </Label>
                <Input
                  id="walkin-id-number"
                  required={isIdNumberRequired}
                  maxLength={100}
                  autoComplete="off"
                  placeholder={t("placeholders.idNumber")}
                  value={formData.idProofNumber}
                  onChange={(event) => updateField("idProofNumber", event.target.value)}
                  aria-invalid={Boolean(fieldErrors.idProofNumber)}
                  aria-describedby={fieldErrors.idProofNumber ? "walkin-idProofNumber-error" : undefined}
                  className={fieldClassName}
                />
                {fieldError("idProofNumber")}
              </div>
            </div>
          </Card>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <Card className="space-y-4 rounded-2xl p-4 sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-foreground">{t("verification.title")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("verification.description")}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="min-w-0 space-y-3 rounded-xl bg-muted/40 p-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{t("verification.photoTitle")}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {isPhotoRequired ? t("required") : t("optional")}
                  </p>
                </div>
                <CameraCapture onCapture={setPhotoUrl} onClear={() => setPhotoUrl(null)} />
              </section>
              <section className="min-w-0 space-y-3 rounded-xl bg-muted/40 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{t("verification.agreementTitle")}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{t("verification.agreementDescription")}</p>
                  </div>
                  {isNdaRequired && <StatusPill tone="warning">{t("required")}</StatusPill>}
                </div>
                <SignatureCanvas onSave={setSignatureUrl} onClear={() => setSignatureUrl(null)} />
              </section>
            </div>
          </Card>
        </div>
      )}

      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-background/95 px-3 py-3 shadow-lg backdrop-blur md:static md:flex md:justify-between md:border-0 md:bg-transparent md:px-0 md:py-0 md:shadow-none md:backdrop-blur-none">
        <Button
          type="button"
          variant="outline"
          size="touch"
          onClick={() => {
            setError(null);
            setFieldErrors({});
            setStep((current) => Math.max(1, current - 1));
          }}
          disabled={step === 1 || loading}
          className="hidden rounded-xl md:inline-flex"
        >
          <ArrowLeft aria-hidden="true" />
          {t("actions.back")}
        </Button>
        <div className="mx-auto flex w-full max-w-4xl gap-2 md:mx-0 md:w-auto">
          <Button type="button" variant="outline" size="touch" onClick={requestLeave} disabled={loading} className="rounded-xl">{t("actions.cancel")}</Button>
          {step > 1 && (
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => {
                setError(null);
                setFieldErrors({});
                setStep((current) => Math.max(1, current - 1));
              }}
              disabled={loading}
              className="flex-1 rounded-xl md:hidden"
            >
              <ArrowLeft aria-hidden="true" />
              {t("actions.back")}
            </Button>
          )}
          <Button
            type="submit"
            size="touch"
            disabled={loading || !isWalkInAllowed || (step === 2 && employees.length === 0)}
            className="flex-1 rounded-xl md:flex-none"
          >
            {loading ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" />
                {t("actions.submitting")}
              </>
            ) : step < 3 ? (
              <>
                {step === 1 ? t("actions.continueMeeting") : t("actions.continueVerification")}
                <ArrowRight aria-hidden="true" />
              </>
            ) : (
              <>
                {t("actions.requestApproval")}
                <Sparkles aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </div>
      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("unsaved.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("unsaved.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("unsaved.keepEditing")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push("/visitors")}>{t("unsaved.leave")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}
