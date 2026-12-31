// CISO #633, condição 1 (ADR-054 §1): rotação com key_id. Linhas e checkpoints assinados com a chave antiga
// têm de continuar verificáveis quando a chave antiga está no keyring de verificação. Pure: sem banco.
import { describe, expect, test } from "bun:test";
import { randomBytes, randomUUID } from "node:crypto";
import {
  type AuditChainKey,
  type AuditRowFields,
  GENESIS_ANCHOR,
  loadAuditChainKey,
  rowMac,
  signCheckpoint,
  type StoredAuditRow,
  verifyAuditChain,
  verifyCheckpointAgainstTrail,
} from "./audit-log.ts";

const COP = "11111111-1111-4111-8111-111111111111";
const LEGACY_KEY_ID = "00000000";

function newKey(): AuditChainKey {
  return loadAuditChainKey({ AUDIT_CHAIN_HMAC_KEY: randomBytes(32).toString("base64") });
}

/** Chain of n rows signed by `signer`. `legacy` stores the pre-migration sentinel key_id instead of the signer's. */
function chain(signer: AuditChainKey, n: number, legacy = false): StoredAuditRow[] {
  const rows: StoredAuditRow[] = [];
  let prev = GENESIS_ANCHOR.hash;
  for (let seq = 1; seq <= n; seq++) {
    const occurred = new Date(Date.UTC(2026, 11, 16, 12, 0, seq)).toISOString();
    const keyId = legacy ? LEGACY_KEY_ID : signer.keyId;
    const fields: AuditRowFields = {
      id: randomUUID(),
      coproperty_id: COP,
      seq,
      actor_type: "system",
      actor_id: null,
      action: "test.event",
      entity_ref: `ref:${seq}`,
      payload_ref: null,
      payload_hash: null,
      key_id: keyId,
      occurred_at_ms: Date.parse(occurred),
      prev_hash: prev,
    };
    const rowHash = rowMac(signer, fields);
    rows.push({
      id: fields.id,
      coproperty_id: COP,
      seq,
      actor_type: "system",
      actor_id: null,
      action: fields.action,
      entity_ref: fields.entity_ref,
      payload_ref: null,
      payload_hash: null,
      key_id: keyId,
      prev_hash: prev,
      row_hash: rowHash,
      occurred_at: occurred,
    });
    prev = rowHash;
  }
  return rows;
}

describe("#633 condição 1: rotação com key_id", () => {
  const OLD = newKey();
  const NEW = newKey();

  test("linhas assinadas com a chave antiga verificam quando ela está no keyring", () => {
    const rows = chain(OLD, 3);
    expect(verifyAuditChain(rows, [NEW, OLD])).toEqual([]);
  });

  test("sem a chave antiga no keyring a verificação falha fechada, linha por linha", () => {
    const rows = chain(OLD, 3);
    expect(verifyAuditChain(rows, [NEW])).toEqual([1, 2, 3]);
  });

  test("linhas com sentinela legado (00000000) verificam com qualquer chave do keyring", () => {
    const rows = chain(OLD, 2, true);
    expect(verifyAuditChain(rows, [NEW, OLD])).toEqual([]);
  });

  test("trocar o key_id de uma linha para outra chave é detectado", () => {
    const rows = chain(OLD, 2).map((row, i) => (i === 0 ? { ...row, key_id: NEW.keyId } : row));
    expect(verifyAuditChain(rows, [NEW, OLD])).toContain(1);
  });

  test("checkpoint assinado com a chave antiga verifica com o keyring e falha sem ela", () => {
    const rows = chain(OLD, 3);
    const last = rows.at(-1);
    if (!last) throw new Error("chain vazia");
    const cp = signCheckpoint(
      OLD,
      { coproperty_id: COP, last_seq: 3, last_hash: last.row_hash },
      new Date("2026-12-16T12:00:00Z"),
    );
    expect(verifyCheckpointAgainstTrail([NEW, OLD], cp, rows)).toBe(true);
    expect(verifyCheckpointAgainstTrail([NEW], cp, rows)).toBe(false);
  });

  test("chamada com uma chave só (uso atual) continua funcionando", () => {
    const rows = chain(NEW, 2);
    expect(verifyAuditChain(rows, NEW)).toEqual([]);
  });
});
