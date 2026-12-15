import type { ReactNode } from "react";
import { errorMessage, errorReference } from "@/api/client.ts";
import { ErrorReference } from "./ErrorReference.tsx";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";

type StateMessageProps =
  | { variant: "empty"; message: string; action?: ReactNode }
  | { variant: "info"; message: string; action?: ReactNode }
  | {
      variant: "error";
      message?: string;
      error?: unknown;
      retryLabel?: string;
      onRetry?: () => void;
      action?: ReactNode;
    };

/** Empty, informational and error states. Loading is shown with Skeleton by the caller. */
export function StateMessage(props: StateMessageProps) {
  if (props.variant === "empty") {
    return (
      <div className="grid justify-items-center gap-3 py-10 text-center">
        <p className="text-sm text-muted-foreground">{props.message}</p>
        {props.action}
      </div>
    );
  }
  if (props.variant === "info") {
    return (
      <Alert className="flex flex-col gap-3">
        <AlertDescription>{props.message}</AlertDescription>
        {props.action && <div className="flex flex-wrap gap-2">{props.action}</div>}
      </Alert>
    );
  }
  const message = props.message ?? errorMessage(props.error);
  const requestId = errorReference(props.error, message);
  return (
    <Alert variant="destructive" className="flex flex-col gap-3">
      <AlertDescription>{message}</AlertDescription>
      {requestId && <ErrorReference key={requestId} requestId={requestId} />}
      {(props.onRetry && props.retryLabel) || props.action ? (
        <div className="flex flex-wrap gap-2">
          {props.onRetry && props.retryLabel && (
            <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={props.onRetry}>
              {props.retryLabel}
            </Button>
          )}
          {props.action}
        </div>
      ) : null}
    </Alert>
  );
}
