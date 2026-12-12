import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useActiveCopropertyId } from "@/auth/active-coproperty";
import { useActiveMembership } from "@/auth/session";
import { DataTable, type DataColumn } from "@/components/app/DataTable";
import { PageHeader } from "@/components/app/PageHeader";
import { FormField } from "@/components/app/FormField";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid";
import { StatCard } from "@/components/app/dashboard/StatCard";
import { StateMessage } from "@/components/app/StateMessage";
import { SubmitButton } from "@/components/app/SubmitButton";
import { canWriteUnits } from "../unit-write.ts";
import {
  createUnit,
  directorioErrorMessage,
  fetchAllUnits,
  UNIT_TYPES,
  unitsQueryKey,
  updateUnit,
  type Unit,
  type UnitInput,
  type UnitPatch,
  type UnitType,
} from "@/features/directorio/unidades-api";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades";
import { Button } from "@/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";

const t = directorioUnidadesEs.unidades;
const shared = directorioUnidadesEs.errors;
const numberFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 });

const FLOOR_PATTERN = /^-?\d+$/;
const AREA_PATTERN = /^\d+(\.\d{1,2})?$/;

type UnitFormValues = { unitCode: string; unitType: UnitType; floor: string; area: string };
type FormErrors = Partial<Record<"unitCode" | "floor" | "area", string>>;
type ParsedUnit = UnitInput & { unit_code: string; unit_type: UnitType; floor: number | null; area_m2: number | null };

const EMPTY_FORM: UnitFormValues = { unitCode: "", unitType: "apartamento", floor: "", area: "" };

function toFormValues(unit: Unit): UnitFormValues {
  return {
    unitCode: unit.unitCode,
    unitType: unit.unitType,
    floor: unit.floor === null ? "" : String(unit.floor),
    area: unit.areaM2 ?? "",
  };
}

function parseForm(values: UnitFormValues): { data: ParsedUnit | null; errors: FormErrors } {
  const errors: FormErrors = {};
  const unitCode = values.unitCode.trim();
  if (!unitCode || unitCode.length > 200) errors.unitCode = t.form.invalidCode;

  const floorText = values.floor.trim();
  let floor: number | null = null;
  if (floorText !== "") {
    const parsed = Number(floorText);
    if (!FLOOR_PATTERN.test(floorText) || parsed < -10 || parsed > 200) errors.floor = t.form.invalidFloor;
    else floor = parsed;
  }

  const areaText = values.area.trim();
  let area: number | null = null;
  if (areaText !== "") {
    const parsed = Number(areaText);
    if (!AREA_PATTERN.test(areaText) || parsed <= 0 || parsed >= 1e8) errors.area = t.form.invalidArea;
    else area = parsed;
  }

  if (errors.unitCode || errors.floor || errors.area) return { data: null, errors };
  return { data: { unit_code: unitCode, unit_type: values.unitType, floor, area_m2: area }, errors };
}

/** Only the fields that differ from the stored unit, so PATCH never resends unchanged data. */
function buildPatch(unit: Unit, data: ParsedUnit): UnitPatch {
  const patch: UnitPatch = {};
  if (data.unit_code !== unit.unitCode) patch.unit_code = data.unit_code;
  if (data.unit_type !== unit.unitType) patch.unit_type = data.unit_type;
  if (data.floor !== unit.floor) patch.floor = data.floor;
  const storedArea = unit.areaM2 === null ? null : Number(unit.areaM2);
  if (data.area_m2 !== storedArea) patch.area_m2 = data.area_m2;
  return patch;
}

function formatArea(areaM2: string): string {
  return numberFormat.format(Number(areaM2));
}

