import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import {
  fetchComplianceSupportSessions,
  fetchCoproperties,
  retryOnServerError,
  type ComplianceSupportSession,
} from "../api.ts";
import { supportControls } from "../support-access.ts";

const t = plataformaEs;
const dateTimeFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

/**
 * B1.2 Cumplimiento: full support-session audit log (PLAT-15/16).
 * platform_compliance only — segregation from operator/support who open
 * sessions; read-only break-glass in the pilot (D16). Backend:
 * GET /v1/platform/compliance/support-sessions (allowlist export, no tenant data).
 */
export default function CumplimientoPage() {
  const roles = usePlatformRoles();
  const controls = supportControls(roles.data ?? []);
  const enabled = controls.canReadAuditLog;

  const log = useQuery({
    queryKey: ["platform", "compliance", "support-sessions"],
    queryFn: () => fetchComplianceSupportSessions(50),
    retry: retryOnServerError,
    enabled,
  });
  const coproperties = useQuery({
    queryKey: ["platform", "coproperties"],
    queryFn: fetchCoproperties,
    retry: retryOnServerError,
    enabled,
  });

  const nameById = new Map((coproperties.data ?? []).map((row) => [row.id, row.display_name]));
  const now = Date.now();
  const columns: DataColumn<ComplianceSupportSession>[] = [
    {
      id: "coproperty",
      header: t.cumplimiento.columns.coproperty,
      cell: (row) => (
        <span className="font-medium text-foreground">{nameById.get(row.coproperty_id) ?? row.coproperty_id}</span>
      ),
    },
    { id: "operator", header: t.cumplimiento.columns.operator, cell: (row) => row.operator_user_id },
    { id: "reason", header: t.cumplimiento.columns.reason, cell: (row) => row.reason },
    {
      id: "started",
      header: t.cumplimiento.columns.started,
      cell: (row) => dateTimeFormat.format(new Date(row.started_at)),
    },
    {
      id: "expires",
      header: t.cumplimiento.columns.expires,
      cell: (row) => dateTimeFormat.format(new Date(row.expires_at)),
    },
    {
      id: "status",
      header: t.cumplimiento.columns.status,
      cell: (row) =>
        new Date(row.expires_at).getTime() > now ? t.cumplimiento.statusActive : t.cumplimiento.statusExpired,
    },
  ];

  const forbidden =
    (roles.isSuccess && !enabled) || (log.error instanceof ApiError && log.error.status === 403);

  return (
    <section className="grid gap-6" aria-labelledby="cumplimiento-title">
      <PageHeader title={t.cumplimiento.title} description={t.cumplimiento.description} />
      {forbidden ? (
        <StateMessage variant="info" message={t.cumplimiento.forbidden} />
      ) : (
        <>
          <StateMessage variant="info" message={t.cumplimiento.segregationNote} />
          <DataTable
            title={t.cumplimiento.logTitle}
            caption={t.cumplimiento.logCaption}
            columns={columns}
            rows={log.data}
            getRowId={(row) => row.id}
            getSearchText={(row) =>
              `${nameById.get(row.coproperty_id) ?? row.coproperty_id} ${row.operator_user_id} ${row.reason}`
            }
            isLoading={log.isPending}
            isError={log.isError}
            onRetry={() => void log.refetch()}
            emptyMessage={t.cumplimiento.logEmpty}
          />
        </>
      )}
    </section>
  );
}
