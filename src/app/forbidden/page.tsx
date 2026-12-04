import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Background glow effects */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-destructive rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-primary rounded-full blur-[100px] pointer-events-none" />

      <div className="glass-card max-w-md w-full p-8 rounded-2xl border border-destructive/30 shadow-2xl text-center relative z-10 space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-destructive/100/10 border border-destructive/30 flex items-center justify-center text-destructive">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-destructive/100/10 border border-destructive/30 text-destructive text-xs font-semibold uppercase tracking-wider">
            <Lock className="w-3 h-3" />
            403 Access Restricted
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Permission Denied
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Your current security role does not have authorization to access this administrative module or resource. Contact your workplace administrator if you believe this is in error.
          </p>
        </div>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-medium text-sm transition-all shadow-lg shadow-indigo-600/20 active:scale-[0.98]"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Workplace Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

