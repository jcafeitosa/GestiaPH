// RF-149 (#421): intake of real personal data (visitor registration, staff_members creation) stays
// blocked until the legal opinion lands. The gate is fail-closed and double-keyed in production:
// the deployment flag (REAL_PERSONAL_DATA_ENABLED=1) AND the per-coproperty switch
// (coproperties.real_personal_data_enabled, default false, so a new tenant starts blocked).
// Development/test keeps working with synthetic data; an explicit "0" blocks even there.
import { eq } from "drizzle-orm";
import { env } from "../env.ts";
import { coproperties } from "../db/schema.ts";
import { withTenantContext } from "../tenant/rls.ts";
import type { TenantContext } from "../tenant/types.ts";

export const PERSONAL_DATA_INTAKE_DISABLED = {
  error: "personal_data_intake_disabled",
  message: "El registro de datos personales no está habilitado en este conjunto.",
} as const;

export type PersonalDataIntakeMode = "blocked" | "synthetic" | "real";

export type PersonalDataIntakeInput = {
  /** Raw REAL_PERSONAL_DATA_ENABLED value: "1" enables, "0" disables, anything else is unset. */
  rawFlag?: string | null;
  nodeEnv: string;
  /** coproperties.real_personal_data_enabled for the tenant (false when no row/value). */
  tenantRealEnabled: boolean;
};

/**
 * Pure classification. `synthetic` (development/test) may register minimised synthetic data — visitor
 * document and photo are not collected there. `real` (production) requires both keys. Everything else
 * blocks, including unrecognised flag values and unknown environments.
 */
export function classifyPersonalDataIntake(input: PersonalDataIntakeInput): PersonalDataIntakeMode {
  const raw = input.rawFlag?.trim() ?? "";
  if (raw === "0") return "blocked";
  if (input.nodeEnv === "development" || input.nodeEnv === "test") return "synthetic";
  if (input.nodeEnv === "production" && raw === "1" && input.tenantRealEnabled) return "real";
  return "blocked";
}

/** The 503 both gated routes answer while intake is blocked, or null when they may run. */
export function personalDataIntakeResponse(mode: PersonalDataIntakeMode): Response | null {
  return mode === "blocked" ? Response.json(PERSONAL_DATA_INTAKE_DISABLED, { status: 503 }) : null;
}

/** Injectable seams (opening-gate pattern): production reads the real tenant switch from Postgres. */
export type PersonalDataIntakeDeps = {
  rawFlag?: string;
  nodeEnv?: string;
  loadTenantRealEnabled?: (ctx: TenantContext) => Promise<boolean>;
};

async function loadTenantRealEnabledFromDb(ctx: TenantContext): Promise<boolean> {
  return withTenantContext(ctx, async (tx) => {
    const [row] = await tx
      .select({ enabled: coproperties.realPersonalDataEnabled })
      .from(coproperties)
      .where(eq(coproperties.id, ctx.copropertyId))
      .limit(1);
    return row?.enabled ?? false;
  });
}

/**
 * Resolves the mode for a tenant request. The tenant switch is read only in production with the env
 * opt-in set, so development/test requests never pay a query for the gate; a failed read blocks.
 */
export async function resolvePersonalDataIntakeMode(
  ctx: TenantContext,
  deps: PersonalDataIntakeDeps = {},
): Promise<PersonalDataIntakeMode> {
  const rawFlag = deps.rawFlag ?? env.REAL_PERSONAL_DATA_ENABLED;
  const nodeEnv = deps.nodeEnv ?? env.NODE_ENV;
  let tenantRealEnabled = false;
  if (nodeEnv === "production" && rawFlag.trim() === "1") {
    try {
      tenantRealEnabled = await (deps.loadTenantRealEnabled ?? loadTenantRealEnabledFromDb)(ctx);
    } catch {
      return "blocked";
    }
  }
  return classifyPersonalDataIntake({ rawFlag, nodeEnv, tenantRealEnabled });
}