export function UnidadesPage() {
  const copropertyId = useActiveCopropertyId();
  const { active: membership } = useActiveMembership();
  // Unit writes: admin_ph and director (CEO decision 2026-12-10, mirrors apps/api directorio unitWriteContext).
  const canWrite = canWriteUnits(membership?.roles ?? []);
  const queryClient = useQueryClient();
  const queryKey = unitsQueryKey(copropertyId);

  const query = useQuery({ queryKey, queryFn: fetchAllUnits });
  const units = query.data;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<UnitFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const editingUnit = units?.find((unit) => unit.id === editingId) ?? null;

  const invalidate = () => queryClient.invalidateQueries({ queryKey });
  const createMutation = useMutation({ mutationFn: createUnit, onSuccess: invalidate });
  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: UnitPatch }) => updateUnit(id, patch),
    onSuccess: invalidate,
  });

  const stats = useMemo(() => {
    if (!units) return null;
    let apartamentos = 0;
    let parqueaderos = 0;
    let withoutArea = 0;
    let totalArea = 0;
    for (const unit of units) {
      if (unit.unitType === "apartamento") apartamentos += 1;
      if (unit.unitType === "parqueadero") parqueaderos += 1;
      if (unit.areaM2 === null) withoutArea += 1;
      else totalArea += Number(unit.areaM2);
    }
    return { total: units.length, apartamentos, parqueaderos, withoutArea, totalArea };
  }, [units]);

  const mutationError = createMutation.error ?? updateMutation.error;
  const pending = createMutation.isPending || updateMutation.isPending;
  const done = editingUnit ? updateMutation.isSuccess : createMutation.isSuccess;
  const { data: parsedValues } = parseForm(values);
  const noChanges =
    editingUnit !== null && parsedValues !== null && Object.keys(buildPatch(editingUnit, parsedValues)).length === 0;

  function resetMutations() {
    createMutation.reset();
    updateMutation.reset();
  }

  function startCreate() {
    setEditingId(null);
    setValues(EMPTY_FORM);
    setErrors({});
    resetMutations();
  }

  function startEdit(unit: Unit) {
    setEditingId(unit.id);
    setValues(toFormValues(unit));
    setErrors({});
    resetMutations();
  }

  function update(patch: Partial<UnitFormValues>) {
    setValues((prev) => ({ ...prev, ...patch }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { data, errors: fieldErrors } = parseForm(values);
    setErrors(fieldErrors);
    if (!data) return;
    resetMutations();
    if (editingUnit) {
      const patch = buildPatch(editingUnit, data);
      if (Object.keys(patch).length === 0) return;
      updateMutation.mutate({ id: editingUnit.id, patch });
      return;
    }
    createMutation.mutate(data, { onSuccess: () => setValues(EMPTY_FORM) });
  }

  const columns: DataColumn<Unit>[] = [
    { id: "code", header: t.table.columns.code, cell: (unit) => <span className="font-medium">{unit.unitCode}</span> },
    { id: "type", header: t.table.columns.type, cell: (unit) => t.types[unit.unitType] },
    { id: "floor", header: t.table.columns.floor, cell: (unit) => (unit.floor === null ? t.table.noFloor : unit.floor) },
    {
      id: "area",
      header: t.table.columns.area,
      cell: (unit) => (unit.areaM2 === null ? t.table.noArea : formatArea(unit.areaM2)),
    },
  ];
  if (canWrite) {
    columns.push({
      id: "actions",
      header: t.table.columns.actions,
      className: "text-right",
      cell: (unit) => (
        <Button variant="outline" size="sm" className="min-h-11 sm:min-h-8" onClick={() => startEdit(unit)}>
          {t.table.edit}
        </Button>
      ),
    });
  }

  const kpiValue = (value: number | string | undefined) => (value === undefined ? directorioUnidadesEs.common.dash : value);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canWrite ? (
            <Button className="min-h-11 sm:min-h-8" onClick={startCreate}>
              {t.newUnit}
            </Button>
          ) : undefined
        }
      />

      <DashboardGrid>
        <DashboardItem span={3}>
          <StatCard label={t.kpis.total} value={String(kpiValue(stats?.total))} loading={query.isLoading} />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard label={t.kpis.apartamentos} value={String(kpiValue(stats?.apartamentos))} loading={query.isLoading} />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard label={t.kpis.parqueaderos} value={String(kpiValue(stats?.parqueaderos))} loading={query.isLoading} />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.area}
            value={stats ? t.kpis.areaValue.replace("{area}", numberFormat.format(stats.totalArea)) : directorioUnidadesEs.common.dash}
            loading={query.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={3}>
          <StatCard
            label={t.kpis.withoutArea}
            value={String(kpiValue(stats?.withoutArea))}
            hint={t.kpis.withoutAreaHint}
            loading={query.isLoading}
          />
        </DashboardItem>
      </DashboardGrid>

      {query.isError ? (
        <StateMessage
          variant="error"
          message={directorioErrorMessage(query.error, t.loadError)}
          retryLabel={t.retry}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <DataTable
            title={t.table.title}
            description={t.table.description}
            caption={t.table.caption}
            columns={columns}
            rows={units ?? []}
            getRowId={(unit) => unit.id}
            getSearchText={(unit) => unit.unitCode}
            filter={{
              label: t.table.filterLabel,
              options: UNIT_TYPES.map((type) => ({ value: type, label: t.types[type] })),
              getValue: (unit) => unit.unitType,
            }}
            isLoading={query.isLoading}
            emptyMessage={t.table.emptyMessage}
          />

          {canWrite && (
            <Card>
              <CardHeader>
                <CardTitle>{editingUnit ? t.form.editTitle : t.form.createTitle}</CardTitle>
                <CardDescription>{editingUnit ? t.form.editDescription : t.form.createDescription}</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                  <FormField id="unit-code" label={t.form.unitCode} hint={t.form.unitCodeHint} error={errors.unitCode}>
                    {(control) => (
                      <Input
                        {...control}
                        maxLength={200}
                        value={values.unitCode}
                        onChange={(event) => update({ unitCode: event.target.value })}
                      />
                    )}
                  </FormField>

                  <FormField id="unit-type" label={t.form.unitType}>
                    {(control) => (
                      <Select value={values.unitType} onValueChange={(value) => update({ unitType: value as UnitType })}>
                        <SelectTrigger {...control} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {UNIT_TYPES.map((type) => (
                            <SelectItem key={type} value={type}>
                              {t.types[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </FormField>

                  <FormField id="unit-floor" label={t.form.floor} hint={t.form.floorHint} error={errors.floor}>
                    {(control) => (
                      <Input
                        {...control}
                        inputMode="numeric"
                        value={values.floor}
                        onChange={(event) => update({ floor: event.target.value })}
                      />
                    )}
                  </FormField>

                  <FormField id="unit-area" label={t.form.area} hint={t.form.areaHint} error={errors.area}>
                    {(control) => (
                      <Input
                        {...control}
                        inputMode="decimal"
                        value={values.area}
                        onChange={(event) => update({ area: event.target.value })}
                      />
                    )}
                  </FormField>

                  {mutationError && (
                    <StateMessage
                      variant="error"
                      message={directorioErrorMessage(mutationError, shared.codes.validation_failed)}
                    />
                  )}

                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {editingUnit && (
                      <Button type="button" variant="outline" className="min-h-11 sm:min-h-9" onClick={startCreate}>
                        {t.form.cancel}
                      </Button>
                    )}
                    <SubmitButton
                      className="min-h-11 sm:min-h-9"
                      disabled={noChanges}
                      pending={pending}
                      done={done}
                      pendingLabel={editingUnit ? t.form.pendingEdit : t.form.pendingCreate}
                      doneLabel={editingUnit ? t.form.doneEdit : t.form.doneCreate}
                    >
                      {!editingUnit ? t.form.submitCreate : noChanges ? t.form.noChanges : t.form.submitEdit}
                    </SubmitButton>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
