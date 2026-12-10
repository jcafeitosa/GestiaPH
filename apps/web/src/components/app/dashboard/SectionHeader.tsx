import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SectionHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** Heading level so the page outline stays correct. */
  level?: 2 | 3;
  className?: string;
};

/** Title and description on the left, actions on the right; stacks on mobile. */
export function SectionHeader({ title, description, actions, level = 2, className }: SectionHeaderProps) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <header className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="min-w-0">
        <Heading className="text-lg font-semibold tracking-tight text-foreground">{title}</Heading>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
