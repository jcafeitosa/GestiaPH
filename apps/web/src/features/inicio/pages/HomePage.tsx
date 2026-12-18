import { Navigate } from "react-router-dom";
import { useActiveMembership, usePlatformOperator, usePlatformTwoFactor } from "@/auth/session.ts";
import { SessionActions, SessionSkeleton } from "@/auth/session-states.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { dashboardFor } from "@/components/app/nav.ts";
import { esCO } from "@/locales/es-CO.ts";

/** "/" has no page of its own: a signed-in user is sent to the dashboard for their role. */
export default function HomePage() {
  const { active, refetch } = useActiveMembership();
  const operator = usePlatformOperator();
  const twoFactor = usePlatformTwoFactor();
  if (operator.isPending || (operator.data === true && twoFactor.isPending)) {
    return <SessionSkeleton />;
  }
  // Operators land on plataforma even with no copropiedad membership (CEO decision 2026-12-10).
  // Without two-factor auth they go to account security first, the only page the gate lets them use.
  if (operator.data === true) {
    return <Navigate to={twoFactor.data === true ? "/plataforma" : "/cuenta/seguridad"} replace />;
  }
  if (!active) return <SessionSkeleton />;

  const target = dashboardFor(active.roles, false);
  if (target === "/") {
    return (
      <div className="mx-auto max-w-md p-6">
        <StateMessage variant="info" message={esCO.shell.noDashboard} action={<SessionActions onRetry={() => void refetch()} />} />
      </div>
    );
  }
  return <Navigate to={target} replace />;
}
