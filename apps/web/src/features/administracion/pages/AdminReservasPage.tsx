import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, CalendarDays, Hourglass, Plus } from "lucide-react";
import { ApiError } from "@/api/client";
import { useActiveMembership } from "@/auth/session";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable";
import { FormField } from "@/components/app/FormField";
import { KpiCard, KpiGrid } from "@/components/app/Kpi";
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

const t = adminOperacionEs.reservas;

/** Conjunto operates in America/Bogota (UTC-05:00, no DST). */
const BOGOTA_OFFSET = "-05:00";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const STATUSES = ["pending", "confirmed", "rejected", "cancelled"] as const;

const statusFilter: DataFilter<Reservation> = {
  label: t.table.filterLabel,
  options: STATUSES.map((value) => ({ value, label: t.status[value] })),
  getValue: (row) => row.status,
};

function toBogotaIso(localDateTime: string): string {
  return `${localDateTime}:00${BOGOTA_OFFSET}`;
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
  const [areaId, setAreaId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [guests, setGuests] = useState("1");
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: createReservation,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["reservations"] }),
        queryClient.invalidateQueries({ queryKey: ["common-areas"] }),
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
  const [dialogOpen, setDialogOpen] = useState(false);
  const [created, setCreated] = useState(false);

  const reservations = useQuery({ queryKey: ["reservations"], queryFn: fetchReservations });
  const areas = useQuery({ queryKey: ["common-areas"], queryFn: fetchCommonAreas });
  const units = useQuery({ queryKey: ["units"], queryFn: fetchUnits });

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

  const kpis = useMemo(() => {
    const items = reservations.data?.items;
    if (!items) return null;
    const now = Date.now();
    const upcoming = items.filter((row) => {
      if (row.status !== "pending" && row.status !== "confirmed") return false;
      const start = Date.parse(row.starts_at);
      return start >= now && start <= now + WEEK_MS;
    });
    return {
      pendientes: items.filter((row) => row.status === "pending").length,
      confirmadas: items.filter((row) => row.status === "confirmed").length,
      proximas: upcoming.length,
      total: items.length,
    };
  }, [reservations.data]);

  const problem = reservations.isError ? loadProblem(reservations.error) : null;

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

      <KpiGrid>
        <KpiCard
          label={t.kpis.pendientes}
          value={kpis?.pendientes ?? t.placeholderValue}
          hint={t.kpiHints.pendientes}
          icon={Hourglass}
        />
        <KpiCard
          label={t.kpis.confirmadas}
          value={kpis?.confirmadas ?? t.placeholderValue}
          hint={t.kpiHints.confirmadas}
          icon={CalendarCheck}
        />
        <KpiCard
          label={t.kpis.proximas}
          value={kpis?.proximas ?? t.placeholderValue}
          hint={t.kpiHints.proximas}
          icon={CalendarDays}
        />
        <KpiCard
          label={t.kpis.total}
          value={kpis?.total ?? t.placeholderValue}
          hint={t.kpiHints.total}
          icon={CalendarDays}
        />
      </KpiGrid>

      {problem ? (
        <StateMessage
          variant="error"
          message={problem.message}
          {...(problem.retry
            ? { retryLabel: t.retry, onRetry: () => void reservations.refetch() }
            : {})}
        />
      ) : (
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
