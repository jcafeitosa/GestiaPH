import { useQuery } from "@tanstack/react-query";
import { NavLink } from "react-router-dom";
import { fetchCouncilDashboardSummary } from "../api/council.ts";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { esCO } from "../locales/es-CO.ts";

export function ConsejoPage() {
  const t = esCO.consejo;

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["council", "dashboard-summary"],
    queryFn: fetchCouncilDashboardSummary,
  });

  return (
    <section className="page" aria-labelledby="consejo-title">
      <h1 id="consejo-title">{t.title}</h1>
      <p className="meta">{t.shell}</p>
      <nav className="subnav" aria-label={t.subnav}>
        <NavLink to="/consejo/aprobaciones">{t.links.aprobaciones}</NavLink>
        <NavLink to="/consejo/calendario">{t.links.calendario}</NavLink>
        <NavLink to="/consejo/finanzas">{t.links.finanzas}</NavLink>
      </nav>
      <DevSessionPanel />

      {isPending && <p role="status">{t.loading}</p>}
      {isError && (
        <p className="error" role="alert">
          {t.error} ({error.message})
        </p>
      )}
      {data && (
        <ul className="widget-grid">
          <li className="card">
            <h2>{t.widgets.approvals}</h2>
            <p className="metric">{data.widgets.pending_approvals_m36}</p>
          </li>
          <li className="card">
            <h2>{t.widgets.rendicion}</h2>
            <p>{data.widgets.rendicion_period_open_m32 ?? t.none}</p>
          </li>
          <li className="card">
            <h2>{t.widgets.prestacion}</h2>
            <p>
              {data.widgets.prestacion_administradora_pending ? t.yes : t.no}
            </p>
          </li>
          <li className="card">
            <h2>{t.widgets.portal}</h2>
            <p>{data.widgets.portal_transparencia_nivel ?? t.none}</p>
          </li>
        </ul>
      )}
    </section>
  );
}