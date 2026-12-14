import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select.tsx";
import { VendorBidsTable } from "../components/VendorBidsTable.tsx";
import { proveedorStrings } from "../strings.ts";
import {
  countersignVendorBidOpening,
  createIdempotencyKey,
  fetchOpenedVendorBids,
  fetchPendingVendorBidOpenings,
  requestVendorBidOpening,
  type PendingVendorBidOpening,
  type VendorBidOpeningRequest,
  type VendorRole,
} from "../vendor-client.ts";

const t = proveedorStrings.admin.offers;
const e = proveedorStrings.admin.errors;
const common = proveedorStrings.common;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES: VendorRole[] = ["presidente_consejo", "secretario_consejo"];
const PENDING_KEY = ["vendor-pending-openings"] as const;
const OPENED_KEY = ["vendor-opened-bids"] as const;

/** Maps a failed opening step to a user-facing message. 409 is split by the error code the API sends. */
function openingError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "opening_already_requested") return e.alreadyRequested;
    if (err.code === "opening_not_requested") return e.notRequested;
    if (err.code === "opening_approval_expired") return e.expired;
    if (err.code === "opening_before_close") return e.beforeClose;
    if (err.code === "dual_approval_required") return e.dualApproval;
    if (err.code === "bid_already_opened") return e.alreadyOpened;
    if (err.code === "bid_commitment_mismatch") return e.commitmentMismatch;
    if (err.status === 403) return e.forbidden;
    if (err.status === 404) return e.notFound;
    if (err.status === 422 || err.status === 400) return e.invalidData;
    if (err.status >= 500) return common.serverError;
  }
  if (err instanceof TypeError) return common.networkError;
  return common.serverError;
}

function requesterLabel(row: PendingVendorBidOpening): string {
  return row.requested_by_you ? t.requestedByYou : t.requestedByOther;
}

const pendingColumns: DataColumn<PendingVendorBidOpening>[] = [
  {
    id: "bid",
    header: t.pendingColumns.bid,
    cell: (row) => <span className="font-mono text-xs">{row.bid_id.slice(0, 8)}</span>,
    sortValue: (row) => row.bid_id,
  },
  {
    id: "role",
    header: t.pendingColumns.role,
    cell: (row) => proveedorStrings.roles[row.opener_role],
  },
  {
    id: "by",
    header: t.pendingColumns.by,
    cell: (row) => requesterLabel(row),
  },
  {
    id: "requested",
    header: t.pendingColumns.requestedAt,
    cell: (row) => formatDateTime(row.requested_at),
    sortValue: (row) => row.requested_at,
  },
  {
    id: "expires",
    header: t.pendingColumns.expiresAt,
    cell: (row) => formatDateTime(row.expires_at),
    sortValue: (row) => row.expires_at,
  },
];

