import { useEffect, useState, type ComponentProps } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, "type"> & {
  pending: boolean;
  /** Set true when the mutation succeeds; the check mark shows for 2 seconds. */
  done: boolean;
  pendingLabel: string;
  doneLabel: string;
};

/** Submit button with pending and success feedback, announced through role="status". */
export function SubmitButton({
  pending,
  done,
  pendingLabel,
  doneLabel,
  children,
  disabled,
  className,
  ...props
}: SubmitButtonProps) {
  const [showDone, setShowDone] = useState(false);

  useEffect(() => {
    if (!done) return;
    setShowDone(true);
    const timer = setTimeout(() => setShowDone(false), 2000);
    return () => clearTimeout(timer);
  }, [done]);

  return (
    <>
      <Button
        type="submit"
        disabled={pending || disabled}
        className={cn("min-h-11 sm:min-h-9", className)}
        {...props}
      >
        {pending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
        {!pending && showDone && <Check aria-hidden="true" />}
        {children}
      </Button>
      <span role="status" className="sr-only">
        {pending ? pendingLabel : showDone ? doneLabel : ""}
      </span>
    </>
  );
}
