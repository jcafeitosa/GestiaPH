import * as React from "react";
import { cn } from "@/lib/utils";

/** Single-line text field. Matches the shadcn Input API; styling is plain Tailwind. */
const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "flex h-10 w-full rounded-md border border-[var(--border)] bg-transparent px-3 py-2 text-base",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[Highlight]",
        "disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-[var(--danger)]",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
