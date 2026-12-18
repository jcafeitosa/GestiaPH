import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { ApiError } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { residenteEs } from "@/locales/es-CO/residente.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import {
  buildReservationPayload,
  createMyReservation,
  fetchCommonAreas,
  fetchMyReservations,
  fetchMyUnits,
  type MyReservation,
} from "../api.ts";

const t = residenteEs.reservas;

/** Server error code -> es-CO copy; unknown codes fall back to the generic residente error. */
function serverErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError) || !error.code) return residenteEs.errors.generic;
  return Object.prototype.hasOwnProperty.call(t.errors, error.code)
    ? t.errors[error.code as keyof typeof t.errors]
    : residenteEs.errors.generic;
}

export default function ResidenteReservasPage() {
  const copropertyId = useActiveCopropertyId();
  const queryClient = useQueryClient();
  const [areaId, setAreaId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [guests, setGuests] = useState("1");
  const [formError, setFormError] = useState<string | null>(null);

  const areas = useQuery({
    queryKey: ["residente", copropertyId, "common-areas"],
    queryFn: fetchCommonAreas,
    enabled: copropertyId !== null,
  });
  const units = useQuery({
    queryKey: ["residente", copropertyId, "my-units"],
    queryFn: fetchMyUnits,
    enabled: copropertyId !== null,
  });
  const reservations = useQuery({
    queryKey: ["residente", copropertyId, "my-reservations"],
    queryFn: fetchMyReservations,
    enabled: copropertyId !== null,
  });

  const mutation = useMutation({
    mutationFn: createMyReservation,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["residente", copropertyId, "my-reservations"] });
    },
  });

  const areaById = useMemo(
    () => new Map((areas.data ?? []).map((area) => [area.id, area.name])),
    [areas.data],
  );
  const unitById = useMemo(
    () => new Map((units.data ?? []).map((unit) => [unit.id, unit.unitCode])),
    [units.data],
  );

  const columns: DataColumn<MyReservation>[] = [
    { id: "area", header: t.table.area, cell: (row) => areaById.get(row.area_id) ?? row.area_id },
    {
      id: "unit",
      header: t.table.unit,
      cell: (row) => (row.unit_id ? (unitById.get(row.unit_id) ?? row.unit_id) : "—"),
    },
    { id: "start", header: t.table.start, cell: (row) => formatDateTime(row.starts_at) },
    { id: "end", header: t.table.end, cell: (row) => formatDateTime(row.ends_at) },
    { id: "guests", header: t.table.guests, cell: (row) => row.guest_count },
    {
      id: "status",
      header: t.table.status,
      cell: (row) => <StatusBadge tone={statusTone(row.status)}>{t.status[row.status]}</StatusBadge>,
    },
  ];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const built = buildReservationPayload({ areaId, unitId, startsAt, endsAt, guests });
    if (!built.ok) {
      setFormError(t.errors[built.error]);
      return;
    }
    setFormError(null);
    mutation.mutate(built.payload);
  }

  const loadFailed = areas.isError || units.isError || reservations.isError;
  const forbidden =
    (areas.error instanceof ApiError && areas.error.status === 403) ||
    (units.error instanceof ApiError && units.error.status === 403) ||
    (reservations.error instanceof ApiError && reservations.error.status === 403);
  const message = formError ?? (mutation.isError ? serverErrorMessage(mutation.error) : null);
  const noUnits = !(units.isPending || units.isError) && (units.data?.length ?? 0) === 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      {loadFailed && !forbidden ? (
        <StateMessage
          variant="error"
          message={t.loadError}
          retryLabel={t.retry}
          onRetry={() => {
            void areas.refetch();
            void units.refetch();
            void reservations.refetch();
          }}
        />
      ) : null}
      {forbidden ? <StateMessage variant="error" message={t.forbidden} /> : null}

      {!loadFailed ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays aria-hidden="true" className="size-5" />
                {t.formTitle}
              </CardTitle>
              <CardDescription>{t.description}</CardDescription>
            </CardHeader>
            <CardContent>
              {noUnits ? (
                <StateMessage variant="info" message={t.noUnits} />
              ) : (
                <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
                  <FormField id="reserva-area" label={t.fields.area}>
                    {(control) =>
                      (areas.data?.length ?? 0) === 0 && !areas.isPending ? (
                        <p className="text-sm text-muted-foreground">{t.noAreas}</p>
                      ) : (
                        <Select value={areaId} onValueChange={setAreaId}>
                          <SelectTrigger {...control} className="min-h-11 w-full md:min-h-9">
                            <SelectValue placeholder={t.selectPlaceholder} />
                          </SelectTrigger>
                          <SelectContent>
                            {(areas.data ?? []).map((area) => (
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
                    {(control) => (
                      <Select value={unitId} onValueChange={setUnitId}>
                        <SelectTrigger {...control} className="min-h-11 w-full md:min-h-9">
                          <SelectValue placeholder={t.selectPlaceholder} />
                        </SelectTrigger>
                        <SelectContent>
                          {(units.data ?? []).map((unit) => (
                            <SelectItem key={unit.id} value={unit.id}>
                              {unit.unitCode}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </FormField>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField id="reserva-inicio" label={t.fields.start}>
                      {(control) => (
                        <Input
                          {...control}
                          type="datetime-local"
                          value={startsAt}
                          onChange={(event) => setStartsAt(event.target.value)}
                          className="min-h-11 md:min-h-9"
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
                          className="min-h-11 md:min-h-9"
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
                        className="min-h-11 md:min-h-9"
                        required
                      />
                    )}
                  </FormField>

                  {mutation.isSuccess ? <StateMessage variant="info" message={t.created} /> : null}
                  {message ? <StateMessage variant="error" message={message} /> : null}

                  <div>
                    <SubmitButton
                      pending={mutation.isPending}
                      done={mutation.isSuccess}
                      pendingLabel={t.submitPending}
                      doneLabel={t.submitDone}
                      className="min-h-11 md:min-h-9"
                    >
                      {t.submit}
                    </SubmitButton>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle>{t.table.caption}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                caption={t.table.caption}
                columns={columns}
                rows={reservations.data}
                getRowId={(row) => row.id}
                isLoading={reservations.isPending}
                emptyMessage={t.table.empty}
              />
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
