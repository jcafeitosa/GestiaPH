import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { createReservation, fetchReservations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";

export function AdminReservasPage() {
  const t = esCO.reservas;
  const qc = useQueryClient();

  const reservations = useQuery({
    queryKey: ["reservations"],
    queryFn: fetchReservations,
  });

  const book = useMutation({
    mutationFn: () =>
      createReservation({
        area_id: "area-salon",
        unit_id: "admin-demo",
        starts_at: "2026-01-10T14:00:00.000Z",
        ends_at: "2026-01-10T18:00:00.000Z",
        guest_count: 20,
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["reservations"] }),
  });

  return (
    <section className="page" aria-labelledby="res-title">
      <h1 id="res-title">{t.title}</h1>
      <p>
        <Link to="/admin">{esCO.admin.back}</Link>
      </p>
      <DevSessionPanel />
      <p>{t.lead}</p>
      <button type="button" onClick={() => book.mutate()}>
        {t.demoBook}
      </button>
      {reservations.data && (
        <ul className="list-cards">
          {reservations.data.items.map((item) => (
            <li key={item.id} className="card">
              {item.area_id} — {item.unit_id} — {item.status}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}