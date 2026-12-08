import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchMonthClose } from "../api/finance.ts";
import { esCO } from "../locales/es-CO.ts";

export function ConsejoFinanzasPage() {
  const t = esCO.finanzas;
  const [period, setPeriod] = useState("2025-11");
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["finance", "month-close", period],
    queryFn: () => fetchMonthClose(period),
  });

  return (
    <section className="page" aria-labelledby="fin-title">
      <h1 id="fin-title">{t.title}</h1>
      <DevSessionPanel />
      <form
        className="dev-form"
        onSubmit={(e) => {
          e.preventDefault();
          void refetch();
        }}
      >
        <label>
          {t.period}
          <input
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            pattern="\d{4}-\d{2}"
          />
        </label>
        <button type="submit">{t.load}</button>
      </form>
      {isPending && <p role="status">{t.loading}</p>}
      {isError && (
        <p className="error" role="alert">
          {t.error} ({error.message})
        </p>
      )}
      {data && (
        <ul className="widget-grid">
          <li className="card">
            <h2>{t.bank}</h2>
            <p>{data.bank_reconciled ? t.yes : t.no}</p>
          </li>
          <li className="card">
            <h2>{t.wompi}</h2>
            <p>{data.wompi_matched ? t.yes : t.no}</p>
          </li>
          <li className="card">
            <h2>{t.ledger}</h2>
            <p>{data.ledger_closed ? t.yes : t.no}</p>
          </li>
        </ul>
      )}
    </section>
  );
}