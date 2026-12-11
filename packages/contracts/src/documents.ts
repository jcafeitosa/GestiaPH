import { z } from "zod";

// M16 document repository (apps/api/src/modules/documents). Enum values mirror DOCUMENT_CATEGORIES, DOCUMENT_STATUSES and
// DOCUMENT_MIME_TYPES in the API. Responses are the views the service returns, not the table rows.

export const documentCategorySchema = z.enum(["GOV", "REG", "LEG", "FIN", "PRV", "INS", "SST"]);

export const documentStatusSchema = z.enum(["draft", "in_review", "approved", "published", "superseded", "archived"]);

export const documentMimeTypeSchema = z.enum([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
]);

export const documentFolderSchema = z.object({
  id: z.string(),
  category: documentCategorySchema,
  name: z.string(),
});

export const documentVersionSchema = z.object({
  id: z.string(),
  versionNo: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  sizeBytes: z.number().int().positive(),
  mimeType: documentMimeTypeSchema,
  fileName: z.string().nullable(),
  createdAt: z.string(),
  supersededAt: z.string().nullable(),
});

export const documentAssetSchema = z.object({
  id: z.string(),
  folderId: z.string(),
  category: documentCategorySchema,
  title: z.string(),
  status: documentStatusSchema,
  currentVersion: documentVersionSchema.nullable(),
  approvalId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const documentPublicationSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  versionId: z.string(),
  publishedAt: z.string(),
});

export const documentDownloadGrantSchema = z.object({
  url: z.string().describe("Single-use signed URL, valid for about two minutes."),
  expiresAt: z.string(),
  versionId: z.string(),
  sha256: z.string(),
  mimeType: documentMimeTypeSchema,
});

export const documentAccessLogEntrySchema = z.object({
  id: z.string(),
  assetId: z.string(),
  versionId: z.string().nullable(),
  actorUserId: z.string(),
  action: z.string(),
  createdAt: z.string(),
});

/** Multipart form of POST /v1/documents/assets and POST /v1/documents/assets/:id/versions. Max 25 MiB per file. */
export const documentUploadFormSchema = z.object({
  file: z.string().meta({ format: "binary", description: "PDF, PNG, JPEG, DOCX or XLSX. Must not be empty." }),
  sha256: z.string().regex(/^[0-9a-fA-F]{64}$/).describe("Hex SHA-256 of the file bytes. The server recomputes it and rejects a mismatch."),
  category: documentCategorySchema.describe("Required on asset creation. Versions inherit the asset category."),
  title: z.string().min(1).max(200).describe("Required on asset creation. Whitespace is collapsed."),
  mime_type: documentMimeTypeSchema.optional().describe("Optional. Falls back to the file type, then to the extension."),
  size_bytes: z.string().regex(/^\d+$/).optional().describe("Optional. When sent it must equal the file size."),
});

export const documentApproveBodySchema = z.object({
  envelope_id: z.string().min(1).max(64).describe("Approval envelope id from the governance flow."),
});

export const documentPublishBodySchema = z.object({
  version_id: z.string().uuid().describe("Version to publish. Must belong to the asset."),
});

/** Paging shared by the list and access-log routes. */
export const documentPagingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

export const documentAssetsQuerySchema = documentPagingQuerySchema.extend({
  category: documentCategorySchema.optional(),
});

export const documentFoldersListSchema = z.object({
  items: z.array(documentFolderSchema),
});

export const documentAssetsListSchema = z.object({
  items: z.array(documentAssetSchema),
  total: z.number().int().nonnegative(),
});

export const documentAssetResponseSchema = z.object({
  asset: documentAssetSchema,
});

export const documentVersionResponseSchema = z.object({
  version: documentVersionSchema,
});

export const documentPublicationResponseSchema = z.object({
  publication: documentPublicationSchema,
});

export const documentDownloadResponseSchema = z.object({
  download: documentDownloadGrantSchema,
});

export const documentAccessLogListSchema = z.object({
  items: z.array(documentAccessLogEntrySchema),
  total: z.number().int().nonnegative(),
});
