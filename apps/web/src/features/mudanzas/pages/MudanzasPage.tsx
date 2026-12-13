import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { formatDateTime } from "@/lib/format.ts";
import { mudanzasEs as t } from "@/locales/es-CO/mudanzas.ts";
import { Alert, AlertDescription } from "@/ui/alert";
import { Button } from "@/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/ui/card";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import {
  approveMoveRequest,
  cancelMoveRequest,
  createMoveRequest,
  fetchHeldUnits,
  fetchMovePolicy,
  fetchMoveRequests,
  moveCapabilities,
  mudanzasKeys,
  putMovePolicy,
  rejectMoveRequest,
  type MovePolicy,
  type MoveRequestRecord,
} from "../api.ts";
import { canCancel, canDecide, localInputToIso, sortMoveRequests, windowValid } from "../logic.ts";

const selectClass = "border-input bg-background h-9 rounded-md border px-2 text-sm";

function RequestCard({ item, caps }: { item: MoveRequestRecord; caps: ReturnType<typeof moveCapabilities> }) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [reason, setReason] = useState("");
  const [gateToken, setGateToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const invalidate = () => queryClient.invalidateQueries({ queryKey: mudanzasKeys.requests(copropertyId) });
  const decide = useMutation({
    mutationFn: async (action: "approve" | "reject" | "cancel"): Promise<{ gateToken: string | null }> => {
      if (action === "approve") return { gateToken: (await approveMoveRequest(item.id)).gate_token };
      if (action === "reject") await rejectMoveRequest(item.id, reason.trim());
      else await cancelMoveRequest(item.id);
      return { gateToken: null };
    },
    onSuccess: (result) => {
      setError(null);
      if (result.gateToken) setGateToken(result.gateToken);
      void invalidate();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          {item.direction === "in" ? t.directionIn : t.directionOut} · {t.status[item.status]}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p>
          {t.window}: {formatDateTime(item.window_start)} – {formatDateTime(item.window_end)}
        </p>
        <p>
          {t.company}: {item.company_name}
          {item.has_vehicle ? ` · ${t.vehicle}` : ""}
        </p>
        {item.decision_reason ? (
          <p>
            {t.reason}: {item.decision_reason}
          </p>
        ) : null}
        {gateToken ? (
          <Alert>
            <AlertDescription>
              {t.gateTokenTitle}: <strong>{gateToken}</strong>
            </AlertDescription>
          </Alert>
        ) : null}
        {error ? <StateMessage variant="error" message={error} /> : null}
        <div className="flex flex-wrap items-end gap-2">
          {caps.canDecide && canDecide(item.status) ? (
            <>
              <Button disabled={decide.isPending} onClick={() => decide.mutate("approve")}>
                {t.approve}
              </Button>
              <div className="flex flex-col gap-1">
                <Label htmlFor={`reject-${item.id}`}>{t.rejectReasonLabel}</Label>
                <Input id={`reject-${item.id}`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              </div>
              <Button variant="outline" disabled={decide.isPending || reason.trim() === ""} onClick={() => decide.mutate("reject")}>
                {t.reject}
              </Button>
            </>
          ) : null}
          {canCancel(item.status) && (caps.canDecide || caps.canRequest) ? (
            <Button variant="outline" disabled={decide.isPending} onClick={() => decide.mutate("cancel")}>
              {t.cancel}
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function CreateForm() {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const units = useQuery({ queryKey: mudanzasKeys.units(copropertyId), queryFn: fetchHeldUnits });
  const [unitId, setUnitId] = useState("");
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [company, setCompany] = useState("");
  const [plate, setPlate] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () =>
      createMoveRequest({
        unitId: unitId || (units.data?.[0]?.unit_id ?? ""),
        direction,
        windowStart: localInputToIso(start) ?? "",
        windowEnd: localInputToIso(end) ?? "",
        companyName: company.trim(),
        vehiclePlate: plate,
      }),
    onSuccess: () => {
      setError(null);
      setNotice(t.created);
      void queryClient.invalidateQueries({ queryKey: mudanzasKeys.requests(copropertyId) });
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  if (units.isPending) return <p className="text-sm">…</p>;
  if (!units.data || units.data.length === 0)
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t.createTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t.noUnits}</p>
        </CardContent>
      </Card>
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.createTitle}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-unit">{t.unitLabel}</Label>
              <select id="move-unit" className={selectClass} value={unitId || units.data[0].unit_id} onChange={(e) => setUnitId(e.target.value)}>
                {units.data.map((u) => (
                  <option key={u.unit_id} value={u.unit_id}>
                    {u.unit_code}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-direction">{t.directionLabel}</Label>
              <select id="move-direction" className={selectClass} value={direction} onChange={(e) => setDirection(e.target.value as "in" | "out")}>
                <option value="in">{t.directionIn}</option>
                <option value="out">{t.directionOut}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-start">{t.startLabel}</Label>
              <Input id="move-start" type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-end">{t.endLabel}</Label>
              <Input id="move-end" type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-company">{t.companyLabel}</Label>
              <Input id="move-company" required maxLength={120} value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="move-plate">{t.plateLabel}</Label>
              <Input id="move-plate" maxLength={12} value={plate} onChange={(e) => setPlate(e.target.value)} />
            </div>
          </div>
          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : null}
          {error ? <StateMessage variant="error" message={error} /> : null}
          <Button type="submit" disabled={create.isPending || !windowValid(start, end) || company.trim() === ""} className="self-start">
            {create.isPending ? t.creating : t.create}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PolicyCard({ policy, canWrite }: { policy: MovePolicy; canWrite: boolean }) {
  const queryClient = useQueryClient();
  const copropertyId = useActiveCopropertyId();
  const [maxPerDay, setMaxPerDay] = useState(policy.max_moves_per_day?.toString() ?? "");
  const [leadDays, setLeadDays] = useState(policy.lead_time_days?.toString() ?? "");
  const [allowedStart, setAllowedStart] = useState(policy.allowed_start ?? "");
  const [allowedEnd, setAllowedEnd] = useState(policy.allowed_end ?? "");
  const [blackout, setBlackout] = useState(policy.blackout_dates.join(", "));
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () =>
      putMovePolicy({
        maxMovesPerDay: maxPerDay.trim() === "" ? null : Number(maxPerDay),
        leadTimeDays: leadDays.trim() === "" ? null : Number(leadDays),
        allowedStart: allowedStart || null,
        allowedEnd: allowedEnd || null,
        blackoutDates: blackout.split(",").map((d) => d.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      setError(null);
      setNotice(t.policySaved);
      void queryClient.invalidateQueries({ queryKey: mudanzasKeys.policy(copropertyId) });
    },
    onError: (err) => setError(errorMessage(err)),
  });
  const summary = [
    `${t.maxPerDay}: ${policy.max_moves_per_day ?? t.unlimited}`,
    `${t.leadDays}: ${policy.lead_time_days ?? t.unlimited}`,
    `${t.allowedHours}: ${policy.allowed_start && policy.allowed_end ? `${policy.allowed_start}–${policy.allowed_end}` : t.unlimited}`,
    `${t.blackout}: ${policy.blackout_dates.length ? policy.blackout_dates.join(", ") : "—"}`,
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.policyTitle}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        {summary.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {canWrite ? (
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="policy-max">{t.maxPerDay}</Label>
              <Input id="policy-max" type="number" min={1} max={1000} value={maxPerDay} onChange={(e) => setMaxPerDay(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="policy-lead">{t.leadDays}</Label>
              <Input id="policy-lead" type="number" min={0} max={365} value={leadDays} onChange={(e) => setLeadDays(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="policy-start">{t.allowedHours} ({t.startLabel})</Label>
              <Input id="policy-start" type="time" value={allowedStart} onChange={(e) => setAllowedStart(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="policy-end">{t.allowedHours} ({t.endLabel})</Label>
              <Input id="policy-end" type="time" value={allowedEnd} onChange={(e) => setAllowedEnd(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Label htmlFor="policy-blackout">{t.blackout} (AAAA-MM-DD, …)</Label>
              <Input id="policy-blackout" value={blackout} onChange={(e) => setBlackout(e.target.value)} />
            </div>
            {notice ? (
              <Alert>
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            ) : null}
            {error ? <StateMessage variant="error" message={error} /> : null}
            <Button type="submit" disabled={save.isPending} className="self-start">
              {t.savePolicy}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default function MudanzasPage() {
  const copropertyId = useActiveCopropertyId();
  const membership = useActiveMembership();
  const caps = moveCapabilities(membership.active?.roles ?? []);
  const requests = useQuery({
    queryKey: mudanzasKeys.requests(copropertyId),
    queryFn: fetchMoveRequests,
    enabled: copropertyId !== null && (caps.canRequest || caps.canDecide),
  });
  const policy = useQuery({
    queryKey: mudanzasKeys.policy(copropertyId),
    queryFn: fetchMovePolicy,
    enabled: copropertyId !== null && caps.canReadPolicy,
  });
  const forbidden = requests.error instanceof ApiError && requests.error.status === 403;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />
      {caps.canRequest ? <CreateForm /> : null}
      {policy.data ? <PolicyCard policy={policy.data} canWrite={caps.canWritePolicy} /> : null}
      {forbidden ? (
        <StateMessage variant="error" message={t.forbidden} />
      ) : requests.isError ? (
        <StateMessage variant="error" message={errorMessage(requests.error)} />
      ) : requests.isPending && (caps.canRequest || caps.canDecide) ? (
        <p className="text-sm">…</p>
      ) : requests.data && requests.data.length > 0 ? (
        sortMoveRequests(requests.data).map((item) => <RequestCard key={item.id} item={item} caps={caps} />)
      ) : caps.canRequest || caps.canDecide ? (
        <p className="text-sm text-muted-foreground">{t.empty}</p>
      ) : null}
    </div>
  );
}
