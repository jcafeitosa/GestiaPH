import { useCallback, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ApiError } from "@/api/client";
import { useActiveCopropertyId } from "@/auth/active-coproperty";
import { useActiveMembership } from "@/auth/session";
import { EChart } from "@/components/app/charts/EChart";
import { barOptions, calendarHeatmapOptions, formatDayKey, formatValue } from "@/components/app/charts/presets";
import type { ChartTheme } from "@/components/app/charts/theme";
import { ChartCard } from "@/components/app/dashboard/ChartCard";
import { bogotaDayKey, groupByDay } from "@/components/app/dashboard/aggregate";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid";
import { SectionCard as StatCard } from "@/components/app/dashboard/shadcn/SectionCards";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable";
import { FormField } from "@/components/app/FormField";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import { StatusBadge } from "@/components/app/StatusBadge";
import { SubmitButton } from "@/components/app/SubmitButton";
import { formatDateTime } from "@/lib/format";
import { statusTone } from "@/lib/status-tones";
import { adminOperacionEs } from "@/locales/es-CO/admin-operacion";
import {
  createReservation,
  fetchCommonAreas,
  fetchReservations,
  fetchUnits,
  type CommonArea,
  type Reservation,
  type Unit,
} from "@/features/administracion/reservas-tareas-api";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/ui/tabs";

const t = adminOperacionEs.reservas;

/** Conjunto operates in America/Bogota (UTC-05:00, no DST). */
const BOGOTA_OFFSET = "-05:00";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const HEATMAP_DAYS = 42;
const STATUSES = ["pending", "confirmed", "rejected", "cancelled"] as const;

const statusFilter: DataFilter<Reservation> = {
  label: t.table.filterLabel,
  options: STATUSES.map((value) => ({ value, label: t.status[value] })),
  getValue: (row) => row.status,
};

function toBogotaIso(localDateTime: string): string {
  return `${localDateTime}:00${BOGOTA_OFFSET}`;
}

function isActive(row: Reservation): boolean {
  return row.status === "pending" || row.status === "confirmed";
}

