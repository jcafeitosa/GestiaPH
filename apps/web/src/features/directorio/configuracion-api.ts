import { ApiError, apiGet, apiPost } from "@/api/client";
import { directorioConfiguracionEs } from "@/locales/es-CO/directorio-configuracion";

// M67 / ADR-030 S3: space_node routes. Writes are admin_ph only; see apps/api/src/modules/spatial.
export type TypologyId = "T1" | "T2" | "T3";

export type SpaceNode = {
  id: string;
  copropertyId: string;
  parentId: string | null;
  kind: string;
  code: string;
  name: string;
  depth: number;
  sort: number;
  createdAt: string;
  updatedAt: string;
};

export type TemplateInput = {
  typology: TypologyId;
  floors?: number;
  towers?: number;
  blocks?: number;
};

export const spaceNodesQueryKey = (copropertyId: string) => ["space-nodes", copropertyId] as const;

/** Server-computed checks of the directorio configuration. sectorRepresentatives waits for its migration (CTO queue). */
export type ConfigurationValidation = {
  unitNodes: { status: "ok" | "fail"; total: number; withoutNode: number };
  sectorRepresentatives: { status: "pending_migration" };
};

export const configurationValidationQueryKey = (copropertyId: string) =>
  ["space-nodes-validation", copropertyId] as const;

export async function fetchConfigurationValidation(): Promise<ConfigurationValidation> {
  const body = await apiGet<{ validation: ConfigurationValidation }>("/v1/space-nodes/validation");
  return body.validation;
}

export async function fetchSpaceNodes(): Promise<SpaceNode[]> {
  const body = await apiGet<{ nodes: SpaceNode[] }>("/v1/space-nodes");
  return body.nodes;
}

export async function applySpaceTemplate(input: TemplateInput): Promise<SpaceNode[]> {
  const body = await apiPost<{ nodes: SpaceNode[] }>("/v1/space-nodes/template", input);
  return body.nodes;
}

export function spaceNodeErrorMessage(error: unknown, fallback: string): string {
  const t = directorioConfiguracionEs.errors;
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 403) return t.forbidden;
  if (error.status === 409) return t.alreadyConfigured;
  if (error.status === 422) return t.invalidParams;
  return fallback;
}
