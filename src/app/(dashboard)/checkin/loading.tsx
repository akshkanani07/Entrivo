import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Feedback";

export default async function CheckinLoading() {
  const t = await getTranslations("checkinDesk");
  return (
    <div className="space-y-5" role="status" aria-label={t("loading")}>
      <Skeleton className="h-8 w-64 rounded-lg" />
      <Skeleton className="h-16 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
