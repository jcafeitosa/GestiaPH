import { useQuery } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";
import { fetchCouncilDashboardSummary } from "../api/council.ts";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { esCO } from "../locales/es-CO.ts";
import { StateMessage } from "../ui/StateMessage.tsx";
import { StatTile } from "../ui/StatTile.tsx";

export function ConsejoPage() {
  const t = esCO.consejo;

  const { data, isPending, isError } = useQuery({
    queryKey: ["council", "dashboard-summary"],
    queryFn: fetchCouncilDashboardSummary,
  });

  return (
    <section className="page" aria-labelledby="consejo-title">
      <h1 id="consejo-title">{t.title}</h1>
      <nav className="subnav" aria-label={t.subnav}>
        <NavLink to="/consejo/aprobaciones">{t.links.aprobaciones}</NavLink>
        <NavLink to="/consejo/calendario">{t.links.calendario}</NavLink>
        <NavLink to="/consejo/finanzas">{t.links.finanzas}</NavLink>
      </nav>
      <DevSessionPanel />

      {isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {isError && <StateMessage kind="error">{t.error}</StateMessage>}
      {data && (
        <dl className="stat-grid">
          <StatTile label={t.widgets.approvals} value={data.widgets.pending_approvals_m36} />
          <StatTile
            label={t.widgets.rendicion}
            value={data.widgets.rendicion_period_open_m32 ?? t.none}
          />
          <StatTile
            label={t.widgets.prestacion}
            value={data.widgets.prestacion_administradora_pending ? t.yes : t.no}
          />
          <StatTile
            label={t.widgets.portal}
            value={data.widgets.portal_transparencia_nivel ?? t.none}
          />
        </dl>
      )}
    </section>
  );
}
