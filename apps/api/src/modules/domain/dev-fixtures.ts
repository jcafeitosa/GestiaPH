import { sql } from "drizzle-orm";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import type { TenantContext } from "../../tenant/types.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { approvalVote } from "../../db/schema.ts";
import { isUniqueViolation } from "../../db/pg-errors.ts";
import { DEV_NODE_ENVS, env } from "../../env.ts";

// Approval, rendicion and vendor-bid state is in memory until M10 persists it. Outside development/test it is not
// served: the vendor-bid lookup finds nothing, and the approval handlers answer persistenceNotImplementedResponse().
export const DEV_FIXTURES_ENABLED = DEV_NODE_ENVS[env.NODE_ENV] === true;

export function persistenceNotImplementedResponse(): Response {
  return Response.json(
    {
      error: "not_implemented_persistence",
      message: "Esta función aún no está disponible.",
    },
    { status: 501 },
  );
}

export type ApprovalQuorum = "double" | "triple" | "plenary";

export type ApprovalRecord = {
  id: string;
  copropertyId: string;
  title: string;
  amountCop: number | null;
  quorum: ApprovalQuorum;
  votes_required: number;
  votes_cast: number;
  status: "pending" | "approved" | "rejected";
  module_ref: "M36" | "M32" | "M10";
};

export type RendicionPeriod = {
  period: string;
  copropertyId: string;
  status: "draft" | "open" | "closed";
  prestacion_administradora_required: boolean;
};

export type VendorBidSession = {
  token: string;
  copropertyId: string;
  title: string;
  closes_at: string;
};

const approvals: ApprovalRecord[] = [
  {
    id: "appr-001",
    copropertyId: DEV_COPROPERTY_A,
    title: "Pago vigilancia Noviembre 2025",
    amountCop: 18_500_000,
    quorum: "double",
    votes_required: 2,
    votes_cast: 1,
    status: "pending",
    module_ref: "M36",
  },
  {
    id: "appr-002",
    copropertyId: DEV_COPROPERTY_A,
    title: "Aprobación rendición Q3 2025",
    amountCop: null,
    quorum: "plenary",
    votes_required: 5,
    votes_cast: 3,
    status: "pending",
    module_ref: "M32",
  },
];

const rendiciones: RendicionPeriod[] = [
  {
    period: "2025-Q3",
    copropertyId: DEV_COPROPERTY_A,
    status: "open",
    prestacion_administradora_required: true,
  },
];

const vendorBid: VendorBidSession = {
  token: "demo-vendor-bid-token-a",
  copropertyId: DEV_COPROPERTY_A,
  title: "Mantenimiento ascensores 2026",
  closes_at: "2026-01-20T23:59:59.000Z",
};

function scope<T extends { copropertyId: string }>(
  rows: T[],
  copropertyId: string,
): T[] {
  return rows.filter((r) => r.copropertyId === copropertyId);
}

export function listApprovals(copropertyId: string): ApprovalRecord[] {
  return scope(approvals, copropertyId);
}

export function countPendingApprovals(copropertyId: string): number {
  return listApprovals(copropertyId).filter((a) => a.status === "pending")
    .length;
}

export class ApprovalAlreadyVotedError extends Error {}

/** Test seam: `afterVoteInsert` runs right after the vote row is inserted, before the approval status is re-checked. */
export type CastApprovalVoteHooks = { afterVoteInsert?: () => void };

/**
 * Records the voter's single vote in approval_vote (unique per approval and voter), then counts it on the fixture.
 * The approval can close while the insert awaits: if it is no longer pending, the vote row is deleted and the
 * result is null, so the table and votes_cast cannot disagree.
 */
export async function castApprovalVote(
  ctx: TenantContext,
  approvalId: string,
  hooks: CastApprovalVoteHooks = {},
): Promise<ApprovalRecord | null> {
  const row = approvals.find(
    (a) => a.id === approvalId && a.copropertyId === ctx.copropertyId,
  );
  if (!row || row.status !== "pending") return null;
  let voteId: string;
  try {
    const [inserted] = await withTenantContext(ctx, (tx) =>
      tx
        .insert(approvalVote)
        .values({
          copropertyId: ctx.copropertyId,
          approvalId,
          voterUserId: ctx.userId,
        })
        .returning({ id: approvalVote.id }),
    );
    if (!inserted) throw new Error("insert returned no row");
    voteId = inserted.id;
  } catch (err) {
    if (isUniqueViolation(err)) throw new ApprovalAlreadyVotedError();
    throw err;
  }
  hooks.afterVoteInsert?.();
  if (row.status !== "pending") {
    await withTenantContext(ctx, (tx) =>
      tx.execute(sql`select approval_vote_discard(${voteId}::uuid)`),
    );
    return null;
  }
  row.votes_cast += 1;
  if (row.votes_cast >= row.votes_required) row.status = "approved";
  return row;
}

export function getRendicionOpenPeriod(
  copropertyId: string,
): RendicionPeriod | null {
  return (
    rendiciones.find(
      (r) => r.copropertyId === copropertyId && r.status === "open",
    ) ?? null
  );
}

export function prestacionAdministradoraPending(
  copropertyId: string,
): boolean {
  const open = getRendicionOpenPeriod(copropertyId);
  return open?.prestacion_administradora_required === true;
}

export function getVendorBidByToken(
  token: string,
): VendorBidSession | null {
  if (!DEV_FIXTURES_ENABLED) return null;
  return vendorBid.token === token ? vendorBid : null;
}

export function portalTransparenciaNivel(copropertyId: string): string | null {
  if (copropertyId !== DEV_COPROPERTY_A) return null;
  return "estandar";
}

export function resetDomainFixtures(): void {
  approvals.forEach((a) => {
    if (a.id === "appr-001") {
      a.votes_cast = 1;
      a.status = "pending";
    }
    if (a.id === "appr-002") {
      a.votes_cast = 3;
      a.status = "pending";
    }
  });
}
