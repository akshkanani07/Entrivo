"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CheckCircle2, KeyRound, Loader2, ShieldCheck, Tablet } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/Button";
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

export function PairingClient() {
  const router = useRouter();
  const requestLocale = useLocale();
  const locale = normalizeLocale(requestLocale) ?? DEFAULT_LOCALE;
  const t = useTranslations("kiosk");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successName, setSuccessName] = useState<string | null>(null);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setCode(event.target.value.replace(/\D/g, "").slice(0, 8));
    setError(null);
  };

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

  const handlePair = async (event: React.FormEvent) => {
    event.preventDefault();
    if (code.length !== 8) {
      const message = t("pairingCodeRequired");
      setError(message);
      toast.error(message);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/kiosk/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || t("pairingFailed"));
      }

      setSuccessName(data.kiosk?.name || t("pairingDefaultName"));
      toast.success(data.message || t("pairingSuccessToast"));
      window.setTimeout(() => {
        router.push("/kiosk");
        router.refresh();
      }, 1500);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : t("pairingFailed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-5 sm:px-8 sm:py-7">
        <header className="flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Tablet aria-hidden="true" className="size-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold tracking-wide text-foreground">{t("brand")}</p>
                <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                  {t("pairingBadge")}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{t("pairingSubhead")}</p>
            </div>
          </div>

          <Select value={locale} onValueChange={(value) => void changeLocale(value)}>
            <SelectTrigger aria-label={t("language")} className="h-12 w-auto min-w-32 self-end bg-card sm:self-auto">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="en">{t("languageEnglish")}</SelectItem>
              <SelectItem value="hi">{t("languageHindi")}</SelectItem>
              <SelectItem value="gu">{t("languageGujarati")}</SelectItem>
            </SelectContent>
          </Select>
        </header>

        <section className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,28rem)] lg:gap-16">
          <div className="mx-auto w-full max-w-2xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-success/10 px-4 py-2 text-sm font-medium text-success">
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t("pairingSecurity")}
            </div>
            <div className="space-y-3">
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                {successName ? t("pairingSuccess") : t("pairingTitle")}
              </h1>
              <p className="max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
                {successName
                  ? t("pairingConnected", { name: successName })
                  : t("pairingDescription")}
              </p>
            </div>
            <div className="flex items-start gap-4 rounded-2xl bg-card p-5 shadow-sm">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <KeyRound aria-hidden="true" className="size-5" />
              </div>
              <div className="space-y-1">
                <p className="font-medium text-foreground">{t("pairingCodeLabel")}</p>
                <p className="text-sm leading-6 text-muted-foreground">{t("pairingCodeHint")}</p>
              </div>
            </div>
          </div>

          <Card className="mx-auto w-full max-w-md rounded-2xl border-border p-5 shadow-lg sm:p-7">
            {successName ? (
              <div className="space-y-6 py-6 text-center" role="status" aria-live="polite">
                <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-success/10 text-success">
                  <CheckCircle2 aria-hidden="true" className="size-8" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-foreground">{t("pairingSuccess")}</h2>
                  <p className="text-sm text-muted-foreground">{t("pairingRedirect")}</p>
                </div>
                <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
                  <span>{t("pairingRedirecting")}</span>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePair} className="space-y-6">
                <div className="space-y-2">
                  <h2 className="text-xl font-semibold text-foreground">{t("pairingTitle")}</h2>
                  <p className="text-sm leading-6 text-muted-foreground">{t("pairingDescription")}</p>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="kiosk-pairing-code" className="text-sm">
                    {t("pairingCodeLabel")}
                  </Label>
                  <Input
                    id="kiosk-pairing-code"
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    placeholder="00000000"
                    value={code}
                    onChange={handleInputChange}
                    aria-invalid={Boolean(error)}
                    aria-describedby="kiosk-pairing-hint"
                    className="h-16 text-center font-mono text-2xl tracking-[0.3em] sm:text-3xl"
                  />
                  <p id="kiosk-pairing-hint" className="text-sm leading-6 text-muted-foreground">
                    {t("pairingExpiry")}
                  </p>
                </div>

                {error && (
                  <Alert variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button
                  type="submit"
                  size="touch"
                  disabled={loading || code.length !== 8}
                  className="h-14 w-full text-base"
                >
                  {loading ? (
                    <>
                      <Loader2 aria-hidden="true" className="size-5 animate-spin motion-reduce:animate-none" />
                      {t("pairingVerifying")}
                    </>
                  ) : (
                    <>
                      {t("pairingAction")}
                      <ArrowRight aria-hidden="true" className="size-5" />
                    </>
                  )}
                </Button>

                <p className="flex items-center justify-center gap-2 text-center text-xs leading-5 text-muted-foreground">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-success" />
                  {t("pairingTokenNote")}
                </p>
              </form>
            )}
          </Card>
        </section>

        <footer className="border-t border-border/70 pt-4 text-center text-xs text-muted-foreground">
          {t("pairingFooter")}
        </footer>
      </div>
    </main>
  );
}
