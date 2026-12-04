import React from "react";
import Link from "next/link";
import {
  Code2,
  Key,
  Webhook,
  Calendar,
  CheckCircle2,
  FileJson,
  ExternalLink,
  ShieldCheck,
  Terminal,
  Zap,
  ArrowRight,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Entrivo Developer Hub & REST API Reference",
  description: "Build visitor automations with Entrivo Public REST API v1, Zapier, Make.com, and real-time webhooks.",
};

export default function DevelopersPage() {
  return (
    <div className="min-h-screen bg-background text-muted-foreground flex flex-col">
      {/* Top Navigation */}
      <header className="h-16 border-b border-primary/30 bg-background/90 backdrop-blur sticky top-0 z-20 px-6 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr bg-primary bg-primary flex items-center justify-center shadow-glow-sm">
            <ShieldCheck className="w-5 h-5 text-foreground" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-foreground flex items-center gap-2">
            ENTRIVO
            <span className="text-[10px] font-semibold text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/30">
              DEVELOPER HUB
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <a
            href="/api/v1/openapi.json"
            target="_blank"
            className="flex items-center gap-1.5 text-primary hover:text-primary transition-colors"
          >
            <FileJson className="w-4 h-4" />
            <span>OpenAPI 3.0 Spec</span>
          </a>
          <Link
            href="/integrations"
            className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary text-primary-foreground transition-colors"
          >
            Manage API Keys
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <div className="border-b border-primary/30 bg-gradient-to-b bg-primary to-transparent py-12 px-6">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-semibold text-primary">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>REST API v1.0 • OpenAPI 3.0 • Production Ready</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Entrivo Developer Platform
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-2xl leading-relaxed">
            Integrate enterprise workplace access, visitor check-in telemetry, pass scheduling, and
            event triggers into your HRIS, Slack, Microsoft Teams, Zapier, and custom internal systems.
          </p>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-6 py-10 space-y-12 flex-1 w-full">
        {/* Authentication Card */}
        <section className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Key className="w-5 h-5" />
            <h2 className="text-lg font-bold text-foreground">Authentication & API Keys</h2>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            All requests to the Entrivo Public API (<code className="text-primary font-mono">/api/v1/*</code>)
            require a Bearer API key passed in the <code className="text-primary font-mono">Authorization</code> HTTP header.
            Keys carry prefixes <code className="text-success font-mono">ent_live_</code> or <code className="text-warning font-mono">ent_test_</code>.
          </p>

          <div className="p-4 rounded-xl bg-card border border-border font-mono text-xs text-muted-foreground overflow-x-auto">
            <span className="text-primary font-bold">curl</span> -X GET https://api.entrivo.com/api/v1/visitors \<br />
            &nbsp;&nbsp;-H <span className="text-success">&quot;Authorization: Bearer ent_live_3f98a12e4b09c...&quot;</span> \<br />
            &nbsp;&nbsp;-H <span className="text-success">&quot;Content-Type: application/json&quot;</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3 rounded-xl bg-card/60 border border-border text-xs">
              <span className="text-muted-foreground block font-semibold">Scope: visitors:read</span>
              <p className="text-muted-foreground mt-1">Query visitor directories and visit history</p>
            </div>
            <div className="p-3 rounded-xl bg-card/60 border border-border text-xs">
              <span className="text-muted-foreground block font-semibold">Scope: invitations:write</span>
              <p className="text-muted-foreground mt-1">Schedule, reschedule, or cancel visitor passes</p>
            </div>
            <div className="p-3 rounded-xl bg-card/60 border border-border text-xs">
              <span className="text-muted-foreground block font-semibold">Scope: webhooks:manage</span>
              <p className="text-muted-foreground mt-1">Register real-time REST-hooks for Zapier / Make</p>
            </div>
          </div>
        </section>

        {/* Integration Recipes (Zapier, Make.com, Node.js) */}
        <section className="space-y-6">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-warning" />
            <h2 className="text-lg font-bold text-foreground">Integration Recipes</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Zapier Recipe */}
            <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-warning/10 text-warning border border-warning/30 flex items-center justify-center font-bold text-xs">
                    Z
                  </span>
                  Zapier Catch Hook
                </span>
                <span className="text-[10px] bg-muted px-2 py-0.5 rounded text-muted-foreground font-mono">
                  REST-Hook
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Subscribe Zapier to real-time visitor check-ins automatically.
              </p>
              <div className="p-3.5 rounded-xl bg-card border border-border font-mono text-xs text-muted-foreground overflow-x-auto">
                <span className="text-primary">POST</span> /api/v1/webhooks<br />
                {JSON.stringify({
                  target_url: "https://hooks.zapier.com/hooks/catch/123/xyz/",
                  event: "visitor.checked_in",
                }, null, 2)}
              </div>
            </div>

            {/* Make.com Recipe */}
            <div className="glass-card rounded-2xl border border-primary/30 p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-foreground flex items-center gap-2">
                  <span className="w-6 h-6 rounded-lg bg-primary/100/20 text-primary border border-primary/30 flex items-center justify-center font-bold text-xs">
                    M
                  </span>
                  Make.com Webhook Module
                </span>
                <span className="text-[10px] bg-muted px-2 py-0.5 rounded text-muted-foreground font-mono">
                  Instant Trigger
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Trigger Make scenario when security blacklist incidents are flagged.
              </p>
              <div className="p-3.5 rounded-xl bg-card border border-border font-mono text-xs text-muted-foreground overflow-x-auto">
                <span className="text-primary">POST</span> /api/v1/webhooks<br />
                {JSON.stringify({
                  target_url: "https://hook.eu1.make.com/abcdef12345",
                  event: "security.alert",
                }, null, 2)}
              </div>
            </div>
          </div>
        </section>

        {/* Webhook Signature Verification Guide */}
        <section className="glass-card rounded-2xl border border-primary/30 p-6 space-y-4">
          <div className="flex items-center gap-2 text-primary">
            <Webhook className="w-5 h-5" />
            <h2 className="text-lg font-bold text-foreground">Verifying Webhook Signatures (HMAC-SHA256)</h2>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Entrivo signs every outbound webhook using your webhook&apos;s secret key. Verify signatures to ensure the payload was sent by Entrivo and was not tampered with.
          </p>

          <div className="p-4 rounded-xl bg-card border border-border font-mono text-xs text-muted-foreground space-y-1 overflow-x-auto">
            <div className="text-muted-foreground">{"// Node.js Verification Example"}</div>
            <div>const crypto = require(&apos;crypto&apos;);</div>
            <br />
            <div>function verifyEntrivoSignature(secret, rawBody, signatureHeader, timestampHeader) &#123;</div>
            <div className="pl-4">const expected = &apos;sha256=&apos; + crypto.createHmac(&apos;sha256&apos;, secret).update(`$&#123;timestampHeader&#125;.$&#123;rawBody&#125;`).digest(&apos;hex&apos;);</div>
            <div className="pl-4">return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));</div>
            <div>&#125;</div>
          </div>
        </section>

        {/* Endpoints Reference Grid */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-bold text-foreground">API Endpoints Overview</h2>
            </div>
            <a
              href="/api/v1/openapi.json"
              target="_blank"
              className="text-xs text-primary hover:text-foreground flex items-center gap-1 font-semibold"
            >
              Raw OpenAPI JSON <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="glass-card rounded-2xl border border-primary/30 divide-y divide-slate-800/80 overflow-hidden text-xs">
            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-info/10 text-info border border-info/30">GET</span>
                <span className="font-mono text-muted-foreground">/api/v1/visitors</span>
              </div>
              <span className="text-muted-foreground">List visitors with search & pagination</span>
            </div>

            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-success/10 text-success border border-success/30">POST</span>
                <span className="font-mono text-muted-foreground">/api/v1/invitations</span>
              </div>
              <span className="text-muted-foreground">Create visitor pass & trigger calendar sync</span>
            </div>

            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-destructive/10 text-destructive border border-destructive/30">POST</span>
                <span className="font-mono text-muted-foreground">/api/v1/invitations/&#123;id&#125;/cancel</span>
              </div>
              <span className="text-muted-foreground">Cancel invitation and remove from calendar</span>
            </div>

            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-warning/10 text-warning border border-warning/30">POST</span>
                <span className="font-mono text-muted-foreground">/api/v1/invitations/&#123;id&#125;/reschedule</span>
              </div>
              <span className="text-muted-foreground">Reschedule visit date/time</span>
            </div>

            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-info/10 text-info border border-info/30">GET</span>
                <span className="font-mono text-muted-foreground">/api/v1/checkins</span>
              </div>
              <span className="text-muted-foreground">Query visitor check-in & checkout timestamps</span>
            </div>

            <div className="p-3.5 flex items-center justify-between hover:bg-card/40">
              <div className="flex items-center gap-2.5">
                <span className="px-2 py-0.5 rounded font-mono font-bold bg-success/10 text-success border border-success/30">POST</span>
                <span className="font-mono text-muted-foreground">/api/v1/webhooks</span>
              </div>
              <span className="text-muted-foreground">Subscribe REST-hook target URL</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

