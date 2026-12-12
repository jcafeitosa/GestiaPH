import type { ReactNode } from "react";
import { StateMessage } from "@/components/app/StateMessage";
import { esCO } from "@/locales/es-CO";
import { cn } from "@/lib/utils";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Skeleton } from "@/ui/skeleton";

export type ChartCardStatus = "loading" | "empty" | "error" | "ready";

export type ChartCardProps = {
  title: string;
  description?: string;
  /** Controls shown at the top right, e.g. a period selector or export button. */
  actions?: ReactNode;
  status: ChartCardStatus;
  emptyMessage: string;
  errorMessage?: string;
  error?: unknown;
  onRetry?: () => void;
  /** Reserved height for the body, so loading, empty and ready states do not shift the layout. */
  height?: number;
  headingLevel?: 2 | 3;
  children?: ReactNode;
  className?: string;
};

/** Card with a title and one body state: loading skeleton, empty message, error with retry, or the chart. */
export function ChartCard({
  title,
  description,
  actions,
  status,
  emptyMessage,
  errorMessage,
  error,
  onRetry,
  height = 280,
  headingLevel = 3,
  children,
  className,
}: ChartCardProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <Card className={cn("gap-4", className)}>
      <CardHeader>
        <CardTitle>
          <Heading className="text-base font-semibold text-foreground">{title}</Heading>
        </CardTitle>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
        {actions && <CardAction>{actions}</CardAction>}
      </CardHeader>
      <CardContent aria-busy={status === "loading"} style={{ minHeight: height }}>
        {status === "loading" && <Skeleton className="w-full" style={{ height }} />}
        {status === "empty" && (
          <div className="flex items-center justify-center" style={{ minHeight: height }}>
            <StateMessage variant="empty" message={emptyMessage} />
          </div>
        )}
        {status === "error" && (
          <StateMessage
            variant="error"
            message={errorMessage ?? (error === undefined ? esCO.common.loadError : undefined)}
            error={error}
            retryLabel={onRetry ? esCO.table.retry : undefined}
            onRetry={onRetry}
          />
        )}
        {status === "ready" && children}
      </CardContent>
    </Card>
  );
}
