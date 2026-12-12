import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import { Skeleton } from "@/ui/skeleton";
import { endSessionCache } from "./active-coproperty";
import { authClient } from "./client";

/** Loading placeholder while the session or memberships resolve. */
export function SessionSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="mx-auto grid w-full max-w-md gap-4 p-6">
      <span className="sr-only">{esCO.auth.sessionLoading}</span>
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}

/** Ends the Better Auth session and clears cached data before returning to sign-in. */
export function SignOutButton() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const signOut = () => {
    authClient.signOut().finally(() => {
      void endSessionCache(qc).then(() => navigate("/entrar", { replace: true }));
    });
  };
  return (
    <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={signOut}>
      {esCO.auth.signOut}
    </Button>
  );
}

/** Recovery actions for a session-level error or an empty membership list. */
export function SessionActions({ onRetry }: { onRetry?: () => void }) {
  return (
    <>
      {onRetry && (
        <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={onRetry}>
          {esCO.common.retry}
        </Button>
      )}
      <SignOutButton />
    </>
  );
}
