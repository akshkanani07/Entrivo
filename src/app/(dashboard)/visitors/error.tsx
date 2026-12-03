"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";

export default function VisitorsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("visitorList");

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <Card role="alert" className="border-destructive/40">
        <EmptyState
          icon={<AlertCircle aria-hidden="true" className="h-6 w-6" />}
          title={t("errorTitle")}
          description={t("errorDescription")}
          actions={
            <Button type="button" className="min-h-11" onClick={reset}>
              {t("retry")}
            </Button>
          }
        />
      </Card>
    </main>
  );
}
