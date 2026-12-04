"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";

export default function DashboardError({ reset }: { reset: () => void }) {
  const t = useTranslations("dashboard");
  return (
    <div role="alert" className="mx-auto max-w-lg py-12">
      <EmptyState
        title={t("loadFailedTitle")}
        description={t("loadFailedDescription")}
        actions={
          <Button type="button" onClick={reset}>
            {t("retry")}
          </Button>
        }
      />
    </div>
  );
}
