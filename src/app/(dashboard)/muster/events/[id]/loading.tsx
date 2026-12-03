import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Feedback";

export default async function MusterEventLoading() {
  const t = await getTranslations("muster");
  return (
    <div className="space-y-5" role="status" aria-label={t("loadingEvent")}>
      <Skeleton className="h-8 w-64 rounded-lg" />
      <Skeleton className="h-28 rounded-2xl" />
      <Skeleton className="h-14 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}
