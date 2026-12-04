"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";

export default function MusterEventError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("muster");
  return (
    <Alert variant="destructive" className="mx-auto max-w-xl rounded-2xl border-destructive/30 bg-destructive/10 p-6">
      <h2 className="text-lg font-semibold text-foreground">{t("pageErrorTitle")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t("pageErrorDescription")}</p>
      <Button type="button" onClick={reset} className="mt-4 h-10 rounded-xl">
        {t("retry")}
      </Button>
    </Alert>
  );
}
