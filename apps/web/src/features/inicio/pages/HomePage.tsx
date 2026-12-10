import { Navigate } from "react-router-dom";
import { useActiveMembership, usePlatformOperator } from "@/auth/session.ts";
import { dashboardFor } from "@/components/app/nav.ts";
import { esCO } from "@/locales/es-CO.ts";

/** "/" has no page of its own: a signed-in user is sent to the dashboard for their role. */
export default function HomePage() {
  const { active } = useActiveMembership();
  const operator = usePlatformOperator();
  if (!active || operator.isPending) return <p role="status">{esCO.auth.sessionLoading}</p>;

  const target = dashboardFor(active.roles, operator.data === true);
  if (target === "/") return <p role="alert">{esCO.shell.noDashboard}</p>;
  return <Navigate to={target} replace />;
}
