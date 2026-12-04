export default function AuthLoading() {
  return (
    <div role="status" aria-busy="true" className="min-h-screen bg-background p-4 lg:grid lg:grid-cols-2">
      <div className="hidden rounded-2xl bg-navy lg:block" />
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] w-full max-w-[440px] items-center">
        <div className="h-96 w-full animate-pulse rounded-2xl bg-muted" />
      </div>
    </div>
  );
}
