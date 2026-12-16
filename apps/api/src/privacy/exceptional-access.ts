// Acesso excepcional auditado (RF-178 / #450). Acesso fora do fluxo normal (ex.: suporte a
// dados M66/push) só ocorre com motivo documentado e gera evento de auditoria cujo payload
// nunca traz PII — apenas ids de operador, escopo, motivo e quem autorizou. Gravado em
// event_store, seguindo o padrão de access.break_glass.read.v1 do SAC L0 (sac-l0.ts).

import { appendEvents, currentStreamVersion } from "../events/event-store.ts";
import { enterTenantContext, type DbTx } from "../tenant/rls.ts";

export const EXCEPTIONAL_ACCESS_READ = "access.exceptional.read.v1";

export interface ExceptionalAccessInput {
  operatorUserId: string;
  copropertyId: string;
  scope: string; // módulo/recurso acessado, ex.: "m66:heatmap" ou "push:contenido"
  reason: string; // motivo documentado
  grantedBy: string; // quem autorizou o acesso excepcional
  countryCode: string;
  managementCompanyId: string;
}

/** Constrói o evento de auditoria. O payload não contém PII. */
export function exceptionalAccessEvent(input: ExceptionalAccessInput, now: () => Date) {
  return {
    type: EXCEPTIONAL_ACCESS_READ,
    payload: {
      operator_user_id: input.operatorUserId,
      coproperty_id: input.copropertyId,
      scope: input.scope,
      reason: input.reason,
      granted_by: input.grantedBy,
      at: now().toISOString(),
    },
    actorUserId: input.operatorUserId,
  };
}

/** Grava o acesso excepcional no stream de auditoria append-only do operador. */
export async function auditExceptionalAccess(
  tx: DbTx,
  input: ExceptionalAccessInput,
  now: () => Date,
): Promise<void> {
  await enterTenantContext(tx, {
    userId: input.operatorUserId,
    copropertyId: input.copropertyId,
    managementCompanyId: input.managementCompanyId,
  });
  const streamId = `access:${input.operatorUserId}`;
  await appendEvents(tx, {
    copropertyId: input.copropertyId,
    countryCode: input.countryCode,
    streamId,
    expectedVersion: await currentStreamVersion(tx, input.copropertyId, streamId),
    events: [exceptionalAccessEvent(input, now)],
  });
}
