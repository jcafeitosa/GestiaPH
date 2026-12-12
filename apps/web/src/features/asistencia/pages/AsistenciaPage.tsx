import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AttendanceKind, TimeEntryDto } from "@gestiaph/contracts/attendance";
import { errorMessage } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import { SectionCard } from "@/components/app/dashboard/shadcn/SectionCards";
import { formatDateTime } from "@/lib/format.ts";
import { asistenciaEs } from "@/locales/es-CO/asistencia.ts";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { asistenciaKeys, fetchOwnTimeEntries, registerTimeEntry } from "../api.ts";
import { latestEntry, nextKindAfter } from "../logic.ts";

const KIND_LABEL: Record<AttendanceKind, string> = { entry: asistenciaEs.kindEntry, exit: asistenciaEs.kindExit };
const SOURCE_LABEL: Record<TimeEntryDto["source"], string> = { qr: asistenciaEs.sourceQr, app: asistenciaEs.sourceApp };

export default function AsistenciaPage() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const entriesQuery = useQuery({
    queryKey: asistenciaKeys.entries(copropertyId),
    queryFn: fetchOwnTimeEntries,
  });
  const entries = entriesQuery.data ?? [];
  const next = nextKindAfter(entries);
  const last = latestEntry(entries);
  const onShift = last?.kind === "entry";

  const register = useMutation({
    mutationFn: () => registerTimeEntry("app"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: asistenciaKeys.entries(copropertyId) }),
  });

  const recent = [...entries].sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={asistenciaEs.title}
        description={asistenciaEs.description}
        actions={
          <Button onClick={() => register.mutate()} disabled={register.isPending || entriesQuery.isPending}>
            {next === "entry" ? asistenciaEs.nextEntry : asistenciaEs.nextExit}
          </Button>
        }
      />
      {register.isError ? <p role="alert" className="text-sm text-destructive">{errorMessage(register.error)}</p> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SectionCard
          label={asistenciaEs.kpiState}
          value={onShift && last ? `${asistenciaEs.statusIn} ${formatDateTime(last.occurred_at)}` : asistenciaEs.statusOut}
          loading={entriesQuery.isPending}
        />
        <SectionCard label={asistenciaEs.kpiRecords} value={String(entries.length)} loading={entriesQuery.isPending} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{asistenciaEs.recentTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {entriesQuery.isError ? (
            <StateMessage variant="error" message={errorMessage(entriesQuery.error)} />
          ) : recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">{asistenciaEs.empty}</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1">{asistenciaEs.colKind}</th>
                  <th className="py-1">{asistenciaEs.colTime}</th>
                  <th className="py-1">{asistenciaEs.colSource}</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((entry) => (
                  <tr key={entry.id} className="border-t">
                    <td className="py-1">{KIND_LABEL[entry.kind]}</td>
                    <td className="py-1">{formatDateTime(entry.occurred_at)}</td>
                    <td className="py-1">{SOURCE_LABEL[entry.source]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
