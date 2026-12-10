import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Definition list of key figures. Only values the API returns belong here. */
export function KpiGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">{children}</dl>;
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        {Icon && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
        {value}
        {hint && <span className="mt-1 block text-xs font-normal tracking-normal text-muted-foreground">{hint}</span>}
      </dd>
    </div>
  );
}
