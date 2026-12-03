import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Feedback";

export default async function SecurityLoading() {
  const t = await getTranslations("securityDesk");
  return (
    <div className="space-y-5" role="status" aria-label={t("loading")}>
      <Skeleton className="h-8 w-56 rounded-lg" />
      <Skeleton className="h-16 rounded-2xl" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}
