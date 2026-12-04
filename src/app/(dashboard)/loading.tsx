export default function DashboardLoading() {
  return (
    <div role="status" aria-busy="true" className="space-y-5 p-1">
      <div className="h-8 w-64 animate-pulse rounded-[10px] bg-muted" />
      <div className="h-14 w-full animate-pulse rounded-[12px] bg-muted" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-[120px] animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(280px,.75fr)]">
        <div className="h-80 animate-pulse rounded-2xl bg-muted" />
        <div className="h-80 animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
