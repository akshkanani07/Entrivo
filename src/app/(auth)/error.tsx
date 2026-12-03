"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";

export default function AuthError({ reset }: { reset: () => void }) {
  const t = useTranslations("auth");
  return (
    <div role="alert" className="mx-auto max-w-lg py-12">
      <EmptyState
        title={t("login.failed")}
        description=""
        actions={
          <Button type="button" onClick={reset}>
            {t("login.retry")}
          </Button>
        }
      />
    </div>
  );
}
