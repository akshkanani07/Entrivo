"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";

export default function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || t("forgot.failed"));
      }
      setSubmitted(true);
      toast.success(t("forgot.successTitle"));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t("forgot.failed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title={t("forgot.title")} subtitle={t("forgot.description")}>
      {error && (
        <div role="alert" aria-live="polite" className="mb-5 flex items-start gap-2 rounded-[10px] border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {error}
        </div>
      )}
      {submitted ? (
        <div className="space-y-4 text-center" aria-live="polite">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[10px] bg-success-soft text-success">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-foreground">{t("forgot.successTitle")}</h2>
          <p className="text-sm leading-6 text-muted-foreground">
            {t("forgot.successDescription", { email })}
          </p>
          <Button asChild variant="secondary" className="w-full">
            <Link href="/login">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t("forgot.back")}
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="relative">
            <Mail className="absolute left-3.5 top-[2.85rem] z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="email"
              label={t("forgot.email")}
              placeholder={t("forgot.emailPlaceholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="pl-10"
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            {t("forgot.submit")}
          </Button>
          <div className="text-center">
            <Link href="/login" className="inline-flex min-h-10 items-center gap-2 rounded-[10px] px-3 text-sm font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t("forgot.back")}
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
