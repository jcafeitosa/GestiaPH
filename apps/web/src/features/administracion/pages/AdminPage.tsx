import { type FormEvent, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, FileText, ShieldAlert } from "lucide-react";
import { Plus } from "lucide-react";
import { ApiError, errorMessage } from "@/api/client.ts";
import { useActiveMembership } from "@/auth/session.ts";
import { type DataColumn, DataTable } from "@/components/app/DataTable.tsx";
import { FormField } from "@/components/app/FormField.tsx";
import { KpiCard, KpiGrid } from "@/components/app/Kpi.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { SectionTabs } from "@/components/app/SectionTabs.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { SubmitButton } from "@/components/app/SubmitButton.tsx";
import type { Role } from "@/features/types.ts";
import { statusTone } from "@/lib/status-tones.ts";
import { cn } from "@/lib/utils.ts";
import { esCO } from "@/locales/es-CO.ts";
import { administracionEs } from "@/locales/es-CO/administracion.ts";
import { Alert, AlertDescription } from "@/ui/alert.tsx";
import { Button, buttonVariants } from "@/ui/button.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/ui/card.tsx";
import { Input } from "@/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import {
  type Pqrs,
  type PqrsStatus,
  type SacTicket,
  useCreatePqrs,
  usePqrsList,
  useSacTickets,
} from "../api.ts";
import { administracionSections } from "../sections.ts";

// Mirror the roles enforced by apps/api/src/modules/operations/handlers.ts.
const PQRS_READ_ROLES: readonly Role[] = ["admin_ph", "staff", "presidente_consejo", "consejero"];
const SAC_READ_ROLES: readonly Role[] = ["admin_ph", "director", "staff"];
const PQRS_CREATE_ROLES: readonly Role[] = ["admin_ph", "residente", "copropietario"];

const PQRS_STATUSES: readonly PqrsStatus[] = ["open", "in_progress", "closed"];
const SAC_STATUSES: readonly SacTicket["status"][] = ["open", "escalated"];
const DEFAULT_PQRS_TYPE = "PQRS-PET";
const MIN_SUBJECT_LENGTH = 3;

/** Panel views, in render order. The role decides which are offered. */
type AdminDashboardTab = "resumen" | "pqrs" | "sac";

/** Anchor of the radicación form, so a quick action can scroll to it inside the same tab. */
const CREATE_FORM_ID = "admin-pqrs-create-form";

const page = administracionEs.page;
const kpi = administracionEs.kpi;
const pqrs = administracionEs.pqrs;
const sac = administracionEs.sac;
const pqrsTypes = administracionEs.pqrsTypes as Record<string, string>;

function hasAnyRole(roles: readonly Role[] | undefined, allowed: readonly Role[]): boolean {
  return roles?.some((role) => allowed.includes(role)) ?? false;
}

function failureKind(error: unknown): "forbidden" | "notAvailable" | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (error.status === 403) return "forbidden";
  if (error.status === 501) return "notAvailable";
  return undefined;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(iso));
}

