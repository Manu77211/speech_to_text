"use client";

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 animate-pulse space-y-2"
        >
          <div className="h-3 w-24 rounded bg-[var(--surface-subtle)]" />
          <div className="h-6 w-16 rounded bg-[var(--surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ mode }: { mode: "table" | "cards" }) {
  if (mode === "cards") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 animate-pulse space-y-3"
          >
            <div className="h-4 w-1/2 rounded bg-[var(--surface-subtle)]" />
            <div className="h-3 w-full rounded bg-[var(--surface-subtle)]" />
            <div className="h-3 w-4/5 rounded bg-[var(--surface-subtle)]" />
            <div className="h-6 w-1/3 rounded bg-[var(--surface-subtle)]" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 px-4 py-3.5 border-b last:border-b-0 border-[var(--border)] animate-pulse"
        >
          <div className="w-4 h-4 rounded bg-[var(--surface-subtle)]" />
          <div className="h-4 w-40 rounded bg-[var(--surface-subtle)]" />
          <div className="h-3 flex-1 rounded bg-[var(--surface-subtle)]" />
          <div className="h-5 w-16 rounded bg-[var(--surface-subtle)]" />
        </div>
      ))}
    </div>
  );
}
