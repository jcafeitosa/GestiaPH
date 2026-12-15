import { useState, type FormEvent } from "react";
import { INVITABLE_ROLES } from "@gestiaph/contracts/tenant";
import { ApiError, errorMessage } from "@/api/client.ts";
import { FormField } from "@/components/app/FormField.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import { cn } from "@/lib/utils.ts";
import { administracionEs } from "@/locales/es-CO/administracion.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { useQuery } from "@tanstack/react-query";
import { fetchAllUnits } from "@/features/directorio/unidades-api.ts";
import {
  summarizeBatchInvitations,
  useBatchInvitationsByUnit,
  useCreateInvitation,
  type InvitableRole,
} from "../api.ts";

const t = administracionEs.equipo;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** RF-117 (#389): invite every active person of the selected units in one batch. */
function BatchByUnitCard() {
  const batch = t.batch;
  const mutation = useBatchInvitationsByUnit();
  const unitsQuery = useQuery({ queryKey: ["directorio", "units", "batch"], queryFn: fetchAllUnits });
  const [selected, setSelected] = useState<string[]>([]);
  const [unitsError, setUnitsError] = useState<string | undefined>();

  const toggleUnit = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((u) => u !== id) : [...current, id]));
    setUnitsError(undefined);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selected.length === 0) {
      setUnitsError(batch.unitsRequired);
      return;
    }
    mutation.mutate(selected);
  };

  const units = unitsQuery.data ?? [];
  const summary = mutation.data ? summarizeBatchInvitations(mutation.data.results) : null;
  const named = (mutation.data?.results ?? []).filter((r) => r.outcome !== "invited");

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>{batch.title}</CardTitle>
        <CardDescription>{batch.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
          <fieldset className="flex flex-col gap-3" aria-describedby={unitsError ? "batch-units-error" : "batch-units-hint"}>
            <legend className="text-sm font-medium">{batch.units}</legend>
            <p id="batch-units-hint" className="text-sm text-muted-foreground">
              {batch.unitsHint}
            </p>
            {unitsQuery.isError ? (
              <StateMessage variant="error" message={batch.loadError} error={unitsQuery.error} />
            ) : unitsQuery.isPending ? (
              <p className="text-sm text-muted-foreground">…</p>
            ) : units.length === 0 ? (
              <p className="text-sm text-muted-foreground">{batch.noUnits}</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {units.map((unit) => {
                  const checked = selected.includes(unit.id);
                  return (
                    <label
                      key={unit.id}
                      className={cn(
                        "flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-3 rounded-md border border-border px-3 text-sm",
                        "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
                        checked && "border-primary bg-primary/5",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={checked}
                        onChange={() => toggleUnit(unit.id)}
                      />
                      <span>{unit.unitCode}</span>
                    </label>
                  );
                })}
              </div>
            )}
            {unitsError ? (
              <p id="batch-units-error" className="text-sm text-destructive">
                {unitsError}
              </p>
            ) : null}
          </fieldset>

          {mutation.isError ? <StateMessage variant="error" error={mutation.error} /> : null}

          <div className="flex flex-col gap-3">
            <SubmitButton
              className="min-h-11 self-start sm:min-h-8"
              pending={mutation.isPending}
              done={mutation.isSuccess}
              pendingLabel={batch.pending}
              doneLabel={batch.done}
            >
              {batch.submit}
            </SubmitButton>
            {summary ? (
              <p role="status" className="text-sm text-muted-foreground">
                {batch.summary(summary.invited, summary.skipped, summary.failed)}
              </p>
            ) : null}
            {named.length > 0 ? (
              <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                {named.map((r) => (
                  <li key={`${r.unit_id}:${r.email ?? "sin-correo"}:${r.role}:${r.reason ?? ""}`}>
                    {r.email ?? batch.reasons.no_email}
                    {r.reason ? ` — ${batch.reasons[r.reason as keyof typeof batch.reasons]}` : ""}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function inviteError(err: unknown): { kind: "alert" | "error"; message: string } {
  if (err instanceof ApiError) {
    if (err.code === "dev_auth_unsupported") return { kind: "alert", message: t.errors.devAuthUnsupported };
    if (err.code === "invitation_pending") return { kind: "error", message: t.errors.invitationPending };
    if (err.code === "invitation_email_failed") return { kind: "error", message: t.errors.emailFailed };
    if (err.status === 403) return { kind: "error", message: t.errors.forbidden };
  }
  return { kind: "error", message: errorMessage(err) };
}

export default function EquipoPage() {
  const mutation = useCreateInvitation();
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<InvitableRole[]>([]);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [rolesError, setRolesError] = useState<string | undefined>();

  const toggleRole = (role: InvitableRole) => {
    setRoles((current) => (current.includes(role) ? current.filter((r) => r !== role) : [...current, role]));
    setRolesError(undefined);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = email.trim().toLowerCase();
    const nextEmailError = EMAIL_PATTERN.test(normalized) ? undefined : t.form.emailInvalid;
    const nextRolesError = roles.length > 0 ? undefined : t.form.rolesRequired;
    setEmailError(nextEmailError);
    setRolesError(nextRolesError);
    if (nextEmailError || nextRolesError) return;
    mutation.mutate({ email: normalized, roles });
  };

  const failure = mutation.isError ? inviteError(mutation.error) : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <BatchByUnitCard />

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t.form.title}</CardTitle>
          <CardDescription>{t.form.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            <FormField
              id="invite-email"
              label={t.form.email}
              hint={t.form.emailHint}
              error={emailError}
            >
              {(control) => (
                <Input
                  {...control}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  className="min-h-11 sm:min-h-9"
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setEmailError(undefined);
                  }}
                />
              )}
            </FormField>

            <fieldset className="flex flex-col gap-3" aria-describedby={rolesError ? "invite-roles-error" : "invite-roles-hint"}>
              <legend className="text-sm font-medium">{t.form.roles}</legend>
              <p id="invite-roles-hint" className="text-sm text-muted-foreground">
                {t.form.rolesHint}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {INVITABLE_ROLES.map((role) => {
                  const checked = roles.includes(role);
                  return (
                    <label
                      key={role}
                      className={cn(
                        "flex min-h-11 sm:min-h-9 cursor-pointer items-center gap-3 rounded-md border border-border px-3 text-sm",
                        "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring",
                        checked && "border-primary bg-primary/5",
                      )}
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={checked}
                        onChange={() => toggleRole(role)}
                      />
                      <span>{administracionEs.roles[role]}</span>
                    </label>
                  );
                })}
              </div>
              {rolesError ? (
                <p id="invite-roles-error" className="text-sm text-destructive">
                  {rolesError}
                </p>
              ) : null}
            </fieldset>

            {failure?.kind === "alert" ? (
              <Alert>
                <AlertDescription>{failure.message}</AlertDescription>
              </Alert>
            ) : null}
            {failure?.kind === "error" ? <StateMessage variant="error" message={failure.message} error={mutation.error} /> : null}

            <div className="flex flex-col gap-3">
              <SubmitButton
                className="min-h-11 self-start sm:min-h-8"
                pending={mutation.isPending}
                done={mutation.isSuccess}
                pendingLabel={t.form.pending}
                doneLabel={t.form.done}
              >
                {t.form.submit}
              </SubmitButton>
              {mutation.isSuccess ? (
                <p role="status" className="text-sm text-muted-foreground">
                  {t.form.sent(mutation.data.email)}
                </p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
