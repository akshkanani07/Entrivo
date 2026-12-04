import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Feedback";

export default async function VisitorProfileLoading() {
  const t = await getTranslations("visitorProfile");
  return (
    <div className="mx-auto max-w-6xl space-y-6" role="status" aria-label={t("loading")}>
      <Skeleton className="h-4 w-40" />
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-12 rounded-xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
