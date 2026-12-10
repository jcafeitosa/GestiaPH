import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Width out of 12 columns on wide screens (xl). */
export type DashboardSpan = 3 | 4 | 6 | 8 | 12;

// Tailwind only generates classes it can see in full, so every span is spelled out.
const xlSpan: Record<DashboardSpan, string> = {
  3: "xl:col-span-3",
  4: "xl:col-span-4",
  6: "xl:col-span-6",
  8: "xl:col-span-8",
  12: "xl:col-span-12",
};

// Two columns on md: spans of 8 or more take the full row, the rest take one column.
const mdSpan: Record<DashboardSpan, string> = {
  3: "md:col-span-1",
  4: "md:col-span-1",
  6: "md:col-span-1",
  8: "md:col-span-2",
  12: "md:col-span-2",
};

export type DashboardGridProps = { children: ReactNode; className?: string };

/** 1 column on mobile, 2 on md, 12 on xl. Each child declares its span with DashboardItem. */
export function DashboardGrid({ children, className }: DashboardGridProps) {
  return <div className={cn("grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12", className)}>{children}</div>;
}

export type DashboardItemProps = { span?: DashboardSpan; children: ReactNode; className?: string };

export function DashboardItem({ span = 12, children, className }: DashboardItemProps) {
  return <div className={cn("min-w-0", mdSpan[span], xlSpan[span], className)}>{children}</div>;
}
