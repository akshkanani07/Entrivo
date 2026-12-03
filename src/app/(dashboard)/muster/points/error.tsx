"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/alert";

export default function MusterPointsError({ reset }: { reset: () => void }) {
  const t = useTranslations("muster");
  return (
    <Alert variant="destructive" className="mx-auto max-w-xl rounded-2xl border-destructive/30 bg-destructive/10 p-5">
      <p>{t("pointsError")}</p>
      <Button type="button" variant="secondary" onClick={reset} className="mt-4 h-10 rounded-xl">
        {t("retry")}
      </Button>
    </Alert>
  );
}
