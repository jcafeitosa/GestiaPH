import { useQuery } from "@tanstack/react-query";
import { DevSessionPanel } from "../components/DevSessionPanel.tsx";
import { fetchObligations } from "../api/operations.ts";
import { esCO } from "../locales/es-CO.ts";
import { formatDateOnly } from "../lib/format.ts";
import { DataTable, type Column } from "../ui/DataTable.tsx";
import { StateMessage } from "../ui/StateMessage.tsx";

type ObligationArea = keyof typeof esCO.labels.obligationArea;

const obligationColumns: Column<{
  id: string;
  title: string;
  due_date: string;
  area: ObligationArea;
  council_signature_required: boolean;
}>[] = [
  { key: "title", header: esCO.calendario.colObligation, render: (r) => r.title },
  { key: "due", header: esCO.calendario.due, render: (r) => formatDateOnly(r.due_date) },
  { key: "area", header: esCO.calendario.colArea, render: (r) => esCO.labels.obligationArea[r.area] },
  {
    key: "signature",
    header: esCO.calendario.colSignature,
    render: (r) => (r.council_signature_required ? esCO.calendario.signature : null),
  },
];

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
      {isPending && <StateMessage kind="loading">{t.loading}</StateMessage>}
      {isError && <StateMessage kind="error">{t.error}</StateMessage>}
      {data && (
        <DataTable
          caption={t.caption}
          columns={obligationColumns}
          rows={data.items}
          rowKey={(row) => row.id}
          emptyText={t.empty}
        />
      )}
    </section>
  );
}
