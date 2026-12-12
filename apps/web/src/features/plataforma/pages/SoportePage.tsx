import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";
import {
  createSupportSession,
  fetchActiveSupportSessions,
  fetchCoproperties,
  retryOnServerError,
  type ActiveSupportSession,
} from "../api.ts";
import {
  SUPPORT_REASON_MAX,
  isValidSupportReason,
  supportControls,
  supportSessionMinutesLeft,
} from "../support-access.ts";

const t = plataformaEs;
const dateTimeFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" });

function supportErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(t.errorCodes, error.code)) {
    return t.errorCodes[error.code as keyof typeof t.errorCodes];
  }
  return errorMessage(error);
}

/**
 * B1.2 Soporte: my active support sessions plus starting a new one.
 * Read-only impersonation with a fixed 4h TTL and a recorded reason (PLAT-16);
 * the audit log itself belongs to Cumplimiento (platform_compliance only).
 */
export default function SoportePage() {
  const queryClient = useQueryClient();
  const coSelectId = useId();
  const reasonId = useId();
  const [coproperty, setCoproperty] = useState("");
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const roles = usePlatformRoles();
  const controls = supportControls(roles.data ?? []);
  const enabled = controls.canReadActiveSessions;

  const active = useQuery({
    queryKey: ["platform", "support-sessions", "active"],
    queryFn: fetchActiveSupportSessions,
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
  const now = new Date();
  const columns: DataColumn<ActiveSupportSession>[] = [
    {
      id: "coproperty",
      header: t.soporte.columns.coproperty,
      cell: (row) => (
        <span className="font-medium text-foreground">{nameById.get(row.coproperty_id) ?? row.coproperty_id}</span>
      ),
    },
    { id: "reason", header: t.soporte.columns.reason, cell: (row) => row.reason },
    {
      id: "started",
      header: t.soporte.columns.started,
      cell: (row) => dateTimeFormat.format(new Date(row.started_at)),
    },
    {
      id: "expires",
      header: t.soporte.columns.expires,
      cell: (row) => dateTimeFormat.format(new Date(row.expires_at)),
    },
    {
      id: "remaining",
      header: t.soporte.columns.remaining,
      cell: (row) => t.soporte.remaining(supportSessionMinutesLeft(row.expires_at, now)),
    },
  ];

  const start = useMutation({
    mutationFn: (input: { coproperty_id: string; reason: string }) =>
      createSupportSession(input.coproperty_id, input.reason),
    onSuccess: () => {
      setReason("");
      setAttempted(false);
      void queryClient.invalidateQueries({ queryKey: ["platform", "support-sessions", "active"] });
    },
    onSettled: () => setConfirmOpen(false),
  });

  const reasonLength = reason.trim().length;
  const reasonError = attempted && !isValidSupportReason(reason) ? t.support.reasonTooShort : undefined;
  const coError = attempted && coproperty === "" ? t.support.coRequired : undefined;
  const forbidden =
    (roles.isSuccess && !enabled) ||
    (active.error instanceof ApiError && active.error.status === 403);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    if (coproperty === "" || !isValidSupportReason(reason)) return;
    setConfirmOpen(true);
  }

  return (
    <section className="grid gap-6" aria-labelledby="soporte-title">
      <PageHeader title={t.soporte.title} description={t.soporte.description} />
      {forbidden ? (
        <StateMessage variant="info" message={t.soporte.forbidden} />
      ) : (
        <>
          <StateMessage variant="info" message={t.soporte.readOnlyNote} />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <DataTable
              title={t.soporte.activeTitle}
              caption={t.soporte.activeCaption}
              columns={columns}
              rows={active.data}
              getRowId={(row) => row.id}
              getSearchText={(row) => `${nameById.get(row.coproperty_id) ?? row.coproperty_id} ${row.reason}`}
              isLoading={active.isPending}
              isError={active.isError}
              onRetry={() => void active.refetch()}
              emptyMessage={t.soporte.activeEmpty}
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
                          {(coproperties.data ?? []).map((row) => (
                            <SelectItem key={row.id} value={row.id}>
                              {row.display_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </FormField>
                  <FormField id={reasonId} label={t.support.reason} hint={t.support.reasonHint} error={reasonError}>
                    {(control) => (
                      <Textarea
                        {...control}
                        maxLength={SUPPORT_REASON_MAX}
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
                  {start.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>{supportErrorMessage(start.error)}</AlertDescription>
                    </Alert>
                  )}
                  <SubmitButton
                    className="min-h-11 sm:min-h-9 w-full"
                    pending={start.isPending}
                    done={start.isSuccess}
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
            description={t.support.confirmDescription(nameById.get(coproperty) ?? coproperty)}
            confirmLabel={t.support.confirm}
            cancelLabel={t.support.cancel}
            onConfirm={() => start.mutate({ coproperty_id: coproperty, reason: reason.trim() })}
            pending={start.isPending}
          />
        </>
      )}
    </section>
  );
}
