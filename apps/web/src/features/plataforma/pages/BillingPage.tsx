import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { usePlatformRoles } from "@/auth/session.ts";
import { DataTable, type DataColumn } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import { Button } from "@/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Textarea } from "@/ui/textarea";
import { creditInvoice, fetchInvoices, fetchMrr, issueInvoice, type Invoice } from "../billing-api.ts";
import { billingCapabilities } from "../billing-access.ts";
import { formatCopCents } from "../billing-money.ts";

const t = plataformaEs.billing;
const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const REASON_MIN = 10;
const REASON_MAX = 500;
const dateFormat = new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" });

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function billingErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && Object.hasOwn(t.errorCodes, error.code)) {
    return t.errorCodes[error.code as keyof typeof t.errorCodes];
  }
  return errorMessage(error);
}

/** M60 billing: MRR, invoices for a period, issue an invoice, and one full credit note per invoice. */
export default function BillingPage() {
  const queryClient = useQueryClient();
  const periodId = useId();
  const accountId = useId();
  const reasonId = useId();
  const [period, setPeriod] = useState(currentPeriod());
  const [account, setAccount] = useState("");
  const [issueNotice, setIssueNotice] = useState<string | null>(null);
  const [creditFor, setCreditFor] = useState<Invoice | null>(null);
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const periodValid = PERIOD_RE.test(period);
  const roles = usePlatformRoles();
  const caps = billingCapabilities(roles.data ?? []);

  const invoices = useQuery({
    queryKey: ["platform", "billing", "invoices", period],
    queryFn: () => fetchInvoices(periodValid ? period : ""),
    enabled: periodValid && caps.canReadInvoices,
  });
  const mrr = useQuery({
    queryKey: ["platform", "billing", "mrr", period],
    queryFn: () => fetchMrr(period),
    enabled: periodValid && caps.canReadMrr,
  });

  const issue = useMutation({
    mutationFn: () => issueInvoice(account.trim(), period, crypto.randomUUID()),
    onSuccess: (res) => {
      setIssueNotice(res.replayed ? t.issue.replayed : t.issue.done);
      setAccount("");
      void queryClient.invalidateQueries({ queryKey: ["platform", "billing"] });
    },
  });

  const credit = useMutation({
    mutationFn: (invoice: Invoice) => creditInvoice(invoice.id, reason.trim(), crypto.randomUUID()),
    onSuccess: () => {
      setCreditFor(null);
      setReason("");
      setAttempted(false);
      void queryClient.invalidateQueries({ queryKey: ["platform", "billing"] });
    },
  });

  const reasonLength = reason.trim().length;
  const reasonError = attempted && reasonLength < REASON_MIN ? t.credit.reasonTooShort : undefined;

  const baseColumns: DataColumn<Invoice>[] = [
    { id: "number", header: t.invoices.number, cell: (row) => <code className="font-mono text-xs">{row.number}</code> },
    { id: "account", header: t.invoices.account, cell: (row) => <code className="font-mono text-xs break-all">{row.account_id}</code> },
    { id: "plan", header: t.invoices.plan, cell: (row) => row.plan_code },
    { id: "country", header: t.invoices.country, cell: (row) => row.country_code },
    { id: "total", header: t.invoices.total, cell: (row) => formatCopCents(row.total_cents) },
    { id: "issued", header: t.invoices.issued, cell: (row) => dateFormat.format(new Date(row.issued_at)) },
  ];
  const creditColumn: DataColumn<Invoice> = {
    id: "credit",
    header: "",
    cell: (row) => (
      <Button variant="outline" size="sm" onClick={() => { setReason(""); setAttempted(false); setCreditFor(row); }}>
        {t.invoices.credit}
      </Button>
    ),
  };
  const columns: DataColumn<Invoice>[] = caps.canCredit ? [...baseColumns, creditColumn] : baseColumns;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} description={t.description} />

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-lg border p-4">
          <label htmlFor={periodId} className="text-sm font-medium">{t.period}</label>
          <Input id={periodId} value={period} onChange={(e) => setPeriod(e.target.value)} aria-invalid={!periodValid || undefined} />
          <p className="mt-1 text-xs text-muted-foreground">{periodValid ? t.periodHint : t.invalidPeriod}</p>
        </div>
        {caps.canReadMrr ? (
          <div className="rounded-lg border p-4 md:col-span-2">
            <p className="text-sm text-muted-foreground">{t.mrr}</p>
            <p className="text-2xl font-semibold">{mrr.data ? formatCopCents(mrr.data.net_cents) : "—"}</p>
            <p className="text-xs text-muted-foreground">{t.mrrHint(period)}</p>
          </div>
        ) : null}
      </section>

      {caps.canIssue ? (
      <form
        className="flex flex-col gap-2 rounded-lg border p-4 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          setIssueNotice(null);
          issue.mutate();
        }}
      >
        <div className="flex-1">
          <h2 className="font-medium">{t.issue.title}</h2>
          <p className="text-xs text-muted-foreground">{t.issue.description}</p>
          <label htmlFor={accountId} className="mt-2 block text-sm">{t.issue.account}</label>
          <Input id={accountId} value={account} onChange={(e) => setAccount(e.target.value)} required />
        </div>
        <Button type="submit" disabled={issue.isPending || !periodValid || account.trim() === ""}>
          {issue.isPending ? t.issue.pending : t.issue.submit}
        </Button>
      </form>
      ) : null}
      {caps.canIssue && issueNotice ? <p role="status" className="text-sm">{issueNotice}</p> : null}
      {caps.canIssue && issue.error ? <p role="alert" className="text-sm text-destructive">{billingErrorMessage(issue.error)}</p> : null}

      <DataTable
        title={t.invoices.caption}
        caption={t.invoices.caption}
        columns={columns}
        rows={periodValid ? invoices.data : []}
        getRowId={(row) => row.id}
        getSearchText={(row) => `${row.number} ${row.account_id}`}
        isLoading={caps.canReadInvoices && invoices.isPending && periodValid}
        isError={invoices.isError}
        onRetry={() => void invoices.refetch()}
        emptyMessage={t.invoices.empty}
        pageSize={20}
      />

      {caps.canCredit ? (
      <Dialog open={creditFor !== null} onOpenChange={(open) => { if (!open) setCreditFor(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t.credit.title}</DialogTitle>
            <DialogDescription>{creditFor ? creditFor.number : ""}</DialogDescription>
          </DialogHeader>
          <label htmlFor={reasonId} className="text-sm font-medium">{t.credit.reason}</label>
          <Textarea id={reasonId} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={REASON_MAX} />
          <p className="text-xs text-muted-foreground">{reasonError ?? t.credit.reasonHint} · {reasonLength}/{REASON_MAX}</p>
          {credit.error ? <p role="alert" className="text-sm text-destructive">{billingErrorMessage(credit.error)}</p> : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreditFor(null)} disabled={credit.isPending}>{t.credit.cancel}</Button>
            <Button
              variant="destructive"
              disabled={credit.isPending}
              onClick={() => {
                setAttempted(true);
                if (!creditFor || reasonLength < REASON_MIN || reasonLength > REASON_MAX) return;
                credit.mutate(creditFor);
              }}
            >
              {credit.isPending ? t.credit.pending : t.credit.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      ) : null}
    </div>
  );
}
