export function AdminPageSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading admin content"
      className="space-y-6"
    >
      <span className="sr-only">Loading page content...</span>

      {/* Header skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded-md bg-muted" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-md bg-muted" />
        </div>
        <div className="h-9 w-32 animate-pulse rounded-md bg-muted" />
      </div>

      {/* KPI / Summary cards skeleton */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-xl border bg-card p-5 shadow-xs"
          >
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-7 w-20 animate-pulse rounded bg-muted" />
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>

      {/* Table / Content skeleton */}
      <div className="space-y-4 rounded-xl border bg-card p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="h-9 w-64 max-w-full animate-pulse rounded-md bg-muted" />
          <div className="flex gap-2">
            <div className="h-9 w-28 animate-pulse rounded-md bg-muted" />
            <div className="h-9 w-28 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
        <div className="space-y-2.5 pt-2">
          {Array.from({ length: 6 }).map((_, rowIdx) => (
            <div
              key={rowIdx}
              className="h-12 w-full animate-pulse rounded-md bg-muted/70"
            />
          ))}
        </div>
      </div>
    </div>
  );
}