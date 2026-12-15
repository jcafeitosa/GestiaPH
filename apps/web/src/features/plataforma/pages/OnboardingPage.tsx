import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { onboardingControls } from "../onboarding-access.ts";
import { CHECKLIST_ITEMS, STEP_CODES, cancelRun, fetchRun, markChecklist, markReady, retryStep, startRun, type CancelOutcome, type StepCode, type ChecklistItem } from "../onboarding-api.ts";

const t = plataformaEs.onboarding;

function onboardingErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(t.errorCodes, error.code)) {
    return t.errorCodes[error.code as keyof typeof t.errorCodes];
  }
  return errorMessage(error);
}

/** M62 onboarding: start a run for a provisioning account, retry steps, tick the checklist, mark ready. */
export default function OnboardingPage() {
  const queryClient = useQueryClient();
  const roles = usePlatformRoles();
  const controls = onboardingControls(roles.data ?? []);
  const accountId = useId();
  const runInput = useId();
  const [account, setAccount] = useState("");
  const [runId, setRunId] = useState("");
  const [openRun, setOpenRun] = useState<string | null>(null);
  const [missing, setMissing] = useState<string[]>([]);

  const run = useQuery({
    queryKey: ["platform", "onboarding", openRun],
    queryFn: () => fetchRun(openRun as string),
    enabled: openRun !== null && controls.canRead,
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["platform", "onboarding", openRun] });

  const start = useMutation({
    mutationFn: () => startRun(account.trim(), crypto.randomUUID()),
    onSuccess: (res) => {
      setOpenRun(res.run.id);
      setRunId(res.run.id);
      setAccount("");
    },
  });
  const retry = useMutation({
    mutationFn: (code: StepCode) => retryStep(openRun as string, code, crypto.randomUUID()),
    onSuccess: refresh,
  });
  const check = useMutation({
    mutationFn: (item: ChecklistItem) => markChecklist(openRun as string, item),
    onSuccess: refresh,
  });
  const cancel = useMutation({
    mutationFn: (outcome: CancelOutcome) => cancelRun(openRun as string, outcome),
    onSuccess: refresh,
  });
  const ready = useMutation({
    mutationFn: () => markReady(openRun as string),
    onSuccess: () => {
      setMissing([]);
      refresh();
      void queryClient.invalidateQueries({ queryKey: ["platform", "clients"] });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "checklist_incomplete") {
        const body = error.details as { missing?: { steps?: string[]; checklist?: string[] } } | undefined;
        setMissing([...(body?.missing?.steps ?? []), ...(body?.missing?.checklist ?? [])]);
      }
    },
  });

  const data = run.data;
  const doneChecklist = new Set((data?.checklist ?? []).map((c) => c.item_code));
  const isRunning = data?.run.status === "running";

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      {controls.canOperate ? (
      <form
        className="flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          start.mutate();
        }}
      >
        <label htmlFor={accountId} className="flex-1 text-sm">{t.start.account}
          <Input id={accountId} value={account} onChange={(e) => setAccount(e.target.value)} required />
        </label>
        <Button type="submit" disabled={start.isPending || account.trim() === ""}>
          {start.isPending ? t.start.pending : t.start.submit}
        </Button>
      </form>
      ) : null}
      {controls.canOperate && start.error ? <p role="alert" className="text-sm text-destructive">{onboardingErrorMessage(start.error)}</p> : null}

      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setOpenRun(runId.trim() || null);
        }}
      >
        <label htmlFor={runInput} className="flex-1 text-sm">{t.runId}
          <Input id={runInput} value={runId} onChange={(e) => setRunId(e.target.value)} />
        </label>
        <Button type="submit" variant="outline" disabled={runId.trim() === ""}>{t.load}</Button>
      </form>

      {controls.canRead && run.error ? <p role="alert" className="text-sm text-destructive">{onboardingErrorMessage(run.error)}</p> : null}

      {data ? (
        <section className="flex flex-col gap-6">
          <div className="rounded-lg border">
            <h2 className="border-b p-3 font-medium">{t.steps.caption}</h2>
            <ul className="divide-y">
              {STEP_CODES.map((code) => {
                const step = data.steps.find((s) => s.step_code === code);
                return (
                  <li key={code} className="flex flex-wrap items-center justify-between gap-2 p-3">
                    <span>{t.stepLabels[code]}</span>
                    <span className="text-sm text-muted-foreground">
                      {step ? t.stepStatus[step.status] : "—"}
                      {step?.last_error_code ? ` · ${t.steps.error}: ${step.last_error_code}` : ""}
                    </span>
                    {controls.canOperate && step && step.status !== "done" && isRunning ? (
                      <Button size="sm" variant="outline" disabled={retry.isPending} onClick={() => retry.mutate(code)}>
                        {t.steps.retry}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-lg border">
            <h2 className="border-b p-3 font-medium">{t.checklist.caption}</h2>
            <ul className="divide-y">
              {CHECKLIST_ITEMS.map((item) => (
                <li key={item} className="flex items-center justify-between gap-2 p-3">
                  <span>{t.checklist.items[item]}</span>
                  {doneChecklist.has(item) ? (
                    <span className="text-sm text-muted-foreground">✓</span>
                  ) : controls.canOperate && isRunning ? (
                    <Button size="sm" variant="outline" disabled={check.isPending} onClick={() => check.mutate(item)}>
                      {t.checklist.mark}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          {!isRunning && data ? (
            <p role="status" className="text-sm">{t.runStatus[data.run.status]}</p>
          ) : controls.canOperate ? (
            <div className="flex flex-col gap-2">
              <Button className="self-start" disabled={ready.isPending} onClick={() => ready.mutate()}>
                {ready.isPending ? t.ready.pending : t.ready.submit}
              </Button>
              {missing.length > 0 ? (
                <p role="alert" className="text-sm text-destructive">{t.ready.missing} {missing.join(", ")}</p>
              ) : null}
              {ready.error && !missing.length ? <p role="alert" className="text-sm text-destructive">{onboardingErrorMessage(ready.error)}</p> : null}
              <div className="flex gap-2">
                <Button variant="outline" className="self-start" disabled={cancel.isPending} onClick={() => cancel.mutate("cancelled")}>
                  {cancel.isPending ? t.cancel.pending : t.cancel.submit}
                </Button>
                <Button variant="outline" className="self-start" disabled={cancel.isPending} onClick={() => cancel.mutate("failed")}>
                  {t.cancel.failed}
                </Button>
              </div>
              {cancel.error ? <p role="alert" className="text-sm text-destructive">{onboardingErrorMessage(cancel.error)}</p> : null}
            </div>
          ) : null}
          {controls.canOperate && retry.error ? <p role="alert" className="text-sm text-destructive">{onboardingErrorMessage(retry.error)}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
