// M67 / ADR-029 S1: pure rules for the copropiedad spatial tree. No I/O: the API and the RLS-backed
// store call these before writing a space_node row. Kinds and depth mirror the SQL checks in
// migration 0034_space_node.sql; change both together.

export const SPACE_NODE_MAX_DEPTH = 6;

export type SpaceNodeKind =
  | "etapa"
  | "agrupacion"
  | "torre"
  | "bloque"
  | "manzana"
  | "sector"
  | "piso"
  | "nivel"
  | "zona";

export const ROOT = "copropiedad" as const;
type Parent = SpaceNodeKind | typeof ROOT;

// Which kinds may sit directly under each parent. Leaves (zona) have no children.
const ALLOWED_CHILDREN: Record<Parent, readonly SpaceNodeKind[]> = {
  copropiedad: ["etapa", "agrupacion", "torre", "bloque", "manzana", "sector", "zona"],
  etapa: ["agrupacion", "torre", "bloque", "manzana", "sector", "zona"],
  agrupacion: ["torre", "bloque", "manzana", "sector", "zona"],
  torre: ["piso", "nivel", "zona"],
  bloque: ["piso", "nivel", "zona"],
  manzana: ["nivel", "zona"],
  sector: ["torre", "bloque", "manzana", "nivel", "zona"],
  piso: ["zona"],
  nivel: ["zona"],
  zona: [],
};

export type NodeCheck =
  | { ok: true; depth: number }
  | { ok: false; reason: "kind_not_allowed" | "depth_exceeded" | "code_invalid" | "name_invalid" };

export function validateNodeInsert(input: {
  parentKind: Parent;
  parentDepth: number; // 0 when parent is the copropiedad root
  kind: SpaceNodeKind;
  code: string;
  name: string;
}): NodeCheck {
  if (!ALLOWED_CHILDREN[input.parentKind].includes(input.kind)) {
    return { ok: false, reason: "kind_not_allowed" };
  }
  const depth = input.parentDepth + 1;
  if (depth > SPACE_NODE_MAX_DEPTH) return { ok: false, reason: "depth_exceeded" };
  const code = input.code.trim();
  if (code.length < 1 || code.length > 40) return { ok: false, reason: "code_invalid" };
  const name = input.name.trim();
  if (name.length < 1 || name.length > 200) return { ok: false, reason: "name_invalid" };
  return { ok: true, depth };
}

// --- Typology templates (S1: T1, T2, T3 only; see M67 section 5) --------------------------------

export type TypologyId = "T1" | "T2" | "T3";

export type PlanNode = {
  key: string; // local key for parent references inside the plan
  parentKey: string | null; // null = child of the copropiedad root
  kind: SpaceNodeKind;
  code: string;
  name: string;
  depth: number;
};

// Builds the node plan for a template. Units (apartamento, casa, lote) are not nodes here; they are
// attached to the nodes this plan creates (piso for T1/T2, manzana for T3).
export function buildTemplatePlan(
  typology: TypologyId,
  params: { floors?: number; towers?: number; blocks?: number },
): PlanNode[] {
  if (typology === "T1") {
    const floors = clampInt(params.floors ?? 1, 1, 60);
    const plan: PlanNode[] = [{ key: "torre-1", parentKey: null, kind: "torre", code: "T1", name: "Torre 1", depth: 1 }];
    for (let f = 1; f <= floors; f++) {
      plan.push({ key: `piso-${f}`, parentKey: "torre-1", kind: "piso", code: String(f), name: `Piso ${f}`, depth: 2 });
    }
    return plan;
  }
  if (typology === "T2") {
    const towers = clampInt(params.towers ?? 2, 2, 40);
    const floors = clampInt(params.floors ?? 1, 1, 60);
    const plan: PlanNode[] = [];
    for (let t = 1; t <= towers; t++) {
      const towerKey = `torre-${t}`;
      plan.push({ key: towerKey, parentKey: null, kind: "torre", code: `T${t}`, name: `Torre ${t}`, depth: 1 });
      for (let f = 1; f <= floors; f++) {
        plan.push({ key: `${towerKey}-piso-${f}`, parentKey: towerKey, kind: "piso", code: String(f), name: `Piso ${f}`, depth: 2 });
      }
    }
    return plan;
  }
  // T3: conjunto de casas. Manzanas group the houses; each casa unit is attached to a manzana.
  const blocks = clampInt(params.blocks ?? 1, 1, 200);
  const plan: PlanNode[] = [];
  for (let m = 1; m <= blocks; m++) {
    const code = indexLetter(m);
    plan.push({ key: `manzana-${code}`, parentKey: null, kind: "manzana", code, name: `Manzana ${code}`, depth: 1 });
  }
  return plan;
}

// Sibling codes must be unique under the same parent (mirrors space_node_sibling_code_unique).
export function hasDuplicateSiblingCodes(plan: PlanNode[]): boolean {
  const seen = new Set<string>();
  for (const n of plan) {
    const id = `${n.parentKey ?? ROOT}|${n.code.trim().toLowerCase()}`;
    if (seen.has(id)) return true;
    seen.add(id);
  }
  return false;
}

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

// A, B, ..., Z, AA, AB, ... for manzanas.
function indexLetter(n: number): string {
  let s = "";
  let x = n;
  while (x > 0) {
    const r = (x - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}
