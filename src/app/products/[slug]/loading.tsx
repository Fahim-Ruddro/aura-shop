export default function ProductDetailLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product details"
      className="mx-auto max-w-6xl px-4 py-12"
    >
      <div className="mb-6 h-4 w-64 animate-pulse rounded bg-muted" />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-square w-full animate-pulse rounded-2xl bg-muted" />
        <div className="space-y-4">
          <div className="h-4 w-36 animate-pulse rounded bg-muted" />
          <div className="h-10 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-8 w-32 animate-pulse rounded bg-muted" />
          <div className="h-20 w-full animate-pulse rounded bg-muted" />
          <div className="flex gap-3 pt-4">
            <div className="h-12 w-32 animate-pulse rounded-lg bg-muted" />
            <div className="h-12 flex-1 animate-pulse rounded-lg bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}