import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FilePlus2 } from "lucide-react";
import { DataTable, type DataColumn, type DataFilter } from "@/components/app/DataTable.tsx";
import { PageHeader } from "@/components/app/PageHeader.tsx";
import { StateMessage } from "@/components/app/StateMessage.tsx";
import { StatusBadge } from "@/components/app/StatusBadge.tsx";
import { useActiveMembership } from "@/auth/session.ts";
import { formatDateOnly } from "@/lib/format.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import { Button } from "@/ui/button.tsx";
import { Skeleton } from "@/ui/skeleton.tsx";
import { openClaim, segurosErrorMessage, useClaims, useInvalidateSeguros, usePolicies, type InsuranceClaim } from "../api.ts";
import { NewClaimDialog } from "../components/ClaimDialogs.tsx";
import { CLAIM_STATUSES, canReadClaims, canWriteInsurance, claimStatusTone } from "../rules.ts";

const t = segurosEs.claimsList;

const statusFilter: DataFilter<InsuranceClaim> = {
  label: t.table.filterLabel,
  options: CLAIM_STATUSES.map((value) => ({ value, label: segurosEs.claimStatuses[value] })),
  getValue: (row) => row.insurerStatus,
};

const columns: DataColumn<InsuranceClaim>[] = [
  { id: "occurred", header: t.table.occurred, cell: (row) => formatDateOnly(row.occurredOn), sortValue: (row) => row.occurredOn },
  {
    id: "description",
    header: t.table.description,
    cell: (row) => <span className="line-clamp-2 max-w-md">{row.description}</span>,
  },
  {
    id: "status",
    header: t.table.status,
    cell: (row) => <StatusBadge tone={claimStatusTone(row.insurerStatus)}>{segurosEs.claimStatuses[row.insurerStatus]}</StatusBadge>,
    sortValue: (row) => row.insurerStatus,
  },
  {
    id: "claimed",
    header: t.table.claimed,
    cell: (row) => <span className="tabular-nums">{segurosEs.format.cop(row.amountClaimedMinor)}</span>,
    sortValue: (row) => row.amountClaimedMinor,
  },
  {
    id: "paid",
    header: t.table.paid,
    cell: (row) => <span className="tabular-nums">{row.amountPaidMinor === null ? segurosEs.common.none : segurosEs.format.cop(row.amountPaidMinor)}</span>,
    sortValue: (row) => row.amountPaidMinor ?? 0,
  },
  { id: "radicado", header: t.table.radicado, cell: (row) => row.insurerClaimNumber ?? segurosEs.common.notAvailable },
];

export default function SiniestrosPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { active, isPending: membershipsPending, isError: membershipsError } = useActiveMembership();
  const roles = active?.roles ?? [];
  const canWrite = canWriteInsurance(roles);
  const policyFilter = params.get("policy");
  const [createOpen, setCreateOpen] = useState(false);
  const claims = useClaims(policyFilter);
  const policies = usePolicies();
  const invalidate = useInvalidateSeguros();

  if (membershipsPending) return <Skeleton className="h-64 w-full" />;
  if (membershipsError || (active !== null && !canReadClaims(roles))) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t.title} description={t.description} />
        <StateMessage variant="error" message={membershipsError ? segurosEs.common.loadError : segurosEs.common.forbidden} />
      </div>
    );
  }

  const rows = claims.data?.pages.flatMap((page) => page.items) ?? [];
  const policyList = policies.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        description={t.description}
        actions={
          canWrite ? (
            <Button type="button" className="min-h-11 sm:min-h-8" onClick={() => setCreateOpen(true)}>
              <FilePlus2 aria-hidden />
              {t.newClaim}
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-3 sm:max-w-md">
        <label className="grid gap-1 text-sm">
          <span className="text-muted-foreground">{t.policyFilter}</span>
          <select
            value={policyFilter ?? ""}
            onChange={(e) => {
              const next = new URLSearchParams(params);
              if (e.target.value) next.set("policy", e.target.value);
              else next.delete("policy");
              setParams(next);
            }}
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          >
            <option value="">{t.allPolicies}</option>
            {policyList.map((p) => (
              <option key={p.id} value={p.id}>
                {p.insurerName} · {p.policyNumber}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="min-w-0">
        <DataTable
          caption={t.table.caption}
          columns={columns}
          rows={rows}
          getRowId={(row) => row.id}
          getSearchText={(row) => `${row.description} ${row.insurerClaimNumber ?? ""}`}
          filter={statusFilter}
          isLoading={claims.isPending}
          isError={claims.isError}
          onRetry={() => claims.refetch()}
          emptyMessage={t.table.empty}
          onRowClick={(row) => navigate(`/seguros/siniestros/${row.id}`)}
          columnToggle
        />
        {claims.hasNextPage && (
          <div className="pt-4 text-center">
            <Button type="button" variant="outline" className="min-h-11 sm:min-h-8" disabled={claims.isFetchingNextPage} onClick={() => claims.fetchNextPage()}>
              {segurosEs.common.loadMore}
            </Button>
          </div>
        )}
      </div>

      {canWrite && (
        <NewClaimDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          policies={policyList}
          defaultPolicyId={policyFilter ?? undefined}
          onSubmit={async (body, idempotencyKey) => {
            const { claim } = await openClaim(body, idempotencyKey);
            setCreateOpen(false);
            await invalidate();
            navigate(`/seguros/siniestros/${claim.id}`);
          }}
        />
      )}
      {claims.isError && !claims.data && <StateMessage variant="error" message={segurosErrorMessage(claims.error)} />}
    </div>
  );
}
