import { useQuery } from "@tanstack/react-query";
import { fetchObligations } from "@/api/operations.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { formatDateOnly } from "@/lib/format.ts";
import type { Tone } from "@/lib/status-tones.ts";
import { consejoEs } from "@/locales/es-CO/consejo.ts";
import { consejoSections } from "../sections.ts";
import type { Obligation } from "../api.ts";

const t = consejoEs.obligaciones;
const DAY_MS = 86_400_000;
const WARNING_WINDOW_DAYS = 30;

// Calendar date in the copropiedad's timezone, as YYYY-MM-DD.
function todayInBogota(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function daysUntil(from: string, dueDate: string): number {
  return Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

function dueStatus(days: number): { tone: Tone; label: string } {
  if (days < 0) return { tone: "danger", label: t.overdue(-days) };
  if (days === 0) return { tone: "warning", label: t.dueToday };
  if (days <= WARNING_WINDOW_DAYS) return { tone: "warning", label: t.dueIn(days) };
  return { tone: "neutral", label: t.dueIn(days) };
}

const areaFilter: DataFilter<Obligation> = {
  label: t.filterArea,
  options: Object.entries(t.area).map(([value, label]) => ({ value, label })),
  getValue: (row) => row.area,
};

export default function ConsejoCalendarioPage() {
  const copropertyId = useActiveCopropertyId();
  const obligations = useQuery({
    queryKey: ["obligations", copropertyId],
    queryFn: fetchObligations,
    enabled: copropertyId !== null,
  });
  const today = todayInBogota();

  const columns: DataColumn<Obligation>[] = [
    {
      id: "title",
      header: t.colObligation,
      cell: (row) => <span className="font-medium">{row.title}</span>,
    },
    {
      id: "area",
      header: t.colArea,
      cell: (row) => t.area[row.area],
    },
    {
      id: "due",
      header: t.colDue,
      cell: (row) => {
        const status = dueStatus(daysUntil(today, row.due_date));
        return (
          <div className="flex flex-col items-start gap-1">
            <span>{formatDateOnly(row.due_date)}</span>
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          </div>
        );
      },
    },
    {
      id: "signature",
      header: t.colSignature,
      cell: (row) =>
        row.council_signature_required ? (
          <StatusBadge tone="info">{t.signature}</StatusBadge>
        ) : (
          consejoEs.no
        ),
    },
  ];

  return (
    <section className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      <SectionTabs label={consejoEs.sectionsLabel} items={consejoSections} />

      <DataTable
        caption={t.caption}
        columns={columns}
        rows={obligations.data?.items ?? []}
        getRowId={(row) => row.id}
        getSearchText={(row) => row.title}
        filter={areaFilter}
        isLoading={obligations.isPending}
        isError={obligations.isError}
        onRetry={() => void obligations.refetch()}
        emptyMessage={t.empty}
      />
    </section>
  );
}
