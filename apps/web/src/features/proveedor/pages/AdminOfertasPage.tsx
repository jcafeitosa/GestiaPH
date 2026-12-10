import { useRef, useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ApiError } from "@/api/client.ts";
import { ConfirmDialog } from "@/components/app/ConfirmDialog.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/ui/native-select.tsx";
import { VendorBidsTable } from "../components/VendorBidsTable.tsx";
import { proveedorStrings } from "../strings.ts";
import {
  createIdempotencyKey,
  openVendorBid,
  type VendorBidOpening,
  type VendorRole,
} from "../vendor-client.ts";

const t = proveedorStrings.admin.offers;
const common = proveedorStrings.common;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES: VendorRole[] = ["presidente_consejo", "secretario_consejo"];

function openingError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return proveedorStrings.admin.errors.forbidden;
    if (err.code === "dual_approval_required" || err.status === 409) return proveedorStrings.admin.errors.dualApproval;
    if (err.status === 404) return proveedorStrings.admin.errors.notFound;
    if (err.status === 422) return proveedorStrings.admin.errors.invalidData;
    if (err.status >= 500) return common.serverError;
  }
  if (err instanceof TypeError) return common.networkError;
  return common.serverError;
}

type OpenInput = { bidId: string; roleA: VendorRole; roleB: VendorRole; userIdA: string; userIdB: string };

export default function AdminOfertasPage() {
  const [bidId, setBidId] = useState("");
  const [roleA, setRoleA] = useState<VendorRole>("presidente_consejo");
  const [roleB, setRoleB] = useState<VendorRole>("secretario_consejo");
  const [userIdA, setUserIdA] = useState("");
  const [userIdB, setUserIdB] = useState("");
  const [bidError, setBidError] = useState<string | undefined>();
  const [rolesError, setRolesError] = useState<string | undefined>();
  const [userIdAError, setUserIdAError] = useState<string | undefined>();
  const [userIdBError, setUserIdBError] = useState<string | undefined>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<OpenInput | null>(null);
  const [opened, setOpened] = useState<VendorBidOpening[]>([]);
  const [lastOpened, setLastOpened] = useState<string | null>(null);

  // A retry of the same opening reuses its key; changing the bid, the roles or the people starts a new logical opening.
  const keyRef = useRef<{ signature: string; key: string } | null>(null);
  const keyFor = (input: OpenInput): string => {
    const signature = `${input.bidId}|${input.roleA}|${input.roleB}|${input.userIdA}|${input.userIdB}`;
    if (keyRef.current?.signature !== signature) keyRef.current = { signature, key: createIdempotencyKey() };
    return keyRef.current.key;
  };

  const mutation = useMutation({
    mutationFn: (input: OpenInput) =>
      openVendorBid(
        input.bidId,
        {
          opener_role_a: input.roleA,
          opener_role_b: input.roleB,
          opener_user_id_a: input.userIdA,
          opener_user_id_b: input.userIdB,
        },
        keyFor(input),
      ),
    onSuccess: (result) => {
      setOpened((current) => [result, ...current.filter((row) => row.bid_id !== result.bid_id)]);
      setLastOpened(result.reference_code ?? result.bid_id);
      setBidId("");
      setUserIdA("");
      setUserIdB("");
      keyRef.current = null;
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedId = bidId.trim();
    const nextBidError = UUID.test(normalizedId) ? undefined : t.bidIdInvalid;
    const nextRolesError = roleA === roleB ? t.rolesDistinct : undefined;
    const normalizedUserA = userIdA.trim();
    const normalizedUserB = userIdB.trim();
    const nextUserAError = UUID.test(normalizedUserA) ? undefined : t.userIdInvalid;
    const nextUserBError = UUID.test(normalizedUserB)
      ? normalizedUserB.toLowerCase() === normalizedUserA.toLowerCase()
        ? t.usersDistinct
        : undefined
      : t.userIdInvalid;
    setBidError(nextBidError);
    setRolesError(nextRolesError);
    setUserIdAError(nextUserAError);
    setUserIdBError(nextUserBError);
    if (nextBidError || nextRolesError || nextUserAError || nextUserBError) return;
    setPendingOpen({ bidId: normalizedId, roleA, roleB, userIdA: normalizedUserA, userIdB: normalizedUserB });
    setConfirmOpen(true);
  };

  const confirmOpening = () => {
    if (!pendingOpen) return;
    setConfirmOpen(false);
    setLastOpened(null);
    mutation.mutate(pendingOpen);
  };

  const failure = mutation.isError ? openingError(mutation.error) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t.openTitle}</CardTitle>
          <CardDescription>{t.openDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="offer-user-a" label={t.userA} error={userIdAError}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="off"
                    spellCheck={false}
                    value={userIdA}
                    className="min-h-11 font-mono text-xs sm:min-h-9"
                    onChange={(event) => {
                      setUserIdA(event.target.value);
                      setUserIdAError(undefined);
                      setUserIdBError(undefined);
                    }}
                  />
                )}
              </FormField>
              <FormField id="offer-user-b" label={t.userB} error={userIdBError}>
                {(control) => (
                  <Input
                    {...control}
                    autoComplete="off"
                    spellCheck={false}
                    value={userIdB}
                    className="min-h-11 font-mono text-xs sm:min-h-9"
                    onChange={(event) => {
                      setUserIdB(event.target.value);
                      setUserIdBError(undefined);
                      setUserIdAError(undefined);
                    }}
                  />
                )}
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField id="offer-role-a" label={t.roleA} error={rolesError}>
                {(control) => (
                  <NativeSelect
                    {...control}
                    value={roleA}
                    className="min-h-11 sm:min-h-9"
                    onChange={(event) => {
                      setRoleA(event.target.value as VendorRole);
                      setRolesError(undefined);
                    }}
                  >
                    {ROLES.map((role) => (
                      <NativeSelectOption key={role} value={role}>
                        {proveedorStrings.roles[role]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
              <FormField id="offer-role-b" label={t.roleB}>
                {(control) => (
                  <NativeSelect
                    {...control}
                    value={roleB}
                    className="min-h-11 sm:min-h-9"
                    onChange={(event) => {
                      setRoleB(event.target.value as VendorRole);
                      setRolesError(undefined);
                    }}
                  >
                    {ROLES.map((role) => (
                      <NativeSelectOption key={role} value={role}>
                        {proveedorStrings.roles[role]}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                )}
              </FormField>
            </div>

            {failure && <StateMessage variant="error" message={failure} />}
            {lastOpened && !failure && (
              <Alert>
                <AlertDescription>{t.opened(lastOpened)}</AlertDescription>
              </Alert>
            )}

            <SubmitButton
              className="min-h-11 self-start sm:min-h-8"
              pending={mutation.isPending}
              done={mutation.isSuccess}
              pendingLabel={t.pending}
              doneLabel={t.done}
            >
              {t.submit}
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      <VendorBidsTable rows={opened} isLoading={mutation.isPending} />

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t.confirmTitle}
        description={t.confirmDescription}
        confirmLabel={t.confirm}
        cancelLabel={t.cancel}
        onConfirm={confirmOpening}
      />
    </div>
  );
}
