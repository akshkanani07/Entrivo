"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ShieldCheck,
  Mail,
  Lock,
  ArrowRight,
  Loader2,
  AlertCircle,
  Wand2,
  CheckCircle2,
  KeyRound,
  Eye,
  EyeOff,
  QrCode,
  BellRing,
  FileCheck2,
  Check,
} from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { toast } from "sonner";
import { getRoleHome } from "@/lib/role-home";
import type { UserRole } from "@/types";
import { useTranslations } from "next-intl";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [authMode, setAuthMode] = useState<"PASSWORD" | "MAGIC_LINK">("PASSWORD");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle2FAVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorCode.trim()) {
      setError(t("login.enterCode"));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken,
          code: twoFactorCode.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t("login.verificationFailed"));
      }

      toast.success(t("login.identityVerified"));
      router.push(getRoleHome(data.user.role as UserRole));
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : t("login.verificationFailed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (challengeToken) {
      return handle2FAVerify(e);
    }
    if (!email) {
      setError(t("login.enterWorkEmail"));
      return;
    }

    if (authMode === "MAGIC_LINK") {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/magic-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || t("login.magicLinkFailed"));
        setMagicSent(true);
        toast.success(t("login.magicLinkSent"));
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : t("login.magicLinkFailed");
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setError(t("login.enterPassword"));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, twoFactorCode }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || t("login.authenticationFailed"));
      }

      if (data.requires2FA && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        toast.info(t("login.twoFactorRequired"));
        return;
      }

      toast.success(t("login.welcomeToast"));
      router.push(getRoleHome(data.user.role as UserRole));
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : t("login.failed");
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };



  const inputClassName = `w-full rounded-[10px] border bg-card py-3 pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground transition focus:outline-none focus-visible:ring-2 ${
    error
      ? "border-destructive focus:ring-destructive/20"
      : "border-input focus:border-primary focus:ring-ring/25"
  }`;

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,0.9fr)]">
      <aside
        aria-label={t("platformOverview")}
        className="relative isolate flex min-h-[360px] flex-col overflow-hidden border-b border-navy/20 bg-navy text-navy-foreground px-6 py-7 sm:px-10 sm:py-10 lg:min-h-screen lg:border-b-0 lg:border-r lg:px-12 lg:py-12 xl:px-16"
      >
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-30 [background-image:radial-gradient(hsl(var(--primary-foreground)/0.18)_1px,transparent_1px)] [background-size:24px_24px]" />

        <Link href="/" className="flex w-fit items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary-foreground/15 bg-primary-foreground/10 shadow-lg shadow-sm">
            <ShieldCheck className="h-6 w-6 text-primary-foreground/80" aria-hidden="true" />
          </span>
          <span className="text-xl font-bold tracking-tight text-primary-foreground/80">Entrivo</span>
        </Link>

        <div className="my-12 max-w-xl sm:my-14 lg:my-auto lg:py-20">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/80">
            {t("overviewTagline")}
          </p>
          <h1 className="max-w-lg text-3xl font-semibold leading-tight tracking-tight text-primary-foreground/80 sm:text-4xl xl:text-5xl">
            {t("overviewTitle")}
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-6 text-primary-foreground/80 sm:text-base">
            {t("overviewDescription")}
          </p>

          <ul className="mt-9 grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <li className="flex items-center gap-3 text-sm text-primary-foreground/80">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary-foreground/15 bg-primary-foreground/10 text-primary-foreground/80">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("featurePreregistration")}</span>
            </li>
            <li className="flex items-center gap-3 text-sm text-primary-foreground/80">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/15 bg-cyan-400/10 text-cyan-200">
                <BellRing className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("featureNotifications")}</span>
            </li>
            <li className="flex items-center gap-3 text-sm text-primary-foreground/80">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-300/15 bg-violet-400/10 text-violet-200">
                <FileCheck2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>{t("featureAuditReady")}</span>
            </li>
          </ul>
        </div>

        <div className="mt-auto border-t border-primary-foreground/15 pt-5">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/70">
            {t("trustLabel")}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs text-primary-foreground/80 sm:grid-cols-4">
            {[t("trustTls"), t("trustIsolation"), t("trustTwoFactor"), t("trustAudit")].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="flex min-h-[560px] items-center justify-center px-4 py-10 sm:px-8 lg:min-h-screen lg:px-10 lg:py-12">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: "easeOut" }}
          className="w-full max-w-[440px]"
        >
          <div className="rounded-2xl border border-divider bg-card p-5 shadow-md sm:p-8">
              <header className="mb-7">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">{t("login.welcomeBack")}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {t("login.description")}
                </p>
              </header>

              <div
                role="group"
                aria-label={t("login.chooseMethod")}
                className="relative mb-6 grid grid-cols-2 rounded-xl border border-border bg-card p-1"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-1 left-1 top-1 w-[calc(50%_-_0.25rem)] rounded-lg bg-primary shadow-sm transition-transform duration-300 ease-out"
                  style={{
                    transform:
                      authMode === "PASSWORD"
                        ? "translateX(0)"
                        : "translateX(calc(100% + 0.5rem))",
                  }}
                />
                <button
                  type="button"
                  aria-pressed={authMode === "PASSWORD"}
                  onClick={() => {
                    setAuthMode("PASSWORD");
                    setMagicSent(false);
                    setError(null);
                  }}
                  className={`relative z-10 min-h-10 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm ${
                    authMode === "PASSWORD" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t("login.passwordLogin")}
                </button>
                <button
                  type="button"
                  aria-pressed={authMode === "MAGIC_LINK"}
                  onClick={() => {
                    setAuthMode("MAGIC_LINK");
                    setError(null);
                  }}
                  className={`relative z-10 flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm ${
                    authMode === "MAGIC_LINK" ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("login.magicLink")}
                </button>
              </div>

              {error && (
                <div
                  id="login-error"
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/[0.08] p-3 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {challengeToken ? (
                <form onSubmit={handle2FAVerify} className="space-y-5">
                  <div className="mb-2 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-primary/30 bg-primary text-primary-foreground">
                      <KeyRound className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">{t("login.twoFactorChallenge")}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      {t("login.twoFactorDescription")}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="two-factor-code" className="mb-2 block text-sm font-medium text-muted-foreground">
                      {t("login.securityCodeLabel")}
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        id="two-factor-code"
                        type="text"
                        autoComplete="one-time-code"
                        value={twoFactorCode}
                        onChange={(e) => setTwoFactorCode(e.target.value)}
                        placeholder={t("login.securityCodePlaceholder")}
                        autoFocus
                        required
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "login-error" : undefined}
                        className={`w-full rounded-xl border bg-card py-3 pl-11 pr-4 text-center font-mono text-lg tracking-widest text-foreground placeholder-slate-600 focus:outline-none focus:ring-2 ${
                          error
                            ? "border-destructive/30 focus:ring-rose-500/20"
                            : "border-border focus:border-primary/30 focus:ring-ring"
                        }`}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        <span>{t("login.verifyingCode")}</span>
                      </>
                    ) : (
                      <>
                        <span>{t("login.verifyContinue")}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setChallengeToken(null);
                      setTwoFactorCode("");
                      setError(null);
                    }}
                    className="w-full rounded-lg py-2 text-center text-xs text-muted-foreground transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    &larr; {t("login.cancelAndTryAnother")}
                  </button>
                </form>
              ) : magicSent ? (
                <div className="space-y-3 rounded-xl border border-border bg-card p-5 text-center">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-success/30 bg-success text-success">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">{t("login.magicLinkDispatched")}</h3>
                  <p className="text-xs leading-5 text-muted-foreground">
                    {t("login.checkInbox")} <strong className="text-foreground">{email}</strong>. {t("login.clickSecureLink")}
                  </p>
                  <button
                    type="button"
                    onClick={() => setMagicSent(false)}
                    className="rounded-lg px-3 py-2 text-xs font-semibold text-primary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("login.usePassword")}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label htmlFor="login-email" className="mb-2 block text-sm font-medium text-muted-foreground">
                      {t("login.workEmail")}
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t("login.emailPlaceholder")}
                        aria-invalid={Boolean(error)}
                        aria-describedby={error ? "login-error" : undefined}
                        className={inputClassName}
                      />
                    </div>
                  </div>

                  {authMode === "PASSWORD" && (
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <label htmlFor="login-password" className="text-sm font-medium text-muted-foreground">
                          {t("login.password")}
                        </label>
                        <Link
                          href="/forgot-password"
                          className="rounded text-xs font-medium text-primary transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {t("login.forgot")}
                        </Link>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <input
                          id="login-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={t("login.passwordPlaceholder")}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? "login-error" : undefined}
                          className={`${inputClassName} pr-12`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((visible) => !visible)}
                          aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                          aria-pressed={showPassword}
                          className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {authMode === "PASSWORD" && (
                    <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-border bg-card accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      />
                      {t("login.rememberMe")}
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        <span>{t("login.authenticating")}</span>
                      </>
                    ) : (
                      <>
                        <span>{authMode === "MAGIC_LINK" ? t("login.sendMagicLink") : t("login.signIn")}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>
              )}

              <GoogleSignInButton onError={(msg) => setError(msg)} />

              <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">
                {t("login.termsAgreement")}{" "}
                <Link href="/terms" className="text-primary hover:text-primary-hover hover:underline">
                  {t("termsOfService")}
                </Link>{" "}
                {t("and")}{" "}
                <Link href="/privacy" className="text-primary hover:text-primary-hover hover:underline">
                  {t("privacyPolicy")}
                </Link>{t("period")}
              </p>
          </div>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("login.newOrganization")}{" "}
            <Link
              href="/register"
              className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("login.registerCompany")}
            </Link>
          </p>
        </motion.div>
      </section>
    </main>
  );
}
