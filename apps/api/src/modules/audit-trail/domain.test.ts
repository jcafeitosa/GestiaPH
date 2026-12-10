import { describe, expect, test } from "bun:test";
import {
  type AuditEntry,
  type AuditEntryInput,
  appendAuditEntry,
  type JsonObject,
  assertNoForbiddenFields,
  buildAuditorExport,
  canonicalize,
  computeEntryHash,
  DomainError,
  GENESIS_HASH,
  isPastRetention,
  retentionExpiresAt,
  validateAuditEntryInput,
  verifyChain,
} from "./domain.ts";

const T0 = new Date("2026-12-01T12:00:00Z");

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "no_error";
}

function baseInput(overrides: Partial<AuditEntryInput> = {}): AuditEntryInput {
  return {
    tenantId: "coproperty-a",
    actorType: "user",
    actorId: "user-1",
    action: "assembly.item_decided",
    entityRef: "assembly:1/item:2",
    occurredAt: T0,
    ...overrides,
  };
}

function buildChain(length: number, tenantId = "coproperty-a"): AuditEntry[] {
  const chain: AuditEntry[] = [];
  for (let i = 0; i < length; i++) {
    const previous = chain.length > 0 ? (chain[chain.length - 1] ?? null) : null;
    chain.push(
      appendAuditEntry(
        previous,
        baseInput({
          tenantId,
          after: { step: i, status: "recorded" },
          occurredAt: new Date(T0.getTime() + i * 1000),
        }),
      ),
    );
  }
  return chain;
}

function at(chain: AuditEntry[], index: number): AuditEntry {
  const entry = chain[index];
  if (entry === undefined) throw new Error(`no entry at ${index}`);
  return entry;
}

/** Replaces the payload and recomputes the hash: simulates a record forged with a valid hash. */
function forgeAfter(entry: AuditEntry, after: JsonObject): AuditEntry {
  const forged = { ...entry, after };
  return { ...forged, hash: computeEntryHash(forged) };
}

describe("M34 validação da entrada", () => {
  test("aceita entrada válida e normaliza before/after ausentes para null", () => {
    const normalized = validateAuditEntryInput(baseInput());
    expect(normalized.before).toBeNull();
    expect(normalized.after).toBeNull();
    expect(normalized.actorId).toBe("user-1");
  });

  test("rejeita tipo de ator desconhecido e ator humano sem actorId", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ actorType: "robot" as "user" })))).toBe("invalid_actor");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ actorId: null })))).toBe("invalid_actor");
  });

  test("ator system pode não ter actorId", () => {
    expect(() => validateAuditEntryInput(baseInput({ actorType: "system", actorId: null }))).not.toThrow();
  });

  test("rejeita action fora do formato pontuado minúsculo", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ action: "purge" })))).toBe("invalid_action");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ action: "Purge.Executed" })))).toBe("invalid_action");
    expect(() => validateAuditEntryInput(baseInput({ action: "purge.executed" }))).not.toThrow();
  });

  test("rejeita data de ocorrência inválida e tenant vazio", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ occurredAt: new Date("nope") })))).toBe(
      "invalid_occurred_at",
    );
    expect(codeOf(() => validateAuditEntryInput(baseInput({ tenantId: "  " })))).toBe("invalid_tenant");
  });

  test("rejeita valores que não são JSON puro (Date, NaN, bigint, ciclo)", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { when: new Date() } as never })))).toBe(
      "invalid_json_value",
    );
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { n: Number.NaN } })))).toBe("invalid_json_value");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { n: 1n } as never })))).toBe("invalid_json_value");
    const cyclic: Record<string, unknown> = { a: 1 };
    cyclic.self = cyclic;
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: cyclic as never })))).toBe("invalid_json_value");
  });

  test("payload precisa ser objeto JSON, não array", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: [1, 2] as never })))).toBe("invalid_json_value");
  });
});

