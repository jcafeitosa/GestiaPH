import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchReservations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { formatDateTime } from "../lib/format.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

type ReservationStatus = keyof typeof esCO.labels.reservationStatus;

const reservationColumns: Column<{
  id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
  status: ReservationStatus;
}>[] = [
  { key: "start", header: esCO.reservas.colArea, render: (r) => formatDateTime(r.starts_at) },
  { key: "end", header: esCO.reservas.colEnd, render: (r) => formatDateTime(r.ends_at) },
  { key: "guests", header: esCO.reservas.colGuests, render: (r) => r.guest_count },
  { key: "status", header: esCO.reservas.colStatus, render: (r) => esCO.labels.reservationStatus[r.status] },
];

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
      {reservations.isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {reservations.isError && <StateMessage kind="error">{t.loadError}</StateMessage>}
      {reservations.data && (
        <DataTable
          caption={t.caption}
          columns={reservationColumns}
          rows={reservations.data.items}
          rowKey={(row) => row.id}
          emptyText={t.empty}
        />
      )}
    </section>
  );
}
