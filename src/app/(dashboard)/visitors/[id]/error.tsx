"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";

export default function VisitorProfileError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("visitorProfile");
  return (
    <Alert variant="destructive" className="mx-auto max-w-xl rounded-2xl border-destructive/30 bg-destructive/10 p-6 text-center">
      <h2 className="text-lg font-semibold text-foreground">{t("loadErrorTitle")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t("loadErrorDescription")}</p>
      <Button
        type="button"
        onClick={reset}
        className="mt-4 h-10 rounded-xl"
      >
        {t("retry")}
      </Button>
    </Alert>
  );
}
