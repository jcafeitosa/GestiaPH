import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchMonthClose } from "../api/finance.ts";
import { esCO } from "../locales/es-CO.ts";
import {
  currentPeriodInBogota,
  PERIOD_PATTERN,
  PERIOD_REGEX,
} from "../lib/format.ts";

export function ConsejoFinanzasPage() {
  const t = esCO.finanzas;
  const [period, setPeriod] = useState(currentPeriodInBogota);
  const [draft, setDraft] = useState(period);
  const draftValid = PERIOD_REGEX.test(draft);
  const { data, isPending, isError } = useQuery({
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
          if (PERIOD_REGEX.test(draft)) setPeriod(draft);
        }}
      >
        <label htmlFor="fin-period">{t.period}</label>
        <input
          id="fin-period"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          pattern={PERIOD_PATTERN}
          aria-invalid={!draftValid}
          aria-describedby="fin-period-hint"
          autoComplete="off"
        />
        <p id="fin-period-hint" className="meta">
          {t.periodHint}
        </p>
        <button type="submit" disabled={!draftValid}>
          {t.load}
        </button>
      </form>
      {isPending && <p role="status">{t.loading}</p>}
      {isError && (
        <p className="error" role="alert">
          {t.error}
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
