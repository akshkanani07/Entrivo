import React from "react";
import Link from "next/link";
import { Shield, ArrowLeft, Lock, FileText } from "lucide-react";

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-muted-foreground flex flex-col justify-between selection:bg-primary selection:text-primary-foreground">
      {/* Background ambient lighting */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-primary blur-[130px] rounded-full" />
        <div className="absolute top-1/3 -right-40 w-[500px] h-[400px] bg-info blur-[120px] rounded-full" />
      </div>

      {/* Header */}
      <header className="relative z-10 border-b border-border bg-card/70 backdrop-blur-md sticky top-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground shadow-glow transition-transform group-hover:scale-105">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="font-black text-lg text-foreground tracking-tight">
                Entrivo
              </span>
              <span className="text-[10px] font-bold text-primary block tracking-widest uppercase -mt-1">
                Legal & Compliance
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-4 text-xs font-medium">
            <Link
              href="/terms"
              className="px-3 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card/60 transition-colors flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span>Terms of Service</span>
            </Link>
            <Link
              href="/privacy"
              className="px-3 py-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card/60 transition-colors flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5 text-success" />
              <span>Privacy Policy</span>
            </Link>
            <Link
              href="/login"
              className="ml-2 px-3.5 py-1.5 rounded-lg bg-primary text-primary border border-primary/30 hover:bg-primary hover:text-primary-foreground transition-all flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to App</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1 w-full">
        {children}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-border bg-card/80 backdrop-blur-md py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <div>
            <p className="font-semibold text-muted-foreground">
              © {new Date().getFullYear()} Entrivo Workplace Access Technologies Inc. All rights reserved.
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Compliant with the Digital Personal Data Protection (DPDP) Act 2023 and ISO/IEC 27001 security standards.
            </p>
          </div>
          <div className="flex items-center gap-6 text-[11px]">
            <Link href="/terms" className="hover:text-primary transition-colors">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-primary transition-colors">
              Privacy & Consent
            </Link>
            <a
              href={`mailto:${process.env.GRIEVANCE_EMAIL || process.env.CONTACT_EMAIL || "support@entrivo.com"}`}
              className="hover:text-primary transition-colors"
            >
              Grievance Officer ({process.env.GRIEVANCE_EMAIL || process.env.CONTACT_EMAIL || "support@entrivo.com"})
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

