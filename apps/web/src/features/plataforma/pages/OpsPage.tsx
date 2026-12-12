import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Textarea } from "@/ui/textarea";
import { opsControls } from "../ops-access.ts";
import { SEVERITIES, fetchHealth, moveIncident, openIncident, retryJob, setFlag, type JobCode } from "../ops-api.ts";

const t = plataformaEs.ops;
const REASON_MIN = 10;
const REASON_MAX = 500;

function opsErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(t.errorCodes, error.code)) {
    return t.errorCodes[error.code as keyof typeof t.errorCodes];
  }
  return errorMessage(error);
}

/** M63 operations: health by service, incidents with owner and root cause, flags with reason and version, job retry. */
export default function OpsPage() {
  const queryClient = useQueryClient();
  const ids = { title: useId(), incidentId: useId(), owner: useId(), root: useId(), flagKey: useId(), flagValue: useId(), flagReason: useId(), flagVersion: useId(), confirm: useId() };
  const [severity, setSeverity] = useState<(typeof SEVERITIES)[number]>("sev3");
  const [incidentTitle, setIncidentTitle] = useState("");
  const [incidentId, setIncidentId] = useState("");
  const [owner, setOwner] = useState("");
  const [rootCause, setRootCause] = useState("");
  const [flag, setFlagState] = useState({ key: "", value: "", reason: "", version: "1", confirm: "" });
  const [notice, setNotice] = useState<string | null>(null);

  const roles = usePlatformRoles();
  const controls = opsControls(roles.data ?? []);
  const health = useQuery({ queryKey: ["platform", "ops", "health"], queryFn: fetchHealth, refetchInterval: 30_000, enabled: controls.canViewHealth });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["platform", "ops"] });

  const open = useMutation({
    mutationFn: () => openIncident(severity, incidentTitle.trim()),
    onSuccess: () => {
      setNotice(t.incident.done);
      setIncidentTitle("");
    },
  });
  const move = useMutation({
    mutationFn: (to: "investigating" | "resolved") =>
      moveIncident(incidentId.trim(), {
        status: to,
        ...(owner.trim() ? { owner_id: owner.trim() } : {}),
        ...(to === "resolved" ? { root_cause: rootCause.trim() } : {}),
      }),
    onSuccess: () => setNotice(t.incident.move),
  });
  const saveFlag = useMutation({
    mutationFn: () =>
      setFlag(flag.key.trim(), {
        value: flag.value,
        reason: flag.reason.trim(),
        expected_version: Number(flag.version),
        ...(flag.confirm.trim() ? { confirm_global: flag.confirm.trim() } : {}),
      }),
    onSuccess: () => setNotice(t.flag.done),
  });
  const retry = useMutation({
    mutationFn: (code: JobCode) => retryJob(code),
    onSuccess: () => {
      setNotice(t.jobs.retryDone);
      refresh();
    },
  });

  const reasonOk = flag.reason.trim().length >= REASON_MIN && flag.reason.trim().length <= REASON_MAX;
  const conflict = saveFlag.error instanceof ApiError && saveFlag.error.code === "version_conflict";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <section className="rounded-lg border p-4">
        <h2 className="font-medium">{t.health.title}</h2>
        {health.data ? (
          <>
            <p className="text-sm">{t.health.overall}: {health.data.status === "ok" ? t.health.ok : t.health.degraded}</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {health.data.services.map((s) => (
                <li key={s.name} className="flex justify-between rounded border p-2 text-sm">
                  <span>{t.services[s.name]}</span>
                  <span className="text-muted-foreground">{t.health[s.status]}</span>
                </li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-medium">{t.jobs.title}</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {health.data.jobs.map((j) => (
                <li key={j.job_code} className="flex flex-wrap items-center justify-between gap-2 rounded border p-2 text-sm">
                  <span>{t.jobLabels[j.job_code]}</span>
                  <span className="text-muted-foreground">{j.status === "none" ? t.health.none : j.status}</span>
                  {controls.canRetryJob && j.status === "failed" ? (
                    <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(j.job_code)}>
                      {t.jobs.retry}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{health.isError ? opsErrorMessage(health.error) : "…"}</p>
        )}
      </section>

      {controls.canManageIncidents ? (
      <section className="grid gap-4 md:grid-cols-2">
        <form className="flex flex-col gap-2 rounded-lg border p-4" onSubmit={(e) => { e.preventDefault(); setNotice(null); open.mutate(); }}>
          <h2 className="font-medium">{t.incident.title}</h2>
          <Select value={severity} onValueChange={(v) => setSeverity(v as (typeof SEVERITIES)[number])}>
            <SelectTrigger aria-label={t.incident.severity} className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>{SEVERITIES.map((s) => <SelectItem key={s} value={s}>{s.toUpperCase()}</SelectItem>)}</SelectContent>
          </Select>
          <label htmlFor={ids.title} className="text-sm">{t.incident.titleField}
            <Input id={ids.title} required value={incidentTitle} onChange={(e) => setIncidentTitle(e.target.value)} />
          </label>
          <Button type="submit" disabled={open.isPending || incidentTitle.trim().length < 3}>{t.incident.submit}</Button>
          {open.error ? <p role="alert" className="text-sm text-destructive">{opsErrorMessage(open.error)}</p> : null}
        </form>

        <div className="flex flex-col gap-2 rounded-lg border p-4">
          <h2 className="font-medium">{t.incident.move}</h2>
          <label htmlFor={ids.incidentId} className="text-sm">{t.incident.incidentId}
            <Input id={ids.incidentId} value={incidentId} onChange={(e) => setIncidentId(e.target.value)} />
          </label>
          <label htmlFor={ids.owner} className="text-sm">{t.incident.owner}
            <Input id={ids.owner} value={owner} onChange={(e) => setOwner(e.target.value)} />
          </label>
          <label htmlFor={ids.root} className="text-sm">{t.incident.rootCause}
            <Textarea id={ids.root} value={rootCause} onChange={(e) => setRootCause(e.target.value)} maxLength={REASON_MAX} />
          </label>
          <p className="text-xs text-muted-foreground">{t.incident.rootCauseHint}</p>
          <div className="flex gap-2">
            <Button variant="outline" disabled={move.isPending || incidentId.trim() === ""} onClick={() => move.mutate("investigating")}>{t.incident.toInvestigating}</Button>
            <Button disabled={move.isPending || incidentId.trim() === ""} onClick={() => move.mutate("resolved")}>{t.incident.toResolved}</Button>
          </div>
          {move.error ? <p role="alert" className="text-sm text-destructive">{opsErrorMessage(move.error)}</p> : null}
        </div>
      </section>
      ) : null}

      {controls.canSetFlag ? (
      <form className="flex flex-col gap-2 rounded-lg border p-4" onSubmit={(e) => { e.preventDefault(); setNotice(null); saveFlag.mutate(); }}>
        <h2 className="font-medium">{t.flag.title}</h2>
        <div className="grid gap-2 md:grid-cols-3">
          <label htmlFor={ids.flagKey} className="text-sm">{t.flag.key}
            <Input id={ids.flagKey} required value={flag.key} onChange={(e) => setFlagState({ ...flag, key: e.target.value })} />
          </label>
          <label htmlFor={ids.flagValue} className="text-sm">{t.flag.value}
            <Input id={ids.flagValue} required value={flag.value} onChange={(e) => setFlagState({ ...flag, value: e.target.value })} />
          </label>
          <label htmlFor={ids.flagVersion} className="text-sm">{t.flag.version}
            <Input id={ids.flagVersion} type="number" min={1} required value={flag.version} onChange={(e) => setFlagState({ ...flag, version: e.target.value })} />
          </label>
        </div>
        <label htmlFor={ids.flagReason} className="text-sm">{t.flag.reason}
          <Textarea id={ids.flagReason} required value={flag.reason} onChange={(e) => setFlagState({ ...flag, reason: e.target.value })} maxLength={REASON_MAX} />
        </label>
        <p className="text-xs text-muted-foreground">{t.flag.reasonHint}</p>
        <label htmlFor={ids.confirm} className="text-sm">{t.flag.confirmGlobal}
          <Input id={ids.confirm} value={flag.confirm} onChange={(e) => setFlagState({ ...flag, confirm: e.target.value })} />
        </label>
        <Button type="submit" className="self-start" disabled={saveFlag.isPending || !reasonOk || flag.key.trim() === ""}>{t.flag.submit}</Button>
        {conflict ? <p role="alert" className="text-sm text-destructive">{t.flag.conflict}</p> : null}
        {saveFlag.error && !conflict ? <p role="alert" className="text-sm text-destructive">{opsErrorMessage(saveFlag.error)}</p> : null}
      </form>
      ) : null}

      {notice ? <p role="status" className="text-sm">{notice}</p> : null}
      {controls.canRetryJob && retry.error ? <p role="alert" className="text-sm text-destructive">{opsErrorMessage(retry.error)}</p> : null}
    </div>
  );
}
