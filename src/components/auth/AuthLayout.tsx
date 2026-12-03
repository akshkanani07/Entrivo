"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Globe2, ShieldCheck, QrCode, BellRing, FileCheck2 } from "lucide-react";
import { ReactNode, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/Button";

export function AuthLayout({
  title,
  subtitle,
  children,
  hideLanguageSwitcher = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  hideLanguageSwitcher?: boolean;
}) {
  const t = useTranslations("auth");
  const navT = useTranslations("nav");
  const locale = useLocale();
  const router = useRouter();
  const [savingLanguage, setSavingLanguage] = useState(false);

  const languageOptions = [
    { locale: "en" as const, label: navT("languageEnglish") },
    { locale: "gu" as const, label: navT("languageGujarati") },
    { locale: "hi" as const, label: navT("languageHindi") },
  ];

  const changeLanguage = async (nextLocale: "en" | "gu" | "hi") => {
    if (nextLocale === locale) return;
    setSavingLanguage(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale }),
      });
      router.refresh();
    } finally {
      setSavingLanguage(false);
    }
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,0.9fr)]">
      <aside
        aria-label={t("platformOverview")}
        className="relative isolate hidden min-h-screen flex-col overflow-hidden bg-navy px-12 py-12 text-navy-foreground lg:flex xl:px-16"
      >
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-30 [background-image:radial-gradient(hsl(var(--primary-foreground)/0.18)_1px,transparent_1px)] [background-size:24px_24px]" />
        <Link href="/" className="flex w-fit items-center gap-3 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-navy-foreground/15 bg-navy-foreground/10">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight">Entrivo</span>
        </Link>
        <div className="my-auto max-w-xl py-16">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-navy-foreground/70">{t("overviewTagline")}</p>
          <h2 className="max-w-lg text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">{t("overviewTitle")}</h2>
          <p className="mt-5 max-w-lg text-base leading-7 text-navy-foreground/75">{t("overviewDescription")}</p>
          <ul className="mt-9 grid gap-4">
            {[
              { icon: QrCode, label: t("featurePreregistration") },
              { icon: BellRing, label: t("featureNotifications") },
              { icon: FileCheck2, label: t("featureAuditReady") },
            ].map((feature) => (
              <li key={feature.label} className="flex items-center gap-3 text-sm text-navy-foreground/90">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-navy-foreground/15 bg-navy-foreground/10">
                  <feature.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                {feature.label}
              </li>
            ))}
          </ul>
        </div>
        <div className="border-t border-navy-foreground/10 pt-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-navy-foreground/60">{t("trustLabel")}</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 text-xs text-navy-foreground/75 xl:grid-cols-4">
            {[t("trustTls"), t("trustIsolation"), t("trustTwoFactor"), t("trustAudit")].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8 lg:px-10">
        <div className="w-full max-w-[440px]">
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link href="/" className="flex items-center gap-2 rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-navy text-navy-foreground">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-bold">Entrivo</span>
            </Link>
          </div>
          {!hideLanguageSwitcher && (
            <div className="mb-3 flex justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton label={t("language")} variant="ghost" size="md" className="h-10 w-10 rounded-lg">
                    <Globe2 className="h-5 w-5" aria-hidden="true" />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-48 rounded-xl p-1.5">
                  {languageOptions.map((option) => (
                    <DropdownMenuItem
                      key={option.locale}
                      disabled={savingLanguage}
                      onSelect={() => void changeLanguage(option.locale)}
                      className="min-h-10 justify-between rounded-lg"
                    >
                      {option.label}
                      {locale === option.locale && <Check className="h-4 w-4 text-primary" aria-hidden="true" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
          <div className="rounded-2xl border border-divider bg-card p-5 shadow-md sm:p-8">
            <header className="mb-7">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
              {subtitle && <p className="mt-2 text-sm leading-6 text-muted-foreground">{subtitle}</p>}
            </header>
            {children}
          </div>
        </div>
      </section>
    </main>
  );
}