export default function AdminOfertasPage() {
  const queryClient = useQueryClient();
  const [bidId, setBidId] = useState("");
  const [role, setRole] = useState<VendorRole>("presidente_consejo");
  const [bidError, setBidError] = useState<string | undefined>();
  const [lastRequest, setLastRequest] = useState<VendorBidOpeningRequest | null>(null);
  const [confirming, setConfirming] = useState<PendingVendorBidOpening | null>(null);
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  // A retry of the same request reuses its key; changing the bid or the role starts a new logical request.
  const keyRef = useRef<{ signature: string; key: string } | null>(null);
  const keyFor = (input: { bidId: string; role: VendorRole }): string => {
    const signature = `${input.bidId}|${input.role}`;
    if (keyRef.current?.signature !== signature) keyRef.current = { signature, key: createIdempotencyKey() };
    return keyRef.current.key;
  };

  const pending = useQuery({
    queryKey: PENDING_KEY,
    queryFn: fetchPendingVendorBidOpenings,
    retry: false,
  });
  const pendingIsForbidden = pending.error instanceof ApiError && pending.error.status === 403;

  // The opened list is server state: it is read on mount, so a reload shows the openings registered before this session.
  const opened = useQuery({
    queryKey: OPENED_KEY,
    queryFn: fetchOpenedVendorBids,
    retry: false,
  });
  const openedIsForbidden = opened.error instanceof ApiError && opened.error.status === 403;

  const requestMutation = useMutation({
    mutationFn: (input: { bidId: string; role: VendorRole }) => requestVendorBidOpening(input.bidId, input.role, keyFor(input)),
    onSuccess: (result) => {
      setLastRequest(result);
      setBidId("");
      keyRef.current = null;
      void queryClient.invalidateQueries({ queryKey: PENDING_KEY });
    },
  });

  const countersignMutation = useMutation({
    mutationFn: (row: PendingVendorBidOpening) => countersignVendorBidOpening(row.bid_id),
    onSuccess: (result) => {
      setLastOpened(result.reference_code ?? result.bid_id);
      // Both lists changed on the server: the approval is consumed and the bid is now opened.
      void queryClient.invalidateQueries({ queryKey: PENDING_KEY });
      void queryClient.invalidateQueries({ queryKey: OPENED_KEY });
    },
  });

  const handleRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedId = bidId.trim();
    const nextBidError = UUID.test(normalizedId) ? undefined : t.bidIdInvalid;
    setBidError(nextBidError);
    if (nextBidError) return;
    setLastRequest(null);
    requestMutation.mutate({ bidId: normalizedId, role });
  };

  const confirmOpening = () => {
    if (!confirming) return;
    const target = confirming;
    setConfirming(null);
    setLastOpened(null);
    countersignMutation.mutate(target);
  };

  const requestFailure = requestMutation.isError ? openingError(requestMutation.error) : null;
  const countersignFailure = countersignMutation.isError ? openingError(countersignMutation.error) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t.requestTitle}</CardTitle>
          <CardDescription>{t.requestDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-6" onSubmit={handleRequest} noValidate>
            <FormField id="offer-bid-id" label={t.bidId} error={bidError}>
              {(control) => (
                <Input
                  {...control}
                  autoComplete="off"
                  spellCheck={false}
                  value={bidId}
                  className="min-h-11 font-mono text-xs sm:min-h-9"
                  onChange={(event) => {
                    setBidId(event.target.value);
                    setBidError(undefined);
                  }}
                />
              )}
            </FormField>

            <FormField id="offer-role" label={t.role}>
              {(control) => (
                <NativeSelect
                  {...control}
                  value={role}
                  className="min-h-11 sm:min-h-9"
                  onChange={(event) => setRole(event.target.value as VendorRole)}
                >
                  {ROLES.map((item) => (
                    <NativeSelectOption key={item} value={item}>
                      {proveedorStrings.roles[item]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              )}
            </FormField>

            {requestFailure && <StateMessage variant="error" message={requestFailure} />}
            {lastRequest && !requestFailure && (
              <Alert>
                <AlertDescription>
                  {t.requested(lastRequest.bid_id.slice(0, 8), formatDateTime(lastRequest.expires_at))}
                </AlertDescription>
              </Alert>
            )}

            <SubmitButton
              className="min-h-11 self-start sm:min-h-8"
              pending={requestMutation.isPending}
              done={requestMutation.isSuccess}
              pendingLabel={t.requestPending}
              doneLabel={t.requestDone}
            >
              {t.requestSubmit}
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card className="max-w-3xl">
        <CardContent className="flex flex-col gap-4">
          {pendingIsForbidden ? (
            <>
              <h2 className="text-base font-semibold tracking-tight">{t.pendingTitle}</h2>
              <StateMessage variant="empty" message={t.consejoOnly} />
            </>
          ) : pending.isError ? (
            <>
              <h2 className="text-base font-semibold tracking-tight">{t.pendingTitle}</h2>
              <StateMessage variant="error" message={t.pendingLoadError} retryLabel={common.retry} onRetry={() => void pending.refetch()} />
            </>
          ) : (
            <DataTable<PendingVendorBidOpening>
              title={t.pendingTitle}
              description={t.pendingDescription}
              caption={t.pendingTitle}
              columns={[
                ...pendingColumns,
                {
                  id: "action",
                  header: "",
                  cell: (row) =>
                    row.requested_by_you ? null : (
                      <Button size="sm" className="min-h-11 sm:min-h-8" onClick={() => setConfirming(row)}>
                        {t.countersign}
                      </Button>
                    ),
                },
              ]}
              rows={pending.data ?? []}
              getRowId={(row) => row.bid_id}
              getSearchText={(row) => row.bid_id}
              isLoading={pending.isPending}
              emptyMessage={t.pendingEmpty}
              pageSize={10}
              dense
            />
          )}
          {countersignFailure && <StateMessage variant="error" message={countersignFailure} />}
          {lastOpened && !countersignFailure && (
            <Alert>
              <AlertDescription>{t.opened(lastOpened)}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {openedIsForbidden ? (
        <StateMessage variant="empty" message={t.openedForbidden} />
      ) : opened.isError ? (
        <StateMessage
          variant="error"
          message={t.openedLoadError}
          retryLabel={common.retry}
          onRetry={() => void opened.refetch()}
        />
      ) : (
        <VendorBidsTable rows={opened.data ?? []} isLoading={opened.isPending || countersignMutation.isPending} />
      )}

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        title={t.countersignTitle}
        description={t.countersignDescription}
        confirmLabel={t.countersignConfirm}
        cancelLabel={t.cancel}
        onConfirm={confirmOpening}
      />
    </div>
  );
}
