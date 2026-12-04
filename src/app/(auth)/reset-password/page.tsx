"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

function ResetPasswordContent() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasLength = password.length >= 10;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const isMatched = password.length > 0 && password === confirmPassword;

  const submitReset = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      setError(t("reset.tokenMissing"));
      return;
    }
    if (!hasLength || !hasUpper || !hasLower || !hasNumber) {
      setError(t("reset.complexity"));
      return;
    }
    if (!isMatched) {
      setError(t("reset.match"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || t("reset.failed"));
      }
      setSuccess(true);
      toast.success(t("reset.successToast"));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t("reset.failed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthLayout title={t("reset.successTitle")} subtitle={t("reset.successDescription")}>
        <div className="space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-[12px] bg-success-soft text-success">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <Button asChild size="lg" className="w-full">
            <Link href="/login">
              {t("reset.proceed")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("reset.title")} subtitle={t("reset.description")}>
      {error && (
        <div role="alert" aria-live="polite" className="mb-5 flex items-start gap-2 rounded-[10px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}
      <form onSubmit={submitReset} className="space-y-4">
        <div className="relative">
          <Lock className="absolute left-3.5 top-[2.85rem] z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="password" label={t("reset.password")} value={password} onChange={(event) => setPassword(event.target.value)} required className="pl-10" />
        </div>
        <div className="relative">
          <Lock className="absolute left-3.5 top-[2.85rem] z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input type="password" label={t("reset.confirm")} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required className="pl-10" />
        </div>
        <div className="grid gap-1.5 rounded-[10px] bg-muted p-3 text-xs text-muted-foreground">
          <p className={hasLength ? "text-success" : ""}>{t("reset.length")}</p>
          <p className={hasUpper && hasLower ? "text-success" : ""}>{t("reset.case")}</p>
          <p className={hasNumber ? "text-success" : ""}>{t("reset.number")}</p>
          <p className={isMatched ? "text-success" : ""}>{t("reset.matchLabel")}</p>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading || !hasLength || !hasUpper || !hasLower || !hasNumber || !isMatched}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          {t("reset.submit")}
        </Button>
      </form>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
