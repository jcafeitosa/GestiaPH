import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import type { AssetCategory, AssetStatus, ChangeableStatus } from "./rules.ts";

// Response shapes of apps/api/src/modules/patrimonio (views in service.ts, wrappers in packages/contracts/src/patrimonio.ts).
export type AssetValue = {
  label: "referencial";
  valueRefMinor: number | null;
  acquisitionValueMinor: number | null;
  usefulLifeMonths: number | null;
  currencyCode: string | null;
};

export type Asset = {
  id: string;
  assetCode: string;
  name: string;
  category: AssetCategory;
  locationZone: string;
  installDate: string | null;
  warrantyUntil: string | null;
  status: AssetStatus;
  responsibleStaffId: string | null;
  vendorId: string | null;
  statusChangedAt: string;
  decommissionedAt: string | null;
  decommissionReason: string | null;
  decommissionCouncilApprovalId: string | null;
  createdAt: string;
  updatedAt: string;
  value?: AssetValue;
};

export type AssetSummary = {
  id: string;
  assetCode: string;
  name: string;
  status: AssetStatus;
  warrantyUntil: string | null;
  statusChangedAt: string;
};

export type ActivityEntry = {
  id: string;
  changeType: "create" | "status" | "location" | "responsible" | "value" | "record" | "decommission";
  fieldName: string | null;
  fromValue: string | null;
  toValue: string | null;
  actorUserId: string;
  createdAt: string;
};

export type WorkLink = { id: string; workTaskId: string; title: string; status: string; priority: string; dueAt: string | null; linkedAt: string };
export type DocumentLink = { id: string; documentAssetId: string; linkedAt: string };

export type Alerts = { warranty: AssetSummary[]; recurringMaintenance: AssetSummary[]; outOfService: AssetSummary[] };

export type SummaryReport = {
  generatedAt: string;
  byStatus: Record<AssetStatus, number>;
  byCategory: Record<string, number>;
  outOfServiceCount: number;
  valueReferential: { currencyCode: string; assetCount: number; totalValueRefMinor: number; label: "referencial" }[];
};

export type InventoryExport = {
  fileName: "patrimonio-inventario.csv";
  contentType: "text/csv";
  count: number;
  includesValue: boolean;
  csv: string;
};

export type AssetWriteBody = {
  asset_code?: string;
  name?: string;
  category?: AssetCategory;
  location_zone?: string;
  install_date?: string | null;
  warranty_until?: string | null;
  acquisition_value_minor?: number | null;
  useful_life_months?: number | null;
  value_ref_minor?: number | null;
  responsible_staff_id?: string | null;
  vendor_id?: string | null;
  status?: ChangeableStatus;
};

const PAGE_LIMIT = 100;

export function patrimonioKey(copropertyId: string | null, ...parts: readonly (string | null)[]) {
  return ["patrimonio", copropertyId, ...parts] as const;
}

export function usePatrimonioCopropertyId() {
  return useActiveCopropertyId();
}

/** Idempotency-Key value, 32 hex characters (the API accepts 8 to 128). getRandomValues works without a secure context. */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- reads ---------------------------------------------------------------------------------------------------------------

export function useAssets(filters: { category: AssetCategory | null; enabled?: boolean }) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "assets", filters.category),
    queryFn: () => {
      const query = new URLSearchParams({ limit: String(PAGE_LIMIT) });
      if (filters.category) query.set("category", filters.category);
      return apiGet<{ items: Asset[]; total: number }>(`/v1/patrimonio/assets?${query.toString()}`);
    },
    enabled: copropertyId !== null && filters.enabled !== false,
    retry: shouldRetryQuery,
  });
}

export function useAsset(id: string) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "asset", id),
    queryFn: () => apiGet<{ asset: Asset }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}`).then((r) => r.asset),
    enabled: copropertyId !== null,
    retry: shouldRetryQuery,
  });
}

export function useActivity(id: string, enabled: boolean) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "activity", id),
    queryFn: () => apiGet<{ items: ActivityEntry[]; total: number }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}/activity`),
    enabled: enabled && copropertyId !== null,
    retry: shouldRetryQuery,
  });
}

