import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";

type StateMessageProps =
  | { variant: "empty"; message: string }
  | { variant: "error"; message: string; retryLabel?: string; onRetry?: () => void };

/** Error and empty states. Loading is shown with Skeleton by the caller. */
export function StateMessage(props: StateMessageProps) {
  if (props.variant === "empty") {
    return <p className="py-10 text-center text-sm text-muted-foreground">{props.message}</p>;
  }
  return (
    <Alert variant="destructive" className="flex flex-col gap-3">
      <AlertDescription>{props.message}</AlertDescription>
      {props.onRetry && props.retryLabel && (
        <div>
          <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={props.onRetry}>
            {props.retryLabel}
          </Button>
        </div>
      )}
    </Alert>
  );
}
