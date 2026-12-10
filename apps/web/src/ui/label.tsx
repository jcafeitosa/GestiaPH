import * as React from "react";
import { cn } from "@/lib/utils";

/** Native label, so every field has an explicit association without an extra Radix dependency. */
const Label = React.forwardRef<HTMLLabelElement, React.ComponentProps<"label">>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("text-sm font-medium leading-none", className)}
      {...props}
    />
  ),
);
Label.displayName = "Label";

export { Label };
