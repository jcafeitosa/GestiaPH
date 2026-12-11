import { useState } from "react";
import type { AttendanceKind, TimeEntryDto } from "@gestiaph/contracts/attendance";
import { PageHeader } from "@/components/app/PageHeader";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { SectionCard } from "@/components/app/dashboard/shadcn/SectionCards";
import { asistenciaEs } from "@/locales/es-CO/asistencia.ts";
import { formatDateTime } from "@/lib/format.ts";
import { latestEntry, nextKindAfter } from "../logic.ts";
import { SAMPLE_ENTRIES } from "../sample.ts";

const KIND_LABEL: Record<AttendanceKind, string> = { entry: asistenciaEs.kindEntry, exit: asistenciaEs.kindExit };
const SOURCE_LABEL: Record<TimeEntryDto["source"], string> = { qr: asistenciaEs.sourceQr, app: asistenciaEs.sourceApp };

export default function AsistenciaPage() {
  // Local sample state only: the server writes the real time (RN-1) once the endpoint is connected.
  const [entries, setEntries] = useState<TimeEntryDto[]>(SAMPLE_ENTRIES);
  const next = nextKindAfter(entries);
  const last = latestEntry(entries);
  const onShift = last?.kind === "entry";

  function register() {
    const now = new Date().toISOString();
    setEntries((current) => [
      {
        ...SAMPLE_ENTRIES[0]!,
        id: crypto.randomUUID(),
        kind: next,
        occurred_at: now,
        source: "app",
      },
      ...current,
    ]);
  }

  const recent = [...entries].sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : -1));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={asistenciaEs.title}
        description={asistenciaEs.description}
        actions={
          <Button onClick={register}>{next === "entry" ? asistenciaEs.nextEntry : asistenciaEs.nextExit}</Button>
        }
      />
      <p className="text-sm text-muted-foreground">{asistenciaEs.sampleNotice}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SectionCard label={asistenciaEs.kpiState} value={onShift ? asistenciaEs.statusIn : asistenciaEs.statusOut} />
        <SectionCard label={asistenciaEs.kpiRecords} value={String(entries.length)} />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{onShift && last ? `${asistenciaEs.statusIn} ${formatDateTime(last.occurred_at)}` : asistenciaEs.statusOut}</CardTitle>
        </CardHeader>
        <CardContent>
          <h2 className="mb-2 text-sm font-medium">{asistenciaEs.recentTitle}</h2>
          {recent.length === 0 ? (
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