function kpiValue(query: { data: unknown; isError: boolean }, count: number | undefined): ReactNode {
  if (count !== undefined) return count;
  return query.isError ? "—" : <Skeleton className="h-7 w-10" />;
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function PqrsKpis() {
  const query = usePqrsList();
  const items = query.data?.items;
  const count = (status: PqrsStatus) =>
    items?.filter((item) => item.status === status).length;

  return (
    <>
      <KpiCard label={kpi.pqrsOpen} value={kpiValue(query, count("open"))} icon={FileText} />
      <KpiCard
        label={kpi.pqrsInProgress}
        value={kpiValue(query, count("in_progress"))}
        icon={Clock}
      />
      <KpiCard label={kpi.pqrsClosed} value={kpiValue(query, count("closed"))} icon={CheckCircle2} />
    </>
  );
}

function SacKpi() {
  const query = useSacTickets();
  const items = query.data?.items;
  const escalated = items?.filter((item) => item.status === "escalated").length;

  return (
    <KpiCard
      label={kpi.sacEscalated}
      value={kpiValue(query, escalated)}
      icon={ShieldAlert}
    />
  );
}

const pqrsColumns: DataColumn<Pqrs>[] = [
  {
    id: "radicado",
    header: pqrs.columns.radicado,
    cell: (row) => <span className="tabular-nums">{row.radicado_number}</span>,
  },
  { id: "subject", header: pqrs.columns.subject, cell: (row) => row.subject },
  {
    id: "type",
    header: pqrs.columns.type,
    cell: (row) => pqrsTypes[row.type_code] ?? row.type_code,
  },
  {
    id: "status",
    header: pqrs.columns.status,
    cell: (row) => (
      <StatusBadge tone={statusTone(row.status)}>{esCO.labels.pqrsStatus[row.status]}</StatusBadge>
    ),
  },
  { id: "routedTo", header: pqrs.columns.routedTo, cell: (row) => row.routed_to },
  {
    id: "createdAt",
    header: pqrs.columns.createdAt,
    cell: (row) => formatDate(row.created_at),
  },
  {
    id: "action",
    header: pqrs.columns.action,
    cell: (row) => (
      <Link
        to={`/admin/pqrs/${encodeURIComponent(row.id)}`}
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")}
      >
        {pqrs.open}
      </Link>
    ),
  },
];

const sacColumns: DataColumn<SacTicket>[] = [
  { id: "subject", header: sac.columns.subject, cell: (row) => row.subject },
  { id: "tier", header: sac.columns.tier, cell: () => sac.tier },
  {
    id: "status",
    header: sac.columns.status,
    cell: (row) => (
      <StatusBadge tone={statusTone(row.status)}>{esCO.labels.sacStatus[row.status]}</StatusBadge>
    ),
  },
];

function PqrsSection() {
  const query = usePqrsList();
  const failure = failureKind(query.error);

  if (failure === "forbidden") {
    return (
      <SectionCard title={pqrs.title} description={pqrs.description}>
        <StateMessage variant="error" message={pqrs.forbidden} />
      </SectionCard>
    );
  }
  if (failure === "notAvailable") {
    return (
      <SectionCard title={pqrs.title} description={pqrs.description}>
        <Alert role="status">
          <AlertDescription>{pqrs.notAvailable}</AlertDescription>
        </Alert>
      </SectionCard>
    );
  }

  return (
    <DataTable
      title={pqrs.title}
      description={pqrs.description}
      caption={pqrs.caption}
      columns={pqrsColumns}
      rows={query.data?.items}
      getRowId={(row) => row.id}
      getSearchText={(row) => `${row.radicado_number} ${row.subject}`}
      filter={{
        label: pqrs.filterLabel,
        options: PQRS_STATUSES.map((value) => ({ value, label: esCO.labels.pqrsStatus[value] })),
        getValue: (row) => row.status,
      }}
      isLoading={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      emptyMessage={pqrs.emptyMessage}
    />
  );
}

function SacSection() {
  const query = useSacTickets();
  const failure = failureKind(query.error);

  if (failure === "forbidden") {
    return (
      <SectionCard title={sac.title} description={sac.description}>
        <StateMessage variant="error" message={sac.forbidden} />
      </SectionCard>
    );
  }
  if (failure === "notAvailable") {
    return (
      <SectionCard title={sac.title} description={sac.description}>
        <Alert role="status">
          <AlertDescription>{sac.notAvailable}</AlertDescription>
        </Alert>
      </SectionCard>
    );
  }

  return (
    <DataTable
      title={sac.title}
      description={sac.description}
      caption={sac.caption}
      columns={sacColumns}
      rows={query.data?.items}
      getRowId={(row) => row.id}
      getSearchText={(row) => row.subject}
      filter={{
        label: sac.filterLabel,
        options: SAC_STATUSES.map((value) => ({ value, label: esCO.labels.sacStatus[value] })),
        getValue: (row) => row.status,
      }}
      isLoading={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      emptyMessage={sac.emptyMessage}
    />
  );
}

function CreatePqrsCard() {
  const form = pqrs.form;
  const create = useCreatePqrs();
  const [subject, setSubject] = useState("");
  const [typeCode, setTypeCode] = useState(DEFAULT_PQRS_TYPE);
  const [subjectError, setSubjectError] = useState<string>();

  const createError = create.error
    ? create.error instanceof ApiError && create.error.status === 403
      ? pqrs.forbidden
      : errorMessage(create.error)
    : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = subject.trim();
    if (trimmed.length < MIN_SUBJECT_LENGTH) {
      setSubjectError(form.subjectTooShort);
      return;
    }
    setSubjectError(undefined);
    create.mutate({ subject: trimmed, type_code: typeCode }, { onSuccess: () => setSubject("") });
  }

  return (
    <SectionCard title={form.title} description={form.description}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <FormField id="pqrs-subject" label={form.subject} hint={form.subjectHint} error={subjectError}>
          {(control) => (
            <Input
              {...control}
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
            />
          )}
        </FormField>

        <FormField id="pqrs-type" label={form.type}>
          {(control) => (
            <Select value={typeCode} onValueChange={setTypeCode}>
              <SelectTrigger {...control} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(pqrsTypes).map(([code, label]) => (
                  <SelectItem key={code} value={code}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>

        {createError && <StateMessage variant="error" message={createError} />}
        {create.data && (
          <p className="text-sm text-status-success">
            {form.created(create.data.pqrs.radicado_number)}
          </p>
        )}

        <SubmitButton
          pending={create.isPending}
          done={create.isSuccess}
          pendingLabel={form.pending}
          doneLabel={create.data ? form.created(create.data.pqrs.radicado_number) : form.done}
          className="min-h-11 w-full sm:w-auto"
        >
          {form.submit}
        </SubmitButton>
      </form>
    </SectionCard>
  );
}

export default function AdminPage() {
  const membership = useActiveMembership();
  const roles = membership.active?.roles;
  const canReadPqrs = hasAnyRole(roles, PQRS_READ_ROLES);
  const canReadSac = hasAnyRole(roles, SAC_READ_ROLES);
  const canCreatePqrs = hasAnyRole(roles, PQRS_CREATE_ROLES);
  const hasContent = canReadPqrs || canReadSac || canCreatePqrs;

  // Tabs follow what the role may see, so the first available tab is always the default.
  const tabs = [
    canReadPqrs && "resumen",
    canReadPqrs && "pqrs",
    canReadSac && "sac",
  ].filter((tab): tab is AdminDashboardTab => tab !== false);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={page.title} description={page.description} />
      <SectionTabs label={administracionEs.sections.label} items={[...administracionSections]} />

      {membership.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : !hasContent ? (
        <StateMessage variant="empty" message={administracionEs.common.noPermission} />
      ) : (
        <>
          {(canReadPqrs || canReadSac) && (
            <DashboardGrid>
              <DashboardItem span={3}>{canReadPqrs && <PqrsStats />}</DashboardItem>
              <DashboardItem span={3}>{canReadSac && <SacStat />}</DashboardItem>
            </DashboardGrid>
          )}

          {tabs.length > 0 && (
            <Tabs defaultValue={tabs[0]} className="grid gap-4">
              <TabsList aria-label={dash.tabsLabel}>
                {tabs.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {dash.tabs[tab]}
                  </TabsTrigger>
                ))}
              </TabsList>

              {tabs.includes("resumen") && (
                <TabsContent value="resumen" className="grid gap-4">
                  <QuickActions canCreate={canCreatePqrs} canExport={canReadPqrs} createFormId={CREATE_FORM_ID} />
                  {canReadSac && <SacStatusChart />}
                  <PqrsCharts />
                  {canCreatePqrs && (
                    <div id={CREATE_FORM_ID}>
                      <CreatePqrsCard />
                    </div>
                  )}
                </TabsContent>
              )}

              {tabs.includes("pqrs") && (
                <TabsContent value="pqrs">
                  <PqrsSection />
                </TabsContent>
              )}

              {tabs.includes("sac") && (
                <TabsContent value="sac">
                  <SacSection />
                </TabsContent>
              )}
            </Tabs>
          )}
        </>
      )}
    </div>
  );
}
