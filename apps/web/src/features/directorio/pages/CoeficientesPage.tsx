import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useActiveCopropertyId } from "@/auth/active-coproperty";
import { useActiveMembership } from "@/auth/session";
import { ConfirmDialog } from "@/components/app/ConfirmDialog";
import { DataTable, type DataColumn } from "@/components/app/DataTable";
import { PageHeader } from "@/components/app/PageHeader";
import { FormField } from "@/components/app/FormField";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid";
import { StatCard } from "@/components/app/dashboard/StatCard";
import { StateMessage } from "@/components/app/StateMessage";
import { SubmitButton } from "@/components/app/SubmitButton";
import {
  createCoefficientVersion,
  directorioErrorMessage,
  fetchAllUnits,
  fetchCurrentCoefficients,
  publishCoefficientVersion,
  unitsQueryKey,
  type CoefficientVersion,
  type CoefficientVersionInput,
  type Unit,
  type UnitType,
} from "@/features/directorio/unidades-api";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades";
import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";

type Copy = typeof directorioUnidadesEs;

// Coefficients have at most 6 decimals. Sums run in integer micro-units so that 100 % is exact.
const MICRO = BigInt(1_000_000);
const TARGET = BigInt(100) * MICRO;
const VALUE_PATTERN = /^\d{1,4}(\.\d{1,6})?$/;

