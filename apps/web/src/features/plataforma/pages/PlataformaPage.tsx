import { useMutation, useQuery } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { DashboardGrid, DashboardItem } from "@/components/app/dashboard/DashboardGrid.tsx";
import { StatCard } from "@/components/app/dashboard/StatCard.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";
import {
  createSupportSession,
  fetchCoproperties,
  retryOnServerError,
  type Coproperty,
  type SupportSession,
} from "../api.ts";

const REASON_MIN = 10;
const REASON_MAX = 500;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });

const columns: DataColumn<Coproperty>[] = [
  {
    id: "name",
    header: plataformaEs.table.name,
    cell: (row) => <span className="font-medium text-foreground">{row.display_name}</span>,
  },
  { id: "country", header: plataformaEs.table.country, cell: (row) => row.country_code },
  {
    id: "administradora",
    header: plataformaEs.table.administradora,
    cell: (row) => <code className="font-mono text-xs break-all">{row.management_company_id}</code>,
  },
  {
    id: "created",
    header: plataformaEs.table.created,
    cell: (row) => dateFormat.format(new Date(row.created_at)),
  },
];

/** Maps known API error codes to local copy; other errors fall back to the shared message. */
function supportErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(plataformaEs.errorCodes, error.code)) {
    return plataformaEs.errorCodes[error.code as keyof typeof plataformaEs.errorCodes];
  }
  return errorMessage(error);
}

export default function PlataformaPage() {
  const t = plataformaEs;
  const coSelectId = useId();
  const reasonId = useId();
  const [coproperty, setCoproperty] = useState("");
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sessionsThisVisit, setSessionsThisVisit] = useState(0);
  const [lastSession, setLastSession] = useState<SupportSession | null>(null);

  const list = useQuery({
    queryKey: ["platform", "coproperties"],
    queryFn: fetchCoproperties,
    retry: retryOnServerError,
  });

  const rows = list.data;
  const forbidden = list.error instanceof ApiError && list.error.status === 403;
  const selected = rows?.find((row) => row.id === coproperty);
  const startedCoproperty = lastSession
    ? (rows?.find((row) => row.id === lastSession.coproperty_id)?.display_name ??
      lastSession.coproperty_id)
    : "";
  const reasonLength = reason.trim().length;
  const reasonError =
    attempted && reasonLength < REASON_MIN ? t.support.reasonTooShort : undefined;
  const coError = attempted && coproperty === "" ? t.support.coRequired : undefined;

  const support = useMutation({
    mutationFn: (input: { coproperty_id: string; reason: string }) =>
      createSupportSession(input.coproperty_id, input.reason),
    onSuccess: (session) => {
      setSessionsThisVisit((count) => count + 1);
      setLastSession(session);
      setReason("");
      setAttempted(false);
    },
    onSettled: () => setConfirmOpen(false),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    if (coproperty === "" || reasonLength < REASON_MIN || reasonLength > REASON_MAX) return;
    setConfirmOpen(true);
  }

  function confirmSupport() {
    support.mutate({ coproperty_id: coproperty, reason: reason.trim() });
  }

  const sessionName = selected?.display_name ?? coproperty;

  return (
    <section className="grid gap-6" aria-labelledby="plataforma-title">
      <PageHeader title={t.page.title} description={t.page.description} />

      {forbidden ? (
        <StateMessage variant="error" message={errorMessage(list.error)} />
      ) : (
        <>
          <DashboardGrid>
            <DashboardItem span={4}>
              <StatCard
                label={t.kpi.coproperties}
                value={String(rows?.length ?? "—")}
                loading={list.isPending}
              />
            </DashboardItem>
            <DashboardItem span={4}>
              <StatCard
                label={t.kpi.administradoras}
                value={String(rows ? new Set(rows.map((row) => row.management_company_id)).size : "—")}
                hint={t.kpi.administradorasHint}
                loading={list.isPending}
              />
            </DashboardItem>
            <DashboardItem span={4}>
              <StatCard
                label={t.kpi.sesiones}
                value={String(sessionsThisVisit)}
                hint={t.kpi.sesionesHint}
              />
            </DashboardItem>
          </DashboardGrid>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <DataTable
              title={t.table.title}
              description={t.table.description}
              caption={t.table.caption}
              columns={columns}
              rows={rows}
              getRowId={(row) => row.id}
              getSearchText={(row) => `${row.display_name} ${row.management_company_id}`}
              isLoading={list.isPending}
              isError={list.isError}
              onRetry={() => void list.refetch()}
              emptyMessage={t.table.empty}
            />

            <Card>
              <CardHeader>
                <CardTitle>{t.support.title}</CardTitle>
                <CardDescription>{t.support.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="grid gap-4" onSubmit={onSubmit} noValidate>
                  <FormField id={coSelectId} label={t.support.coproperty} error={coError}>
                    {(control) => (
                      <Select value={coproperty} onValueChange={setCoproperty}>
                        <SelectTrigger
                          id={control.id}
                          aria-describedby={control["aria-describedby"]}
                          aria-invalid={control["aria-invalid"]}
                          className="min-h-11 w-full sm:min-h-8"
                        >
                          <SelectValue placeholder={t.support.coPlaceholder} />
                        </SelectTrigger>
                        <SelectContent>
                          {(rows ?? []).map((row) => (
                            <SelectItem key={row.id} value={row.id}>
                              {row.display_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </FormField>

                  <FormField
                    id={reasonId}
                    label={t.support.reason}
                    hint={t.support.reasonHint}
                    error={reasonError}
                  >
                    {(control) => (
                      <Textarea
                        {...control}
                        maxLength={REASON_MAX}
                        rows={4}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        className="min-h-11 sm:min-h-9"
                      />
                    )}
                  </FormField>
                  <p className="-mt-2 text-right text-xs text-muted-foreground" aria-live="polite">
                    {t.support.reasonCount(reasonLength)}
                  </p>

                  {support.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>{supportErrorMessage(support.error)}</AlertDescription>
                    </Alert>
                  )}

                  {lastSession && !support.isError && (
                    <Alert>
                      <AlertDescription>
                        <span className="font-medium">{t.support.startedTitle}. </span>
                        {t.support.startedBody(
                          startedCoproperty,
                          lastSession.operator.name,
                        )}
                      </AlertDescription>
                    </Alert>
                  )}

                  <SubmitButton
                    className="min-h-11 sm:min-h-9 w-full"
                    pending={support.isPending}
                    done={support.isSuccess}
                    pendingLabel={t.support.submitPending}
                    doneLabel={t.support.submitDone}
                  >
                    {t.support.submit}
                  </SubmitButton>
                </form>
              </CardContent>
            </Card>
          </div>

          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={t.support.confirmTitle}
            description={t.support.confirmDescription(sessionName)}
            confirmLabel={t.support.confirm}
            cancelLabel={t.support.cancel}
            onConfirm={confirmSupport}
            pending={support.isPending}
          />
        </>
      )}
    </section>
  );
}
