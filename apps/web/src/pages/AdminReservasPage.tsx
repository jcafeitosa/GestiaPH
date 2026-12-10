import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchReservations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { formatDateTime } from "../lib/format.ts";

export function AdminReservasPage() {
  const t = esCO.reservas;

  const reservations = useQuery({
    queryKey: ["reservations"],
    queryFn: fetchReservations,
  });

  return (
    <section className="page" aria-labelledby="res-title">
      <h1 id="res-title">{t.title}</h1>
      <p>
        <Link to="/admin">{esCO.admin.back}</Link>
      </p>
      <DevSessionPanel />
      <p>{t.lead}</p>
      {reservations.isError && (
        <p className="error" role="alert">
          {t.loadError}
        </p>
      )}
      {reservations.data && (
        <ul className="list-cards">
          {reservations.data.items.map((item) => (
            <li key={item.id} className="card">
              {t.start}: {formatDateTime(item.starts_at)} · {t.end}:{" "}
              {formatDateTime(item.ends_at)} · {t.guests}: {item.guest_count} ·{" "}
              {esCO.labels.reservationStatus[item.status]}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
