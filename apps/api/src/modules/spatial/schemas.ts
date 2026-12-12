// M67 / ADR-030 S3: zod schemas of the space_node routes, used by the OpenAPI catalog.
import { z } from "zod";
import { SPACE_NODE_KINDS } from "../../db/schema.ts";

export const spaceNodeSchema = z.object({
  id: z.string().uuid(),
  copropertyId: z.string().uuid(),
  parentId: z.string().uuid().nullable(),
  kind: z.enum(SPACE_NODE_KINDS),
  code: z.string(),
  name: z.string(),
  depth: z.number().int(),
  sort: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const spaceNodesListSchema = z.object({ nodes: z.array(spaceNodeSchema) });
export const spaceNodeCreatedSchema = z.object({ node: spaceNodeSchema });
export const configurationValidationSchema = z.object({
  validation: z.object({
    unitNodes: z.object({
      status: z.enum(["ok", "fail"]),
      total: z.number().int(),
      withoutNode: z.number().int(),
    }),
    sectorRepresentatives: z.object({ status: z.literal("pending_migration") }),
  }),
});

export const createSpaceNodeBodySchema = z.object({
  parent_id: z.string().uuid().nullable().optional(),
  kind: z.enum(SPACE_NODE_KINDS),
  code: z.string().min(1).max(200),
  name: z.string().min(1).max(200),
  sort: z.number().int().min(0).max(10_000).optional(),
});

export const applyTemplateBodySchema = z.object({
  typology: z.enum(["T1", "T2", "T3"]),
  floors: z.number().int().min(1).max(60).optional(),
  towers: z.number().int().min(1).max(60).optional(),
  blocks: z.number().int().min(1).max(60).optional(),
});
