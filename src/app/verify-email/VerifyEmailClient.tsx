"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ArrowRight, Mail, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/AuthLayout";

export function VerifyEmailClient() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<"idle" | "verifying" | "success" | "error">(
    token ? "verifying" : "idle"
  );
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [emailInput, setEmailInput] = useState<string>("");
  const [resendSuccess, setResendSuccess] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!token) return;

    let mounted = true;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!mounted) return;
        if (res.ok && data.success) {
          setStatus("success");
          toast.success("Email verified successfully!");
        } else {
          setStatus("error");
          setErrorMessage(data.error || "Email verification link has expired or is invalid.");
        }
      })
      .catch(() => {
        if (!mounted) return;
        setStatus("error");
        setErrorMessage("Network error occurred while verifying email.");
      });

    return () => {
      mounted = false;
    };
  }, [token]);

  const handleResend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) {
      toast.error("Please enter your work email.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/auth/resend-verification", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: emailInput.trim() }),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setResendSuccess(true);
          toast.success("Verification link sent! Please check your inbox.");
        } else {
          toast.error(data.error || "Failed to resend verification link.");
        }
      } catch {
        toast.error("Network error. Please try again.");
      }
    });
  };

  return (
    <AuthLayout
      title="Workplace security verification"
      subtitle="Entrivo Identity & Access Management"
    >

        {status === "verifying" && (
          <div className="py-8 text-center space-y-4">
            <RefreshCw className="w-8 h-8 text-primary animate-spin mx-auto" />
            <p className="text-sm text-muted-foreground font-medium">
              Verifying your cryptographic security token...
            </p>
            <p className="text-xs text-muted-foreground">
              Please wait while we confirm your workplace authorization.
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="py-6 text-center space-y-5">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-success/10 border border-success/30 text-success mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">Email Confirmed!</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Your email address has been successfully verified. Your workplace permissions are now active.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center justify-center w-full gap-2 px-5 py-3 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-medium text-sm transition-all shadow-lg shadow-indigo-600/30"
            >
              <span>Continue to Terminal Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {(status === "error" || status === "idle") && (
          <div className="space-y-6">
            {status === "error" && (
              <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-destructive">Verification Link Invalid or Expired</p>
                  <p className="text-xs text-destructive mt-1">{errorMessage}</p>
                </div>
              </div>
            )}

            <div className="text-center">
              <h2 className="text-sm font-semibold text-muted-foreground">
                {status === "idle" ? "Verify Your Workplace Email" : "Request a New Verification Link"}
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Enter the work email registered with your Entrivo account to receive an instant verification link.
              </p>
            </div>

            {resendSuccess ? (
              <div className="p-4 rounded-xl bg-success/10 border border-success/30 text-success text-sm text-center space-y-2">
                <CheckCircle2 className="w-6 h-6 text-success mx-auto" />
                <p className="font-semibold text-success">Verification Link Sent</p>
                <p className="text-xs text-success">
                  Please check your inbox (and spam folder) for the 24-hour verification link.
                </p>
              </div>
            ) : (
              <form onSubmit={handleResend} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1.5">
                    Registered Work Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="name@company.com"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-card border border-border rounded-xl text-sm text-muted-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/30 focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isPending}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-medium text-sm transition-all shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2"
                >
                  {isPending ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Sending link...</span>
                    </>
                  ) : (
                    <span>Send Verification Link</span>
                  )}
                </button>
              </form>
            )}

            <div className="pt-4 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
              <Link href="/login" className="hover:text-primary transition-colors">
                &larr; Back to Sign In
              </Link>
              <Link href="/terms" className="hover:text-muted-foreground transition-colors">
                Terms & Privacy
              </Link>
            </div>
          </div>
        )}
    </AuthLayout>
  );
}

