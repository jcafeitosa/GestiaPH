import { useMutation, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPatch, apiPost, apiPostJson, apiPut, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import { segurosEs } from "@/locales/es-CO/seguros.ts";
import type { ClaimDocumentKind, ClaimStatus, PayeeKind, PolicyState } from "./rules.ts";

// Response shapes of apps/api/src/modules/insurance (contracts: packages/contracts/src/insurance.ts).
export type InsurancePolicy = {
  id: string;
  insurerName: string;
  policyNumber: string;
  policyKind: string;
  coverageSummary: string | null;
  startDate: string;
  endDate: string;
  premiumMinor: number;
  deductibleMinor: number;
  currencyCode: string;
  status: "vigente" | "renovada" | "cancelada";
  state: PolicyState;
  daysToEnd: number;
  renewedFromPolicyId: string | null;
  cancelledOn: string | null;
  createdAt: string;
};

export type InsurancePolicyDetail = InsurancePolicy & {
  assetIds: string[];
  alerts: { thresholdDays: number; sentAt: string }[];
};

export type InsuranceClaim = {
  id: string;
  policyId: string;
  incidentId: string | null;
  assetId: string | null;
  insurerClaimNumber: string | null;
  occurredOn: string;
  description: string;
  insurerStatus: ClaimStatus;
  amountClaimedMinor: number;
  amountPaidMinor: number | null;
  payeeKind: PayeeKind | null;
  payeeRef: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InsuranceClaimDetail = InsuranceClaim & {
  documents: { id: string; documentAssetId: string; kind: ClaimDocumentKind }[];
  payments: { id: string; amountMinor: number; cumulativeMinor: number; createdAt: string }[];
};

export type InsuranceRiskItem = {
  id: string;
  area: string;
  riskDescription: string;
  probability: number;
  impact: number;
  score: number;
  mitigationPlan: string;
  reviewDueOn: string;
  ownerUserId: string;
  updatedAt: string;
};

export type PolicyInput = {
  insurer_name: string;
  policy_number: string;
  policy_kind: string;
  coverage_summary?: string | null;
  start_date: string;
  end_date: string;
  premium_minor: number;
  deductible_minor: number;
};

export type RiskInput = {
  area: string;
  risk_description: string;
  probability: number;
  impact: number;
  mitigation_plan: string;
  review_due_on: string;
  owner_user_id: string;
};

export type ClaimInput = {
  policy_id: string;
  incident_id?: string | null;
  asset_id?: string | null;
  insurer_claim_number?: string | null;
  occurred_on: string;
  description: string;
  amount_claimed_minor: number;
};

const PAGE_LIMIT = 50;

export function segurosKey(copropertyId: string | null, ...parts: readonly (string | null)[]) {
  return ["seguros", copropertyId, ...parts] as const;
}

export function useSegurosCopropertyId() {
  return useActiveCopropertyId();
}

/** The API answers one problem key per error. Unknown keys fall back to the generic message (server text is never shown). */
export function segurosErrorMessage(err: unknown): string {
  if (err instanceof ApiError && err.code && err.code in segurosEs.errors) return segurosEs.errors[err.code]!;
  return segurosEs.common.genericError;
}

/** Fresh Idempotency-Key per dialog open (8 to 128 characters on the API). */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- reads ---------------------------------------------------------------------------------------------------------------------

export function fetchPolicies(cursor: string | null) {
  const query = new URLSearchParams({ limit: String(PAGE_LIMIT) });
  if (cursor) query.set("cursor", cursor);
  return apiGet<{ items: InsurancePolicy[]; nextCursor: string | null }>(`/v1/insurance/policies?${query.toString()}`);
}

export function fetchPolicy(id: string) {
  return apiGet<{ policy: InsurancePolicyDetail }>(`/v1/insurance/policies/${encodeURIComponent(id)}`).then((r) => r.policy);
}

export function fetchClaims(policyId: string | null, cursor: string | null) {
  const query = new URLSearchParams({ limit: String(PAGE_LIMIT) });
  if (policyId) query.set("policy_id", policyId);
  if (cursor) query.set("cursor", cursor);
  return apiGet<{ items: InsuranceClaim[]; nextCursor: string | null }>(`/v1/insurance/claims?${query.toString()}`);
}

export function fetchClaim(id: string) {
  return apiGet<{ claim: InsuranceClaimDetail }>(`/v1/insurance/claims/${encodeURIComponent(id)}`).then((r) => r.claim);
}

export function fetchRiskItems(cursor: string | null) {
  const query = new URLSearchParams({ limit: String(PAGE_LIMIT) });
  if (cursor) query.set("cursor", cursor);
  return apiGet<{ items: InsuranceRiskItem[]; nextCursor: string | null }>(`/v1/insurance/risk-matrix-items?${query.toString()}`);
}

// ---- writes (policies) ---------------------------------------------------------------------------------------------------------

export function createPolicy(body: PolicyInput, idempotencyKey: string) {
  return apiPostJson<{ policy: InsurancePolicy }>("/v1/insurance/policies", body, { "Idempotency-Key": idempotencyKey });
}

export function renewPolicy(id: string, body: PolicyInput & { council_approval_id: string }, idempotencyKey: string) {
  return apiPostJson<{ policy: InsurancePolicy }>(`/v1/insurance/policies/${encodeURIComponent(id)}/renewals`, body, {
    "Idempotency-Key": idempotencyKey,
  });
}

export function cancelPolicy(id: string, councilApprovalId: string) {
  return apiPost<{ policy: InsurancePolicy }>(`/v1/insurance/policies/${encodeURIComponent(id)}/cancel`, {
    council_approval_id: councilApprovalId,
  });
}

export function linkPolicyAsset(id: string, assetId: string) {
  return apiPost<{ link: { policyId: string; assetId: string } }>(`/v1/insurance/policies/${encodeURIComponent(id)}/assets`, {
    asset_id: assetId,
  });
}

// ---- writes (claims) -----------------------------------------------------------------------------------------------------------

export function openClaim(body: ClaimInput, idempotencyKey: string) {
  return apiPostJson<{ claim: InsuranceClaim }>("/v1/insurance/claims", body, { "Idempotency-Key": idempotencyKey });
}

export function changeClaimStatus(id: string, insurerStatus: ClaimStatus, insurerClaimNumber?: string | null) {
  return apiPatch<{ claim: InsuranceClaim }>(`/v1/insurance/claims/${encodeURIComponent(id)}/status`, {
    insurer_status: insurerStatus,
    ...(insurerClaimNumber !== undefined ? { insurer_claim_number: insurerClaimNumber } : {}),
  });
}

export function changeClaimPayee(id: string, payeeKind: PayeeKind, payeeRef: string | null) {
  return apiPatch<{ claim: InsuranceClaim }>(`/v1/insurance/claims/${encodeURIComponent(id)}/payee`, {
    payee_kind: payeeKind,
    payee_ref: payeeRef,
  });
}

export function recordClaimPayment(id: string, amountMinor: number, idempotencyKey: string) {
  return apiPostJson<{ claim: InsuranceClaim; payment: { id: string; amountMinor: number; cumulativeMinor: number } }>(
    `/v1/insurance/claims/${encodeURIComponent(id)}/payments`,
    { amount_minor: amountMinor },
    { "Idempotency-Key": idempotencyKey },
  );
}

export function attachClaimDocument(id: string, documentAssetId: string, kind: ClaimDocumentKind) {
  return apiPost<{ document: { id: string; documentAssetId: string; kind: ClaimDocumentKind } }>(
    `/v1/insurance/claims/${encodeURIComponent(id)}/documents`,
    { document_asset_id: documentAssetId, kind },
  );
}

// ---- writes (risk matrix) ------------------------------------------------------------------------------------------------------

export function createRiskItem(body: RiskInput) {
  return apiPost<{ item: InsuranceRiskItem }>("/v1/insurance/risk-matrix-items", body);
}

export function updateRiskItem(id: string, body: RiskInput) {
  return apiPut<{ item: InsuranceRiskItem }>(`/v1/insurance/risk-matrix-items/${encodeURIComponent(id)}`, body);
}

// ---- hooks ---------------------------------------------------------------------------------------------------------------------

export function usePolicies() {
  const copropertyId = useSegurosCopropertyId();
  return useInfiniteQuery({
    queryKey: segurosKey(copropertyId, "policies"),
    queryFn: ({ pageParam }) => fetchPolicies(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function usePolicy(id: string) {
  const copropertyId = useSegurosCopropertyId();
  return useQuery({
    queryKey: segurosKey(copropertyId, "policy", id),
    queryFn: () => fetchPolicy(id),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null && id.length > 0,
  });
}

export function useClaims(policyId: string | null) {
  const copropertyId = useSegurosCopropertyId();
  return useInfiniteQuery({
    queryKey: segurosKey(copropertyId, "claims", policyId ?? "all"),
    queryFn: ({ pageParam }) => fetchClaims(policyId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useClaim(id: string) {
  const copropertyId = useSegurosCopropertyId();
  return useQuery({
    queryKey: segurosKey(copropertyId, "claim", id),
    queryFn: () => fetchClaim(id),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null && id.length > 0,
  });
}

export function useRiskItems() {
  const copropertyId = useSegurosCopropertyId();
  return useInfiniteQuery({
    queryKey: segurosKey(copropertyId, "risk"),
    queryFn: ({ pageParam }) => fetchRiskItems(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

/** Refreshes every seguros query of the active coproperty after a write. */
export function useInvalidateSeguros() {
  const queryClient = useQueryClient();
  const copropertyId = useSegurosCopropertyId();
  return () => queryClient.invalidateQueries({ queryKey: segurosKey(copropertyId) });
}

export function useSegurosMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const invalidate = useInvalidateSeguros();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => invalidate(),
  });
}
