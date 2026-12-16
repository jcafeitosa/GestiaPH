// Acesso excepcional auditado (RF-178 / #450): construtor do evento, puro, sem banco.
// O evento é gravado em event_store por auditExceptionalAccess (mesmo padrão de sac-l0).
import { describe, expect, test } from "bun:test";
import { EXCEPTIONAL_ACCESS_READ, exceptionalAccessEvent } from "./exceptional-access.ts";

const input = {
  operatorUserId: "oper-1",
  copropertyId: "00000000-0000-0000-0000-000000000002",
  scope: "m66:heatmap:zona-1",
  reason: "Suporte investiga ruído reportado via PQRS",
  grantedBy: "lider-soporte",
  countryCode: "CO",
  managementCompanyId: "00000000-0000-0000-0000-000000000003",
};
const now = () => new Date("2026-12-14T10:00:00Z");

describe("evento de acesso excepcional", () => {
  test("tipo de evento e actor são o operador", () => {
    const evt = exceptionalAccessEvent(input, now);
    expect(evt.type).toBe(EXCEPTIONAL_ACCESS_READ);
    expect(evt.actorUserId).toBe("oper-1");
  });

  test("payload não contém PII: só ids de operador, escopo, motivo e autorização", () => {
    const evt = exceptionalAccessEvent(input, now);
    const { payload } = evt;
    expect(payload.operator_user_id).toBe("oper-1");
    expect(payload.coproperty_id).toBe(input.copropertyId);
    expect(payload.scope).toBe("m66:heatmap:zona-1");
    expect(payload.reason).toBe("Suporte investiga ruído reportado via PQRS");
    expect(payload.granted_by).toBe("lider-soporte");
    expect(typeof payload.at).toBe("string");
    // nunca nome, unidade, documento, telefone nem e-mail no payload de auditoria
    expect(JSON.stringify(evt)).not.toMatch(/juan|perez|1020|@|300|apto/);
  });
});