describe("M34 guarda de campos proibidos (RN-9)", () => {
  test("rejeita escolha de voto em claro no after", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { choice: "yes" } })))).toBe("forbidden_field");
  });

  test("rejeita campo proibido aninhado dentro de array, ignorando caixa, _ e -", () => {
    const input = baseInput({ after: { ballots: [{ status: "ok" }, { Vote_Choice: "no" }] } });
    expect(codeOf(() => validateAuditEntryInput(input))).toBe("forbidden_field");
  });

  test("rejeita campo proibido em before", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ before: { email: "a@b.co" } })))).toBe("forbidden_field");
  });

  test("a mensagem indica o caminho e nunca o valor", () => {
    try {
      validateAuditEntryInput(baseInput({ after: { choice: "secret-option-xyz" } }));
      throw new Error("expected rejection");
    } catch (e) {
      expect(e).toBeInstanceOf(DomainError);
      const error = e as DomainError;
      expect(error.code).toBe("forbidden_field");
      expect(error.message).toContain("$.after.choice");
      expect(error.message).not.toContain("secret-option-xyz");
    }
  });

  test("lista de chaves é aditiva: a do chamador soma à padrão e nunca a substitui", () => {
    const input = baseInput({ after: { choice: "yes", nickname: "Lu" } });
    expect(codeOf(() => validateAuditEntryInput(input, ["nickname"]))).toBe("forbidden_field");
    expect(codeOf(() => validateAuditEntryInput(input, ["passport"]))).toBe("forbidden_field");
    expect(() => validateAuditEntryInput(baseInput({ after: { status: "ok", nickname: "Lu" } }), ["passport"])).not.toThrow();
  });

  test("caller list is a union with defaults: ['choice'] still blocks email", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { email: "a" } }), ["choice"]))).toBe(
      "forbidden_field",
    );
    const chain = buildChain(2);
    const leaked = forgeAfter(at(chain, 1), { step: 1, email: "a" });
    expect(verifyChain([at(chain, 0), leaked], ["choice"])).toEqual({
      ok: false,
      brokenIndex: 1,
      reason: "forbidden_field",
    });
  });

  test("padrão inclui nomes e contatos em es-CO, em camelCase, snake_case e dentro de arrays", () => {
    const keys = [
      "nombre",
      "name",
      "documento",
      "numeroDocumento",
      "numero_documento",
      "NUMERO-DOCUMENTO",
      "correo",
      "telefono",
      "celular",
      "nit",
      "direccion",
      "address",
    ];
    for (const key of keys) {
      expect(codeOf(() => assertNoForbiddenFields({ [key]: "x" }))).toBe("forbidden_field");
      expect(codeOf(() => assertNoForbiddenFields({ items: [{ meta: { [key]: "x" } }] }))).toBe("forbidden_field");
    }
  });

  test("rejeita e-mail ou telefone em texto livre, com código forbidden_value", () => {
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { note: "juan@x.com" } })))).toBe("forbidden_value");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { note: "llamar al 300 123 4567" } })))).toBe(
      "forbidden_value",
    );
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { note: "+57 3001234567" } })))).toBe(
      "forbidden_value",
    );
  });

  test("a mensagem de valor pessoal indica o caminho e nunca o valor", () => {
    try {
      validateAuditEntryInput(baseInput({ after: { note: "juan@x.com" } }));
      throw new Error("expected rejection");
    } catch (e) {
      expect(e).toBeInstanceOf(DomainError);
      const error = e as DomainError;
      expect(error.message).toContain("$.after.note");
      expect(error.message).not.toContain("juan@x.com");
    }
  });

  test("valores comuns não são confundidos com telefone (decimais, carimbo ISO)", () => {
    expect(() =>
      validateAuditEntryInput(baseInput({ after: { coefficient: "0.125000", when: "2026-12-01T12:00:00.000Z" } })),
    ).not.toThrow();
  });

  test("rejeita __proto__, constructor e prototype como chave de payload (reserved_key)", () => {
    const proto = JSON.parse('{"__proto__":{"x":1},"status":"ok"}');
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: proto })))).toBe("reserved_key");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ after: { constructor: "x" } })))).toBe("reserved_key");
    expect(codeOf(() => validateAuditEntryInput(baseInput({ before: { meta: { prototype: 1 } } })))).toBe(
      "reserved_key",
    );
  });

  test("padrão cobre contato e documento de pessoa", () => {
    expect(codeOf(() => assertNoForbiddenFields({ documentNumber: "123" }))).toBe("forbidden_field");
    expect(codeOf(() => assertNoForbiddenFields({ contact: { Phone: "300" } }))).toBe("forbidden_field");
  });

  test("conteúdo permitido passa", () => {
    expect(() => assertNoForbiddenFields({ status: "approved", coefficient: "0.125000" })).not.toThrow();
  });
});

