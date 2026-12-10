import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { DEV_NODE_ENVS, env } from "../../env.ts";

// Rendicion and vendor-bid state is in memory until M32/M43 persist it. Outside development/test it is not
// served: the vendor-bid lookup finds nothing, and the rendicion handlers answer persistenceNotImplementedResponse().
// Approvals (M36) are in Postgres: see governance/store.ts.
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
