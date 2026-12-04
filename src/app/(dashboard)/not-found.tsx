"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Feedback";

export default function DashboardNotFound() {
  const t = useTranslations("nav");
  return (
    <div className="mx-auto max-w-lg py-12">
      <EmptyState
        title={t("titleEntrivo")}
        description=""
        actions={
          <Button asChild>
            <Link href="/">{t("itemDashboard")}</Link>
          </Button>
        }
      />
    </div>
  );
}
