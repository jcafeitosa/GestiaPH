import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { salesControls } from "../sales-access.ts";
import { LEAD_SOURCES, LEAD_STAGES, PLAN_CODES, createLead, fetchPipeline, moveLead, winLead, type PipelineLead, type LeadStage } from "../sales-api.ts";

const t = plataformaEs.sales;

function salesErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(t.errorCodes, error.code)) {
    return t.errorCodes[error.code as keyof typeof t.errorCodes];
  }
  return errorMessage(error);
}

/** M61 sales pipeline: counts by stage, masked leads, create a lead, move a stage, win a proposal. */
export default function SalesPage() {
  const queryClient = useQueryClient();
  const ids = { company: useId(), contact: useId(), email: useId(), phone: useId() };
  const [form, setForm] = useState({ company_name: "", contact_name: "", contact_email: "", contact_phone: "", source: "referral" });
  const [notice, setNotice] = useState<string | null>(null);

  const roles = usePlatformRoles();
  const controls = salesControls(roles.data ?? []);
  const pipeline = useQuery({ queryKey: ["platform", "sales", "pipeline"], queryFn: fetchPipeline, enabled: controls.canViewPipeline });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["platform", "sales"] });

  const create = useMutation({
    mutationFn: () =>
      createLead({
        company_name: form.company_name,
        contact_name: form.contact_name,
        contact_email: form.contact_email,
        contact_phone: form.contact_phone || undefined,
        source: form.source as (typeof LEAD_SOURCES)[number],
      }),
    onSuccess: () => {
      setNotice(t.create.done);
      setForm({ company_name: "", contact_name: "", contact_email: "", contact_phone: "", source: "referral" });
      refresh();
    },
  });

  const move = useMutation({
    mutationFn: (input: { id: string; stage: LeadStage }) => moveLead(input.id, input.stage),
    onSuccess: refresh,
  });

  const win = useMutation({
    mutationFn: (input: { id: string; plan: (typeof PLAN_CODES)[number] }) => winLead(input.id, input.plan),
    onSuccess: () => {
      setNotice(t.won.done);
      refresh();
    },
  });

  function submitLead(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    create.mutate();
  }

  const columns: DataColumn<PipelineLead>[] = [
    { id: "company", header: t.leads.company, cell: (row) => row.company_name },
    { id: "contact", header: t.leads.contact, cell: (row) => row.contact_name },
    { id: "email", header: t.leads.email, cell: (row) => <code className="font-mono text-xs">{row.contact_email}</code> },
    { id: "source", header: t.leads.source, cell: (row) => t.sourceLabels[row.source] },
    { id: "country", header: t.leads.country, cell: (row) => row.country_code },
    {
      id: "stage",
      header: t.leads.stage,
      cell: (row) =>
        !controls.canMoveStage ? t.stages[row.stage] : (
        <Select value={row.stage} onValueChange={(stage) => move.mutate({ id: row.id, stage: stage as LeadStage })}>
          <SelectTrigger className="h-8 w-40" aria-label={t.leads.move}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LEAD_STAGES.filter((s) => s !== "won").map((s) => (
              <SelectItem key={s} value={s}>{t.stages[s]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      ),
    },
    {
      id: "win",
      header: "",
      cell: (row) =>
        controls.canWinLead && row.stage === "proposal" ? (
          <div className="flex gap-2">
            {PLAN_CODES.map((plan) => (
              <Button key={plan} size="sm" variant="outline" onClick={() => win.mutate({ id: row.id, plan })}>
                {`${t.leads.win} ${plan === "basic" ? "básico" : "pro"}`}
              </Button>
            ))}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {LEAD_STAGES.map((stage) => (
          <div key={stage} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{t.stages[stage]}</p>
            <p className="text-2xl font-semibold">{pipeline.data?.stages.find((s) => s.stage === stage)?.count ?? 0}</p>
          </div>
        ))}
      </section>

      {controls.canCreateLead ? (
      <form onSubmit={submitLead} className="grid gap-3 rounded-lg border p-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <h2 className="font-medium">{t.create.title}</h2>
          <p className="text-xs text-muted-foreground">{t.create.description}</p>
        </div>
        <label htmlFor={ids.company} className="text-sm">{t.create.company}
          <Input id={ids.company} required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
        </label>
        <label htmlFor={ids.contact} className="text-sm">{t.create.contact}
          <Input id={ids.contact} required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} />
        </label>
        <label htmlFor={ids.email} className="text-sm">{t.create.email}
          <Input id={ids.email} type="email" required value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
        </label>
        <label htmlFor={ids.phone} className="text-sm">{t.create.phone}
          <Input id={ids.phone} value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} />
        </label>
        <div className="flex items-end justify-between gap-3 md:col-span-2">
          <Select value={form.source} onValueChange={(source) => setForm({ ...form, source })}>
            <SelectTrigger className="w-48" aria-label={t.create.source}><SelectValue /></SelectTrigger>
            <SelectContent>
              {LEAD_SOURCES.map((s) => <SelectItem key={s} value={s}>{t.sourceLabels[s]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="submit" disabled={create.isPending}>{create.isPending ? t.create.pending : t.create.submit}</Button>
        </div>
        {create.error ? <p role="alert" className="text-sm text-destructive md:col-span-2">{salesErrorMessage(create.error)}</p> : null}
      </form>
      ) : null}

      {notice ? <p role="status" className="text-sm">{notice}</p> : null}
      {controls.canMoveStage && move.error ? <p role="alert" className="text-sm text-destructive">{salesErrorMessage(move.error)}</p> : null}
      {controls.canWinLead && win.error ? <p role="alert" className="text-sm text-destructive">{salesErrorMessage(win.error)}</p> : null}

      <DataTable
        title={t.leads.caption}
        caption={t.leads.caption}
        columns={columns}
        rows={pipeline.data?.leads}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.company_name} ${row.contact_name}`}
        isLoading={controls.canViewPipeline && pipeline.isPending}
        isError={pipeline.isError}
        onRetry={() => void pipeline.refetch()}
        emptyMessage={t.leads.empty}
        pageSize={20}
      />
    </div>
  );
}
