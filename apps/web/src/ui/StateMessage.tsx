import type { ReactNode } from "react";

type StateMessageProps = {
  kind: "loading" | "empty" | "error";
  children: ReactNode;
};

/**
 * Loading, empty and error states share one shape so every screen reports them the same way.
 * Errors use role="alert" so assistive tech announces them; loading and empty use role="status".
 */
export function StateMessage({ kind, children }: StateMessageProps) {
  const role = kind === "error" ? "alert" : "status";
  return (
    <p className={`state-message state-message--${kind}`} role={role}>
      {children}
    </p>
  );
}