function addDays(dayKey: string, days: number): string {
  const date = new Date(`${dayKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}


function serverErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError) || !error.code) return adminOperacionEs.common.genericError;
  const messages: Record<string, string> = t.errors;
  return Object.prototype.hasOwnProperty.call(messages, error.code)
    ? messages[error.code]
    : adminOperacionEs.common.genericError;
}

function loadProblem(error: unknown): { message: string; retry: boolean } {
  if (error instanceof ApiError && error.status === 403) return { message: t.forbidden, retry: false };
  if (error instanceof ApiError && error.status === 501) return { message: t.notImplemented, retry: false };
  return { message: t.loadError, retry: true };
}

type ReservationFormProps = {
  areas: CommonArea[];
  units: Unit[];
  onCreated: () => void;
};

function ReservationForm({ areas, units, onCreated }: ReservationFormProps) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [areaId, setAreaId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [guests, setGuests] = useState("1");
  const [motivo, setMotivo] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createReservation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["reservations", copropertyId] }),
        queryClient.invalidateQueries({ queryKey: ["common-areas", copropertyId] }),
      ]);
      onCreated();
    },
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const guestCount = Number(guests);
    if (!areaId || !unitId || !startsAt || !endsAt) {
      setFormError(t.requiredFields);
      return;
    }
    if (endsAt <= startsAt) {
      setFormError(t.errors.invalid_range);
      return;
    }
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      setFormError(t.invalidGuests);
      return;
    }
    setFormError(null);
    mutation.mutate({
      area_id: areaId,
      unit_id: unitId,
      starts_at: toBogotaIso(startsAt),
      ends_at: toBogotaIso(endsAt),
      guest_count: guestCount,
      motivo: motivo.trim() || undefined,
    });
  }

  const message = formError ?? (mutation.isError ? serverErrorMessage(mutation.error) : null);

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <FormField id="reserva-area" label={t.fields.area}>
        {(control) =>
          areas.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noAreas}</p>
          ) : (
            <Select value={areaId} onValueChange={setAreaId}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue placeholder={t.selectPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.id} value={area.id}>
                    {area.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      </FormField>

      <FormField id="reserva-unidad" label={t.fields.unit}>
        {(control) =>
          units.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noUnits}</p>
          ) : (
            <Select value={unitId} onValueChange={setUnitId}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue placeholder={t.selectPlaceholder} />
              </SelectTrigger>
              <SelectContent>
                {units.map((unit) => (
                  <SelectItem key={unit.id} value={unit.id}>
                    {unit.unitCode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )
        }
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="reserva-inicio" label={t.fields.start}>
          {(control) => (
            <Input
              {...control}
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              required
            />
          )}
        </FormField>
        <FormField id="reserva-fin" label={t.fields.end}>
          {(control) => (
            <Input
              {...control}
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
              required
            />
          )}
        </FormField>
      </div>

      <FormField id="reserva-invitados" label={t.fields.guests} hint={t.fields.guestsHint}>
        {(control) => (
          <Input
            {...control}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={guests}
            onChange={(event) => setGuests(event.target.value)}
            required
          />
        )}
      </FormField>

      <FormField id="reserva-motivo" label={t.fields.motivo} hint={t.fields.motivoHint}>
        {(control) => (
          <Input
            {...control}
            type="text"
            value={motivo}
            onChange={(event) => setMotivo(event.target.value)}
            maxLength={500}
            autoComplete="off"
          />
        )}
      </FormField>

      {message ? (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      ) : null}

      <div className="flex justify-end">
        <SubmitButton
          pending={mutation.isPending}
          done={mutation.isSuccess}
          pendingLabel={t.submitPending}
          doneLabel={t.submitDone}
        >
          {t.submit}
        </SubmitButton>
      </div>
    </form>
  );
}

export default function AdminReservasPage() {
  const { active } = useActiveMembership();
  const canCreate = active?.roles.includes("admin_ph") ?? false;
  const copropertyId = useActiveCopropertyId();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [created, setCreated] = useState(false);

  const reservations = useQuery({
    queryKey: ["reservations", copropertyId],
    queryFn: fetchReservations,
    enabled: copropertyId !== null,
  });
  const areas = useQuery({
    queryKey: ["common-areas", copropertyId],
    queryFn: fetchCommonAreas,
    enabled: copropertyId !== null,
  });
  const units = useQuery({
    queryKey: ["units", copropertyId],
    queryFn: fetchUnits,
    enabled: copropertyId !== null,
  });

  const areaById = useMemo(
    () => new Map((areas.data?.items ?? []).map((area) => [area.id, area])),
    [areas.data],
  );
  const unitById = useMemo(
    () => new Map((units.data?.units ?? []).map((unit) => [unit.id, unit])),
    [units.data],
  );

  const areaName = (id: string) => areaById.get(id)?.name ?? t.areaMissing;
  const unitCode = (id: string) => unitById.get(id)?.unitCode ?? t.unitMissing;

  const columns: DataColumn<Reservation>[] = [
    { id: "zona", header: t.columns.zona, cell: (row) => areaName(row.area_id) },
    { id: "unidad", header: t.columns.unidad, cell: (row) => unitCode(row.unit_id) },
    { id: "inicio", header: t.columns.inicio, cell: (row) => formatDateTime(row.starts_at) },
    { id: "fin", header: t.columns.fin, cell: (row) => formatDateTime(row.ends_at) },
    { id: "invitados", header: t.columns.invitados, cell: (row) => row.guest_count },
    {
      id: "estado",
      header: t.columns.estado,
      cell: (row) => <StatusBadge tone={statusTone(row.status)}>{t.status[row.status]}</StatusBadge>,
    },
  ];

  const getSearchText = (row: Reservation) => `${areaName(row.area_id)} ${unitCode(row.unit_id)}`;

  const summary = useMemo(() => {
    const items = reservations.data?.items;
    if (!items) return null;
    const now = Date.now();
    const starts = items.filter(isActive).map((row) => Date.parse(row.starts_at));
    return {
      pendientes: items.filter((row) => row.status === "pending").length,
      confirmadas: items.filter((row) => row.status === "confirmed").length,
      proximas: starts.filter((start) => start >= now && start < now + WEEK_MS).length,
      anteriores: starts.filter((start) => start >= now - WEEK_MS && start < now).length,
    };
  }, [reservations.data]);

  const zoneRows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of reservations.data?.items ?? []) {
      if (isActive(row)) counts.set(row.area_id, (counts.get(row.area_id) ?? 0) + 1);
    }
    return [...counts]
      .map(([areaId, count]) => ({ name: areaById.get(areaId)?.name ?? t.areaMissing, count }))
      .sort((a, b) => b.count - a.count);
  }, [reservations.data, areaById]);

  const heatmap = useMemo(() => {
    const today = bogotaDayKey(new Date());
    const end = addDays(today, HEATMAP_DAYS - 1);
    const counts = groupByDay((reservations.data?.items ?? []).filter(isActive), (row) => row.starts_at);
    return { start: today, end, data: [...counts].filter(([day]) => day >= today && day <= end) };
  }, [reservations.data]);

  const zoneOption = useCallback(
    (theme: ChartTheme) =>
      barOptions(theme, {
        categories: zoneRows.map((row) => row.name),
        values: zoneRows.map((row) => row.count),
        name: t.zones.series,
        horizontal: true,
      }),
    [zoneRows],
  );

  const heatmapOption = useCallback(
    (theme: ChartTheme) => calendarHeatmapOptions(theme, { start: heatmap.start, end: heatmap.end, data: heatmap.data }),
    [heatmap],
  );

  const problem = reservations.isError ? loadProblem(reservations.error) : null;
  const topZone = zoneRows[0];

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canCreate ? (
            <Button onClick={() => setDialogOpen(true)}>
              <Plus aria-hidden="true" />
              {t.newButton}
            </Button>
          ) : null
        }
      />

      <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
        {created ? t.created : ""}
      </p>

      <DashboardGrid>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.pendientes}
            value={summary ? formatValue(summary.pendientes) : t.placeholderValue}
            hint={t.kpiHints.pendientes}
            loading={reservations.isPending}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.confirmadas}
            value={summary ? formatValue(summary.confirmadas) : t.placeholderValue}
            hint={t.kpiHints.confirmadas}
            loading={reservations.isPending}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.proximas}
            value={summary ? formatValue(summary.proximas) : t.placeholderValue}
            hint={t.kpiHints.proximas}
            comparison={summary ? { current: summary.proximas, previous: summary.anteriores } : undefined}
            comparisonLabel={t.compare}
            loading={reservations.isPending}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.zonaTop}
            value={topZone ? topZone.name : t.placeholderValue}
            hint={topZone ? t.kpiHints.topZone.replace("{count}", String(topZone.count)) : t.kpiHints.zonaTop}
            loading={reservations.isPending}
          />
        </DashboardItem>
      </DashboardGrid>

      {problem ? (
        <StateMessage
          variant="error"
          message={problem.message}
          {...(problem.retry
            ? { retryLabel: t.retry, onRetry: () => void reservations.refetch() }
            : {})}
        />
      ) : (
        <Tabs defaultValue="calendario" className="grid gap-4">
          <TabsList>
            <TabsTrigger value="calendario">{t.tabs.calendar}</TabsTrigger>
            <TabsTrigger value="lista">{t.tabs.list}</TabsTrigger>
          </TabsList>

          <TabsContent value="calendario">
            <DashboardGrid>
              <DashboardItem span={8}>
                <ChartCard
                  title={t.heatmap.title}
                  description={t.heatmap.description}
                  status={reservations.isPending ? "loading" : heatmap.data.length === 0 ? "empty" : "ready"}
                  emptyMessage={t.heatmap.empty}
                >
                  <EChart
                    option={heatmapOption}
                    aria-label={t.heatmap.ariaLabel}
                    table={{
                      caption: t.heatmap.tableCaption,
                      headers: [t.heatmap.tableDay, t.heatmap.tableCount],
                      rows: heatmap.data.map(([day, count]) => [formatDayKey(day), count]),
                    }}
                  />
                </ChartCard>
              </DashboardItem>
              <DashboardItem span={4}>
                <ChartCard
                  title={t.zones.title}
                  description={t.zones.description}
                  status={reservations.isPending ? "loading" : zoneRows.length === 0 ? "empty" : "ready"}
                  emptyMessage={t.zones.empty}
                >
                  <EChart
                    option={zoneOption}
                    aria-label={t.zones.ariaLabel}
                    table={{
                      caption: t.zones.tableCaption,
                      headers: [t.zones.tableZone, t.zones.tableCount],
                      rows: zoneRows.map((row) => [row.name, row.count]),
                    }}
                  />
                </ChartCard>
              </DashboardItem>
            </DashboardGrid>
          </TabsContent>

          <TabsContent value="lista">
            <DataTable
              caption={t.table.caption}
              columns={columns}
              rows={reservations.data?.items}
              getRowId={(row) => row.id}
              getSearchText={getSearchText}
              filter={statusFilter}
              isLoading={reservations.isPending}
              emptyMessage={t.table.empty}
            />
          </TabsContent>
        </Tabs>
      )}


      {canCreate ? (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.formTitle}</DialogTitle>
              <DialogDescription>{t.formDescription}</DialogDescription>
            </DialogHeader>
            {areas.isPending || units.isPending ? (
              <p className="text-sm text-muted-foreground">{adminOperacionEs.common.loading}</p>
            ) : areas.isError || units.isError ? (
              <StateMessage
                variant="error"
                message={loadProblem(units.isError ? units.error : areas.error).message}
                {...(loadProblem(units.isError ? units.error : areas.error).retry
                  ? {
                      retryLabel: t.retry,
                      onRetry: () => void Promise.all([areas.refetch(), units.refetch()]),
                    }
                  : {})}
              />
            ) : (
              <ReservationForm
                areas={areas.data?.items ?? []}
                units={units.data?.units ?? []}
                onCreated={() => {
                  setDialogOpen(false);
                  setCreated(true);
                }}
              />
            )}
          </DialogContent>
        </Dialog>
      ) : null}
    </div>
  );
}