function parseMicro(raw: string): bigint | null {
  if (!VALUE_PATTERN.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  return BigInt(whole) * MICRO + BigInt(fraction.padEnd(6, "0"));
}

function formatMicro(micro: bigint): string {
  const whole = micro / MICRO;
  const fraction = (micro % MICRO).toString().padStart(6, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

function sumStatus(total: bigint, copy: Copy): { text: string; tone: string } {
  if (total === TARGET) return { text: copy.coeficientes.draft.sumOk, tone: "text-primary" };
  if (total < TARGET) {
    return {
      text: copy.coeficientes.draft.sumOff.replace("{missing}", formatMicro(TARGET - total)),
      tone: "text-muted-foreground",
    };
  }
  return {
    text: copy.coeficientes.draft.sumOver.replace("{excess}", formatMicro(total - TARGET)),
    tone: "text-destructive",
  };
}

const coefficientsQueryKey = (copropertyId: string | null) => ["directorio", "coefficients", copropertyId] as const;

type CurrentRow = { unitId: string; unitCode: string; unitType: UnitType | null; value: string };
type PendingDraft = { version: CoefficientVersion; sumMicro: bigint };

export function CoeficientesPage() {
  const t = directorioUnidadesEs.coeficientes;
  const copropertyId = useActiveCopropertyId();
  const { active: membership } = useActiveMembership();
  const canWrite = membership?.roles.includes("admin_ph") ?? false;
  const queryClient = useQueryClient();

  const coefficients = useQuery({
    queryKey: coefficientsQueryKey(copropertyId),
    queryFn: fetchCurrentCoefficients,
    enabled: Boolean(copropertyId),
  });
  const units = useQuery({
    queryKey: unitsQueryKey(copropertyId),
    queryFn: fetchAllUnits,
    enabled: Boolean(copropertyId),
  });

  const unitList = useMemo(() => units.data ?? [], [units.data]);
  const unitById = useMemo(() => new Map<string, Unit>(unitList.map((unit) => [unit.id, unit])), [unitList]);
  const publishedValues = useMemo(
    () => new Map<string, string>((coefficients.data?.values ?? []).map((item) => [item.unitId, item.value])),
    [coefficients.data],
  );

  const [validFrom, setValidFrom] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<PendingDraft | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [published, setPublished] = useState(false);

  const valueOf = (unitId: string) => edits[unitId] ?? publishedValues.get(unitId) ?? "";

  const draftRows = unitList.map((unit) => {
    const value = valueOf(unit.id);
    const raw = value.trim();
    const micro = raw === "" ? null : parseMicro(raw);
    return { unit, value, raw, micro, invalid: raw !== "" && micro === null };
  });
  const hasInvalidValue = draftRows.some((row) => row.invalid);
  const total = draftRows.reduce((sum, row) => (row.micro === null ? sum : sum + row.micro), BigInt(0));
  const entries = draftRows.flatMap((row) => (row.micro === null ? [] : [{ unit_id: row.unit.id, value: row.raw }]));
  const draftReady = pendingDraft !== null && pendingDraft.sumMicro === TARGET;

  const createDraft = useMutation({
    mutationFn: ({ input }: { input: CoefficientVersionInput; sumMicro: bigint }) => createCoefficientVersion(input),
    onSuccess: (version, variables) => {
      setPendingDraft({ version, sumMicro: variables.sumMicro });
      setPublished(false);
      setAttempted(false);
    },
  });

  const publish = useMutation({
    mutationFn: publishCoefficientVersion,
    onSuccess: () => {
      setPendingDraft(null);
      setEdits({});
      setConfirmOpen(false);
      setPublished(true);
      void queryClient.invalidateQueries({ queryKey: coefficientsQueryKey(copropertyId) });
    },
    onError: () => setConfirmOpen(false),
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    if (!validFrom || hasInvalidValue || entries.length === 0) return;
    createDraft.reset();
    createDraft.mutate({ input: { valid_from: validFrom, values: entries }, sumMicro: total });
  }

  const loadFailure = coefficients.error ?? units.error;
  const retry = () => {
    void coefficients.refetch();
    void units.refetch();
  };

  const currentRows: CurrentRow[] = (coefficients.data?.values ?? []).map((item) => {
    const unit = unitById.get(item.unitId);
    return {
      unitId: item.unitId,
      unitCode: unit?.unitCode ?? directorioUnidadesEs.common.unknownUnit,
      unitType: unit?.unitType ?? null,
      value: item.value,
    };
  });

  const columns: DataColumn<CurrentRow>[] = [
    { id: "unit", header: t.current.columns.unit, cell: (row) => row.unitCode },
    {
      id: "type",
      header: t.current.columns.type,
      cell: (row) => (row.unitType ? directorioUnidadesEs.unidades.types[row.unitType] : directorioUnidadesEs.common.dash),
    },
    {
      id: "value",
      header: t.current.columns.value,
      cell: (row) => `${row.value} %`,
      className: "text-right tabular-nums",
    },
  ];

  const current = coefficients.data ?? null;
  const sumIndicator = hasInvalidValue
    ? { text: t.draft.invalidValue, tone: "text-destructive" }
    : sumStatus(total, directorioUnidadesEs);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <DashboardGrid>
        <DashboardItem span={4}>
          <StatCard
            label={t.kpis.version}
            value={current ? `#${current.version.version}` : t.kpis.noVersion}
            hint={current ? t.kpis.validFrom.replace("{date}", current.version.validFrom) : undefined}
            loading={coefficients.isLoading || units.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={4}>
          <StatCard
            label={t.kpis.sum}
            value={current ? `${current.sum} %` : directorioUnidadesEs.common.dash}
            hint={t.kpis.sumHint}
            loading={coefficients.isLoading || units.isLoading}
          />
        </DashboardItem>
        <DashboardItem span={4}>
          <StatCard label={t.kpis.units} value={String(currentRows.length)} loading={coefficients.isLoading || units.isLoading} />
        </DashboardItem>
      </DashboardGrid>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          {loadFailure ? (
            <Card>
              <CardContent className="p-6">
                <StateMessage
                  variant="error"
                  message={directorioErrorMessage(loadFailure, t.loadError)}
                  retryLabel={t.retry}
                  onRetry={retry}
                />
              </CardContent>
            </Card>
          ) : (
            <DataTable
              title={t.current.title}
              description={t.current.description}
              caption={t.current.title}
              columns={columns}
              rows={currentRows}
              getRowId={(row) => row.unitId}
              isLoading={coefficients.isPending || units.isPending}
              emptyMessage={t.current.emptyMessage}
            />
          )}
        </div>

        {canWrite && (
          <div className="flex min-w-0 flex-col gap-6">
            <Card>
              <CardHeader>
                <CardTitle>{t.draft.title}</CardTitle>
                <CardDescription>{t.draft.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
                  <FormField
                    id="coef-valid-from"
                    label={t.draft.validFrom}
                    hint={t.draft.validFromHint}
                    error={attempted && !validFrom ? t.draft.invalidDate : undefined}
                  >
                    {(control) => (
                      <Input
                        {...control}
                        type="date"
                        value={validFrom}
                        onChange={(event) => setValidFrom(event.target.value)}
                      />
                    )}
                  </FormField>

                  <p className="text-sm text-muted-foreground">{t.draft.valueHint}</p>
                  <div className="flex max-h-[28rem] flex-col gap-3 overflow-y-auto pr-1">
                    {draftRows.map((row) => (
                      <FormField
                        key={row.unit.id}
                        id={`coef-${row.unit.id}`}
                        label={row.unit.unitCode}
                        error={row.invalid ? t.draft.invalidValue : undefined}
                      >
                        {(control) => (
                          <Input
                            {...control}
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="0"
                            value={row.value}
                            onChange={(event) =>
                              setEdits((prev) => ({ ...prev, [row.unit.id]: event.target.value }))
                            }
                          />
                        )}
                      </FormField>
                    ))}
                  </div>

                  {attempted && entries.length === 0 && (
                    <p role="alert" className="text-sm text-destructive">
                      {t.draft.noValues}
                    </p>
                  )}

                  <div className="flex flex-col gap-1 rounded-md border p-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{t.draft.sumLabel}</span>
                      <span className="font-semibold tabular-nums">{formatMicro(total)} %</span>
                    </div>
                    <p role="status" className={cn("text-sm", sumIndicator.tone)}>
                      {sumIndicator.text}
                    </p>
                  </div>

                  {createDraft.isError && (
                    <p role="alert" className="text-sm text-destructive">
                      {directorioErrorMessage(createDraft.error, t.draft.error)}
                    </p>
                  )}

                  <SubmitButton
                    className="min-h-11 sm:min-h-9 w-full"
                    pending={createDraft.isPending}
                    disabled={hasInvalidValue}
                    done={createDraft.isSuccess}
                    pendingLabel={t.draft.pending}
                    doneLabel={t.draft.done}
                  >
                    {t.draft.submit}
                  </SubmitButton>
                </form>
              </CardContent>
            </Card>

            {pendingDraft && (
              <Card>
                <CardHeader>
                  <CardTitle>{t.publish.draftCardTitle}</CardTitle>
                  <CardDescription>
                    {t.publish.draftCardDescription
                      .replace("{version}", String(pendingDraft.version.version))
                      .replace("{date}", pendingDraft.version.validFrom)
                      .replace("{sum}", formatMicro(pendingDraft.sumMicro))}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  {!draftReady && (
                    <p className={cn("text-sm", sumStatus(pendingDraft.sumMicro, directorioUnidadesEs).tone)}>
                      {sumStatus(pendingDraft.sumMicro, directorioUnidadesEs).text}
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground">{t.draft.leaveWarning}</p>
                  {publish.isError && (
                    <p role="alert" className="text-sm text-destructive">
                      {directorioErrorMessage(publish.error, t.publish.error)}
                    </p>
                  )}
                  <Button
                    type="button"
                    className="min-h-11 sm:min-h-9 w-full"
                    disabled={!draftReady || publish.isPending}
                    onClick={() => setConfirmOpen(true)}
                  >
                    {t.publish.action}
                  </Button>
                </CardContent>
              </Card>
            )}

            {published && (
              <p role="status" className="text-sm text-primary">
                {t.publish.done}
              </p>
            )}
          </div>
        )}
      </div>

      {pendingDraft && (
        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title={t.publish.title.replace("{version}", String(pendingDraft.version.version))}
          description={t.publish.description}
          confirmLabel={t.publish.confirm}
          cancelLabel={t.publish.cancel}
          pending={publish.isPending}
          onConfirm={() => publish.mutate(pendingDraft.version.id)}
        />
      )}
    </div>
  );
}
