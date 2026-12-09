import { useQuery } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchObligations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { formatDateOnly } from "../lib/format.ts";

export function ConsejoCalendarioPage() {
  const t = esCO.calendario;
  const { data, isPending, isError } = useQuery({
    queryKey: ["obligations"],
    queryFn: fetchObligations,
  });

  return (
    <section className="page" aria-labelledby="cal-title">
      <h1 id="cal-title">{t.title}</h1>
      <DevSessionPanel />
      {isPending && <p role="status">{t.loading}</p>}
      {isError && (
        <p className="error" role="alert">
          {t.error}
        </p>
      )}
      {data && (
        <ul className="list-cards">
          {data.items.map((item) => (
            <li key={item.id} className="card">
              <h2>{item.title}</h2>
              <p className="meta">
                {t.due}: {formatDateOnly(item.due_date)} ·{" "}
                {esCO.labels.obligationArea[item.area]}
              </p>
              {item.council_signature_required && (
                <p className="badge">{t.signature}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