export function useWorkLinks(id: string) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "work", id),
    queryFn: () => apiGet<{ items: WorkLink[]; total: number }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}/work-orders`),
    enabled: copropertyId !== null,
    retry: shouldRetryQuery,
  });
}

export function useDocumentLinks(id: string) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "documents", id),
    queryFn: () => apiGet<{ items: DocumentLink[]; total: number }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}/documents`),
    enabled: copropertyId !== null,
    retry: shouldRetryQuery,
  });
}

export function useAlerts(enabled: boolean) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "alerts"),
    queryFn: () => apiGet<Alerts>("/v1/patrimonio/alerts"),
    enabled: copropertyId !== null && enabled,
    retry: shouldRetryQuery,
  });
}

export function useSummaryReport(enabled: boolean) {
  const copropertyId = usePatrimonioCopropertyId();
  return useQuery({
    queryKey: patrimonioKey(copropertyId, "report"),
    queryFn: () => apiGet<SummaryReport>("/v1/patrimonio/reports/summary"),
    enabled: copropertyId !== null && enabled,
    retry: shouldRetryQuery,
  });
}

export function fetchInventoryExport(): Promise<InventoryExport> {
  return apiGet<InventoryExport>("/v1/patrimonio/export/inventory.csv");
}

// ---- writes --------------------------------------------------------------------------------------------------------------

/** Invalidates every patrimonio read for the active coproperty after a write. */
export function useInvalidatePatrimonio() {
  const queryClient = useQueryClient();
  const copropertyId = usePatrimonioCopropertyId();
  return () => queryClient.invalidateQueries({ queryKey: patrimonioKey(copropertyId) });
}

export function useCreateAsset() {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (input: { body: AssetWriteBody; idempotencyKey: string }) =>
      apiPost<{ asset: Asset }>("/v1/patrimonio/assets", input.body, { headers: { "Idempotency-Key": input.idempotencyKey } }),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateAsset(id: string) {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (body: AssetWriteBody) => apiPatch<{ asset: Asset }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}`, body),
    onSuccess: () => invalidate(),
  });
}

export function useDecommissionAsset(id: string) {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (body: { reason: string; council_approval_id?: string }) =>
      apiPost<{ asset: Asset }>(`/v1/patrimonio/assets/${encodeURIComponent(id)}/decommission`, body),
    onSuccess: () => invalidate(),
  });
}

export function useLinkWork(id: string) {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (input: { work_task_id: string; idempotencyKey: string }) =>
      apiPost<{ link: WorkLink }>(
        `/v1/patrimonio/assets/${encodeURIComponent(id)}/work-orders`,
        { work_task_id: input.work_task_id },
        { headers: { "Idempotency-Key": input.idempotencyKey } },
      ),
    onSuccess: () => invalidate(),
  });
}

export function useLinkDocument(id: string) {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (input: { document_asset_id: string; idempotencyKey: string }) =>
      apiPost<{ link: DocumentLink }>(
        `/v1/patrimonio/assets/${encodeURIComponent(id)}/documents`,
        { document_asset_id: input.document_asset_id },
        { headers: { "Idempotency-Key": input.idempotencyKey } },
      ),
    onSuccess: () => invalidate(),
  });
}

export function useUnlinkDocument(id: string) {
  const invalidate = useInvalidatePatrimonio();
  return useMutation({
    mutationFn: (linkId: string) =>
      apiDelete<{ link: { id: string; documentAssetId: string; unlinkedAt: string } }>(
        `/v1/patrimonio/assets/${encodeURIComponent(id)}/documents/${encodeURIComponent(linkId)}`,
      ),
    onSuccess: () => invalidate(),
  });
}
