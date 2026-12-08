import { useQuery } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchObligations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";

export function ConsejoCalendarioPage() {
  const t = esCO.calendario;
  const { data, isPending, isError, error } = useQuery({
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
          {t.error} ({error.message})
        </p>
      )}
      {data && (
        <ul className="list-cards">
          {data.items.map((item) => (
            <li key={item.id} className="card">
              <h2>{item.title}</h2>
              <p className="meta">
                {t.due}: {item.due_date} · {item.area}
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