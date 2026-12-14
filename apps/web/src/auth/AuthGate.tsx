import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { errorMessage, setUnauthorizedHandler } from "@/api/client";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { authClient } from "./client";
import { DEV_AUTH_BYPASS } from "./dev-auth";
import { copropertyLabel, useActiveMembership, useMemberships, usePlatformOperator, type Membership } from "./session";
import { endSessionCache } from "./active-coproperty";
import { switchCoproperty } from "./switch-coproperty";
import { SessionActions, SessionSkeleton } from "./session-states.tsx";
import { loginPathFor } from "../features/auth/safe-next.ts";

/**
 * Requires a Better Auth session (skipped only under the dev bypass) and an active coproperty
 * before any routed child mounts. Without one, the user picks from their memberships.
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const location = useLocation();

  // An expired session (401 from the API) cancels and clears cached data without refetching it,
  // so the handler cannot re-enter through a query; then it returns to sign-in, carrying the
  // current deep link as `next` so login sends the user back to the page they were on.
  const currentPath = `${location.pathname}${location.search}${location.hash}`;
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void endSessionCache(qc).then(() => navigate(loginPathFor(currentPath), { replace: true }));
    });
  }, [navigate, qc, currentPath]);

  if (DEV_AUTH_BYPASS) return <CopropertyGate>{children}</CopropertyGate>;
  return <SessionGate>{children}</SessionGate>;
}

function SessionGate({ children }: { children: ReactNode }) {
  const session = authClient.useSession();
  const location = useLocation();
  if (session.isPending) return <SessionSkeleton />;
  if (!session.data) {
    // Keep the original path so the sign-in page can send the user back to it after login.
    return <Navigate to={loginPathFor(`${location.pathname}${location.search}${location.hash}`)} replace />;
  }
  return <CopropertyGate>{children}</CopropertyGate>;
}

function CopropertyGate({ children }: { children: ReactNode }) {
  const { isPending, isError, memberships, active, refetch } = useActiveMembership();
  const operator = usePlatformOperator();
  if (isPending) return <SessionSkeleton />;
  if (isError) {
    return (
      <div className="mx-auto max-w-md p-6">
        <StateMessage
          variant="error"
          message={esCO.shell.membershipsError}
          retryLabel={esCO.common.retry}
          onRetry={() => void refetch()}
          action={<SessionActions />}
        />
      </div>
    );
  }
  if (active) return children;
  // A platform operator with no copropiedad membership goes to plataforma (CEO decision 2026-12-10),
  // which needs no active coproperty, so the gate lets them through. Everyone else still picks one.
  if (memberships.length === 0) {
    if (operator.isPending) return <SessionSkeleton />;
    if (operator.data === true) return children;
  }
  return <CopropertyPicker memberships={memberships} />;
}

function CopropertyPicker({ memberships }: { memberships: Membership[] }) {
  const qc = useQueryClient();
  const { refetch } = useMemberships();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const autoSelected = useRef(false);

  const choose = useCallback(async (id: string) => {
    setBusy(true);
    setError(null);
    try {
      await switchCoproperty(qc, id);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }, [qc]);

  // A single membership needs no choice: select it once and never retry on failure.
  useEffect(() => {
    if (autoSelected.current || memberships.length !== 1) return;
    autoSelected.current = true;
    void choose(memberships[0].coproperty_id);
  }, [memberships, choose]);

  if (memberships.length === 0) {
    return (
      <div className="mx-auto max-w-md p-6">
        <StateMessage
          variant="empty"
          message={esCO.shell.noMemberships}
          action={<SessionActions onRetry={() => void refetch()} />}
        />
      </div>
    );
  }

  return (
    <section className="mx-auto flex max-w-md flex-col gap-4 p-6" aria-labelledby="copropiedad-picker">
      <h1 id="copropiedad-picker" className="text-xl font-semibold tracking-tight">
        {esCO.auth.copropertyTitle}
      </h1>
      <ul className="flex flex-col gap-2">
        {memberships.map((m) => (
          <li key={m.coproperty_id}>
            <Button
              variant="outline"
              className="h-auto min-h-11 w-full flex-col items-start gap-0.5 py-3 text-left"
              disabled={busy}
              onClick={() => void choose(m.coproperty_id)}
            >
              <span className="font-medium">{copropertyLabel(m)}</span>
              <span className="text-xs text-muted-foreground">
                {m.roles.map((r) => esCO.shell.roles[r]).join(" · ")}
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {error && <StateMessage variant="error" message={error} />}
    </section>
  );
}