describe("M34 hash canônico e encadeamento", () => {
  test("serialização canônica ignora ordem das chaves", () => {
    expect(canonicalize({ a: 1, b: { d: 2, c: [3, null, "x"] } })).toBe(
      canonicalize({ b: { c: [3, null, "x"], d: 2 }, a: 1 }),
    );
  });

  test("primeiro registro usa seq 1 e hash genesis; hash tem 64 hex", () => {
    const [first] = buildChain(1);
    expect(first?.seq).toBe(1);
    expect(first?.prevHash).toBe(GENESIS_HASH);
    expect(first?.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  test("cada registro aponta para o hash do anterior e a cadeia valida", () => {
    const chain = buildChain(4);
    expect(at(chain, 1).prevHash).toBe(at(chain, 0).hash);
    expect(at(chain, 3).prevHash).toBe(at(chain, 2).hash);
    expect(verifyChain(chain)).toEqual({ ok: true });
  });

  test("cadeia vazia é válida", () => {
    expect(verifyChain([])).toEqual({ ok: true });
  });

  test("mesmo conteúdo gera o mesmo hash (determinístico)", () => {
    const a = buildChain(2);
    const b = buildChain(2);
    expect(at(b, 1).hash).toBe(at(a, 1).hash);
  });

  test("append recusa registro de outro tenant na mesma cadeia", () => {
    const chain = buildChain(1);
    expect(codeOf(() => appendAuditEntry(chain[0] ?? null, baseInput({ tenantId: "coproperty-b" })))).toBe(
      "tenant_mismatch",
    );
  });

  test("tenants têm cadeias independentes, cada uma começando em seq 1", () => {
    const a = buildChain(2, "coproperty-a");
    const b = buildChain(2, "coproperty-b");
    expect(at(b, 0).seq).toBe(1);
    expect(at(b, 0).prevHash).toBe(GENESIS_HASH);
    expect(verifyChain(a)).toEqual({ ok: true });
    expect(verifyChain(b)).toEqual({ ok: true });
  });
});

describe("M34 detecção de adulteração (T-1, T-2)", () => {
  test("editar conteúdo no meio da cadeia quebra na própria linha (hash_mismatch)", () => {
    const chain = buildChain(4);
    const tampered = chain.map((entry, i) => (i === 1 ? { ...entry, after: { step: 99, status: "recorded" } } : entry));
    expect(verifyChain(tampered)).toEqual({ ok: false, brokenIndex: 1, reason: "hash_mismatch" });
  });

  test("reescrever a linha com hash recalculado quebra no elo seguinte (prev_hash_mismatch)", () => {
    const chain = buildChain(4);
    const forged = { ...at(chain, 1), after: { step: 99, status: "recorded" } };
    forged.hash = computeEntryHash(forged);
    const tampered = [at(chain, 0), forged, at(chain, 2), at(chain, 3)];
    expect(verifyChain(tampered)).toEqual({ ok: false, brokenIndex: 2, reason: "prev_hash_mismatch" });
  });

  test("trocar a ordem de dois registros quebra no seq (seq_gap)", () => {
    const chain = buildChain(4);
    const swapped = [at(chain, 0), at(chain, 2), at(chain, 1), at(chain, 3)];
    expect(verifyChain(swapped)).toEqual({ ok: false, brokenIndex: 1, reason: "seq_gap" });
  });

  test("apagar um registro no meio quebra no primeiro registro depois do buraco (seq_gap)", () => {
    const chain = buildChain(5);
    const withGap = [at(chain, 0), at(chain, 1), at(chain, 3), at(chain, 4)];
    expect(verifyChain(withGap)).toEqual({ ok: false, brokenIndex: 2, reason: "seq_gap" });
  });

  test("apagar o primeiro registro quebra no índice 0", () => {
    const chain = buildChain(3);
    expect(verifyChain(chain.slice(1))).toEqual({ ok: false, brokenIndex: 0, reason: "seq_gap" });
  });

  test("registro de outro tenant inserido na cadeia é detectado (tenant_mismatch)", () => {
    const a = buildChain(2, "coproperty-a");
    const b = buildChain(1, "coproperty-b");
    expect(verifyChain([at(a, 0), at(b, 0), at(a, 1)])).toEqual({
      ok: false,
      brokenIndex: 1,
      reason: "tenant_mismatch",
    });
  });

  test("campo proibido inserido com hash válido é detectado por verifyChain (forbidden_field)", () => {
    const chain = buildChain(2);
    const injected = { ...at(chain, 1), after: { step: 1, choice: "yes" } };
    injected.hash = computeEntryHash(injected);
    expect(verifyChain([at(chain, 0), injected])).toEqual({
      ok: false,
      brokenIndex: 1,
      reason: "forbidden_field",
    });
  });

  test("texto com e-mail inserido com hash válido é detectado por verifyChain (forbidden_value)", () => {
    const chain = buildChain(2);
    const leaked = forgeAfter(at(chain, 1), { step: 1, note: "juan@x.com" });
    expect(verifyChain([at(chain, 0), leaked])).toEqual({ ok: false, brokenIndex: 1, reason: "forbidden_value" });
  });

  test("remover o último registro não é detectável sem âncora externa do chainHead (limite documentado)", () => {
    const chain = buildChain(3);
    expect(verifyChain(chain.slice(0, 2))).toEqual({ ok: true });
  });
});

describe("M34 exportação para auditor (RN-9, RN-10, T-5)", () => {
  test("recusa exportar cadeia quebrada", () => {
    const chain = buildChain(3);
    const tampered = chain.map((entry, i) => (i === 0 ? { ...entry, action: "purge.executed" } : entry));
    expect(codeOf(() => buildAuditorExport(tampered))).toBe("audit_chain_broken");
  });

  test("remove campos proibidos de before/after recursivamente", () => {
    const chain: AuditEntry[] = [
      forgeAfter(appendAuditEntry(null, baseInput({ after: { status: "recorded" } })), {
        choice: "favor-option",
        status: "recorded",
        nested: [{ email: "x@y.co", ok: 1 }],
      }),
    ];
    const out = buildAuditorExport(chain);
    expect(out.rows[0]?.after).toEqual({ nested: [{ ok: 1 }], status: "recorded" });
    expect(JSON.stringify(out)).not.toContain("favor-option");
    expect(JSON.stringify(out)).not.toContain("x@y.co");
  });

  test("export with caller list ['choice'] still removes email (union with defaults)", () => {
    const chain = [forgeAfter(appendAuditEntry(null, baseInput({ after: { status: "ok" } })), { status: "ok", email: "a" })];
    expect(buildAuditorExport(chain, ["choice"]).rows[0]?.after).toEqual({ status: "ok" });
  });

  test("export strips free-text e-mail/phone values and drops array items holding them", () => {
    const chain = [
      forgeAfter(appendAuditEntry(null, baseInput({ after: { status: "ok" } })), {
        status: "ok",
        note: "juan@x.com",
        tel: "300 123 4567",
        lines: ["ok", "x@y.co"],
      }),
    ];
    const out = buildAuditorExport(chain);
    expect(out.rows[0]?.after).toEqual({ lines: ["ok"], status: "ok" });
    expect(JSON.stringify(out)).not.toContain("juan@x.com");
    expect(JSON.stringify(out)).not.toContain("300 123 4567");
  });

  test("export keeps every key, including __proto__, and does not drop it silently", () => {
    const after = JSON.parse('{"__proto__":"kept","status":"ok"}') as JsonObject;
    const chain = [forgeAfter(appendAuditEntry(null, baseInput({ after: { status: "ok" } })), after)];
    const exported = buildAuditorExport(chain).rows[0]?.after ?? {};
    expect(Object.keys(exported)).toEqual(["__proto__", "status"]);
    expect(Object.getOwnPropertyDescriptor(exported, "__proto__")?.value).toBe("kept");
  });

  test("actorId não aparece em claro: vira actorRef em hash", () => {
    const chain = [
      appendAuditEntry(null, baseInput({ actorId: "00000000-private-actor", after: { status: "recorded" } })),
    ];
    const out = buildAuditorExport(chain);
    expect(JSON.stringify(out)).not.toContain("00000000-private-actor");
    expect(out.rows[0]?.actorRef).toMatch(/^[0-9a-f]{64}$/);
  });

  test("export traz contagem, cabeça da cadeia e hashes para o auditor cruzar", () => {
    const chain = buildChain(3);
    const out = buildAuditorExport(chain);
    expect(out.tenantId).toBe("coproperty-a");
    expect(out.entryCount).toBe(3);
    expect(out.chainHead).toBe(at(chain, 2).hash);
    expect(out.rows.map((r) => r.hash)).toEqual(chain.map((e) => e.hash));
    expect(out.rows.map((r) => r.prevHash)).toEqual(chain.map((e) => e.prevHash));
  });

  test("export vazio tem tenant nulo e cabeça nula", () => {
    expect(buildAuditorExport([])).toEqual({ tenantId: null, entryCount: 0, chainHead: null, rows: [] });
  });
});

describe("M34 retenção como parâmetro (RN-7, T-4)", () => {
  test("registro só é elegível à purga depois do prazo informado", () => {
    const occurred = new Date("2016-01-01T00:00:00Z");
    expect(isPastRetention(occurred, new Date("2025-12-31T23:59:59Z"), 10)).toBe(false);
    expect(isPastRetention(occurred, new Date("2026-01-01T00:00:00Z"), 10)).toBe(true);
  });

  test("o mesmo registro muda de elegibilidade conforme o prazo parametrizado", () => {
    const occurred = new Date("2020-06-01T00:00:00Z");
    const now = new Date("2026-06-02T00:00:00Z");
    expect(isPastRetention(occurred, now, 5)).toBe(true);
    expect(isPastRetention(occurred, now, 10)).toBe(false);
    expect(retentionExpiresAt(occurred, 5).toISOString()).toBe("2025-06-01T00:00:00.000Z");
  });

  test("anos inválidos são rejeitados", () => {
    const occurred = new Date("2020-01-01T00:00:00Z");
    expect(codeOf(() => retentionExpiresAt(occurred, 0))).toBe("invalid_retention_years");
    expect(codeOf(() => retentionExpiresAt(occurred, 1.5))).toBe("invalid_retention_years");
    expect(codeOf(() => isPastRetention(occurred, occurred, Number.NaN))).toBe("invalid_retention_years");
  });
});
