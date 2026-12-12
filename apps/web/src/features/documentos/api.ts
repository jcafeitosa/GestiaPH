import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPostForm, shouldRetryQuery } from "@/api/client.ts";
import { useActiveCopropertyId } from "@/auth/active-coproperty.ts";
import type { DocumentCategory, DocumentStatus } from "./rules.ts";

// Response shapes of apps/api/src/modules/documents (service.ts AssetView, VersionView, AccessLogEntry, DownloadGrant).
export type DocumentFolder = { id: string; category: DocumentCategory; name: string };

export type DocumentVersion = {
  id: string;
  versionNo: number;
  sha256: string;
  sizeBytes: number;
  mimeType: string;
  fileName: string | null;
  createdAt: string;
  supersededAt: string | null;
};

export type DocumentAsset = {
  id: string;
  folderId: string;
  category: DocumentCategory;
  title: string;
  status: DocumentStatus;
  currentVersion: DocumentVersion | null;
  approvalId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DocumentAccessEntry = {
  id: string;
  assetId: string;
  versionId: string | null;
  actorUserId: string;
  action: string;
  createdAt: string;
};

export type DocumentDownload = {
  url: string;
  expiresAt: string;
  versionId: string;
  sha256: string;
  mimeType: string;
};

export type DocumentPublication = { id: string; assetId: string; versionId: string; publishedAt: string };

const PAGE_LIMIT = 100;

/** Thrown when the browser has no SubtleCrypto (non-secure origin such as plain http on a LAN address). */
export class HashUnavailableError extends Error {}

export function documentosKey(copropertyId: string | null, ...parts: readonly (string | null)[]) {
  return ["documentos", copropertyId, ...parts] as const;
}

export function useDocumentosCopropertyId() {
  return useActiveCopropertyId();
}

// ---- reads ---------------------------------------------------------------------------------------------------------------------

export function fetchFolders(): Promise<DocumentFolder[]> {
  return apiGet<{ items: DocumentFolder[] }>("/v1/documents/folders").then((r) => r.items);
}

export function fetchAssets(category: DocumentCategory | null): Promise<{ items: DocumentAsset[]; total: number }> {
  const query = new URLSearchParams({ limit: String(PAGE_LIMIT) });
  if (category) query.set("category", category);
  return apiGet<{ items: DocumentAsset[]; total: number }>(`/v1/documents/assets?${query.toString()}`);
}

export function fetchAsset(id: string): Promise<DocumentAsset> {
  return apiGet<{ asset: DocumentAsset }>(`/v1/documents/assets/${encodeURIComponent(id)}`).then((r) => r.asset);
}

export function fetchAccessLog(id: string): Promise<{ items: DocumentAccessEntry[]; total: number }> {
  return apiGet<{ items: DocumentAccessEntry[]; total: number }>(
    `/v1/documents/assets/${encodeURIComponent(id)}/access-log?limit=${PAGE_LIMIT}`,
  );
}

/** Asks for a short-lived signed URL. Each call writes a download row in the access log (RN-11). */
export function requestDownload(id: string): Promise<DocumentDownload> {
  return apiGet<{ download: DocumentDownload }>(`/v1/documents/assets/${encodeURIComponent(id)}/download`).then((r) => r.download);
}

/** Requests a signed URL and starts the browser download. The API answers the URL as an attachment. */
export async function startDownload(id: string): Promise<void> {
  const grant = await requestDownload(id);
  const link = document.createElement("a");
  link.href = grant.url;
  link.rel = "noopener";
  link.download = "";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// ---- hashing and idempotency ---------------------------------------------------------------------------------------------------

/** SHA-256 of the file bytes, lowercase hex. Runs in the browser with crypto.subtle. */
export async function sha256Hex(file: Blob): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new HashUnavailableError();
  const digest = await subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Idempotency-Key value, 32 hex characters (the API accepts 8 to 128). getRandomValues works without a secure context. */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---- writes ----------------------------------------------------------------------------------------------------------------------

export type CreateAssetInput = {
  file: File;
  sha256: string;
  category: DocumentCategory;
  title: string;
  idempotencyKey: string;
};

/** POST /v1/documents/assets with the fields the API reads: file, sha256, category, title. */
export function createAsset(input: CreateAssetInput): Promise<{ asset: DocumentAsset }> {
  const form = new FormData();
  form.append("file", input.file, input.file.name);
  form.append("sha256", input.sha256);
  form.append("category", input.category);
  form.append("title", input.title);
  return apiPostForm<{ asset: DocumentAsset }>("/v1/documents/assets", form, { "Idempotency-Key": input.idempotencyKey });
}

export type AddVersionInput = { assetId: string; file: File; sha256: string; idempotencyKey: string };

export function addVersion(input: AddVersionInput): Promise<{ version: DocumentVersion }> {
  const form = new FormData();
  form.append("file", input.file, input.file.name);
  form.append("sha256", input.sha256);
  return apiPostForm<{ version: DocumentVersion }>(
    `/v1/documents/assets/${encodeURIComponent(input.assetId)}/versions`,
    form,
    { "Idempotency-Key": input.idempotencyKey },
  );
}

function transition(id: string, step: "submit-review" | "return-draft" | "archive"): Promise<{ asset: DocumentAsset }> {
  return apiPost<{ asset: DocumentAsset }>(`/v1/documents/assets/${encodeURIComponent(id)}/${step}`);
}

export const submitForReview = (id: string) => transition(id, "submit-review");
export const returnToDraft = (id: string) => transition(id, "return-draft");
export const archiveAsset = (id: string) => transition(id, "archive");

/** `approvalId` is the M36 approval that reached quorum. The API field is `envelope_id`. */
export function approveAsset(id: string, approvalId: string): Promise<{ asset: DocumentAsset }> {
  return apiPost<{ asset: DocumentAsset }>(`/v1/documents/assets/${encodeURIComponent(id)}/approve`, { envelope_id: approvalId });
}

export function publishAsset(id: string, versionId: string): Promise<{ publication: DocumentPublication }> {
  return apiPost<{ publication: DocumentPublication }>(`/v1/documents/assets/${encodeURIComponent(id)}/publish`, { version_id: versionId });
}

// ---- hooks -----------------------------------------------------------------------------------------------------------------------

export function useFolders() {
  const copropertyId = useDocumentosCopropertyId();
  return useQuery({
    queryKey: documentosKey(copropertyId, "folders"),
    queryFn: fetchFolders,
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useAssets(category: DocumentCategory | null) {
  const copropertyId = useDocumentosCopropertyId();
  return useQuery({
    queryKey: documentosKey(copropertyId, "assets", category ?? "all"),
    queryFn: () => fetchAssets(category),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useAsset(id: string) {
  const copropertyId = useDocumentosCopropertyId();
  return useQuery({
    queryKey: documentosKey(copropertyId, "asset", id),
    queryFn: () => fetchAsset(id),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null && id.length > 0,
  });
}

/** Published assets for residents. Server-side filtering already limits residents to published resident categories. */
export function useResidentAssets() {
  const copropertyId = useDocumentosCopropertyId();
  return useQuery({
    queryKey: documentosKey(copropertyId, "resident-assets"),
    queryFn: () => fetchAssets(null),
    retry: shouldRetryQuery,
    enabled: copropertyId !== null,
  });
}

export function useAccessLog(id: string, enabled: boolean) {
  const copropertyId = useDocumentosCopropertyId();
  return useQuery({
    queryKey: documentosKey(copropertyId, "access-log", id),
    queryFn: () => fetchAccessLog(id),
    retry: shouldRetryQuery,
    enabled: enabled && copropertyId !== null && id.length > 0,
  });
}

/** Refreshes every documents query of the active coproperty after a write. */
export function useInvalidateDocumentos() {
  const queryClient = useQueryClient();
  const copropertyId = useDocumentosCopropertyId();
  return () => queryClient.invalidateQueries({ queryKey: documentosKey(copropertyId) });
}

export function useAssetMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const invalidate = useInvalidateDocumentos();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => invalidate(),
  });
}
