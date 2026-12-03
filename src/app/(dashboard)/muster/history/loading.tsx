import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Feedback";

export default async function MusterHistoryLoading() {
  const t = await getTranslations("muster");
  return (
    <div className="space-y-5" role="status" aria-label={t("historyLoading")}>
      <Skeleton className="h-8 w-64 rounded-lg" />
      <Skeleton className="h-20 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
