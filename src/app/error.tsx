"use client";

import React, { useEffect } from "react";
import { AlertTriangle, RefreshCw, Database, Home } from "lucide-react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application Error Caught by Boundary:", error);
  }, [error]);

  const isDbError =
    error.message?.includes("Can't reach database") ||
    error.message?.includes("PrismaClient") ||
    error.message?.includes("localhost:5432") ||
    error.message?.includes("P1001");

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 text-foreground select-none">
      <div className="max-w-lg w-full glass-card border border-destructive/30 p-8 rounded-2xl shadow-2xl relative overflow-hidden text-center">
        <div className="absolute top-0 right-0 w-32 h-32 bg-destructive/100/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-destructive/10 border border-destructive/30 flex items-center justify-center text-destructive">
          {isDbError ? <Database className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7" />}
        </div>

        <h2 className="text-xl font-bold tracking-tight text-foreground mb-2">
          {isDbError ? "Database Server Offline" : "System Error Encountered"}
        </h2>

        <p className="text-xs text-muted-foreground leading-relaxed mb-6">
          {isDbError ? (
            <>
              Entrivo is unable to connect to PostgreSQL at{" "}
              <code className="text-destructive font-mono bg-destructive/10 px-1.5 py-0.5 rounded">
                localhost:5432
              </code>
              . Please verify that your local PostgreSQL service is running.
            </>
          ) : (
            error.message || "An unexpected error occurred while processing the request."
          )}
        </p>

        {isDbError && (
          <div className="mb-6 p-4 rounded-xl bg-card border border-border text-left">
            <span className="text-[11px] font-bold text-muted-foreground block mb-1.5 uppercase tracking-wider">
              Quick Fix Instructions:
            </span>
            <p className="text-xs text-muted-foreground mb-2">
              Open PowerShell as Administrator and run:
            </p>
            <div className="p-2 rounded-lg bg-card border border-border font-mono text-xs text-primary select-all">
              net start postgresql-x64-18
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              Or open Windows <span className="text-muted-foreground font-medium">Services</span> app (services.msc) and start the <span className="text-muted-foreground font-medium">postgresql-x64-18</span> service.
            </p>
          </div>
        )}

        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-semibold text-xs transition-all shadow-glow"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry Connection
          </button>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-muted hover:bg-muted text-muted-foreground font-semibold text-xs border border-border transition-colors"
          >
            <Home className="w-3.5 h-3.5" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
