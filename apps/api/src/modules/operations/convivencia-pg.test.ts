// M25 convivencia on Postgres: the case state machine round trip, optimistic versioning, the append-only audit log,
// and the due-process gate and fine cap enforced again at storage (migration 0120). Needs TEST_DATABASE_URL.
import { beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { convivenciaHearing, convivenciaSanction } from "../../db/schema.ts";
import { withTenantContext } from "../../tenant/rls.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { CO_CONVIVENCIA_PACK } from "./convivencia-jurisdiction.ts";
import { createPostgresCaseRepository } from "./convivencia-pg-repository.ts";
import type { CaseState } from "./convivencia-policy.ts";
import {
  ADMIN_USER,
  CAPPED_PACK,
  createUnit,
  ensureTenants,
  expectDbRefusal,
  mutableClock,
  pgService,
  tenantCtx,
  WED_CONTACT_INSTANT,
} from "./convivencia-fixtures.ts";


const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);
const DAY = 24 * 3_600_000;
const ctxAdmin = tenantCtx(ADMIN_USER, DEV_COPROPERTY_A, ["admin_ph"]);

beforeAll(async () => {
  if (!DB_TESTS) return;
  await ensureTenants();
});

const openInput = (unitId: string) => ({
  affectedUnitId: unitId,
  origin: "manual" as const,
  typeCode: "RUIDO",
  terms: { descargosBusinessDays: 5, appealBusinessDays: 10 },
});

/** Opens and notifies a case; returns its id, unit, and the notice deadline. */
async function openAndNotify(pack = CAPPED_PACK) {
  const unit = await createUnit(DEV_COPROPERTY_A);
  const clk = mutableClock(WED_CONTACT_INSTANT);
  const svc = pgService(ctxAdmin, { clock: clk.now, pack });
  const opened = await svc.openCase(DEV_COPROPERTY_A, { role: "admin_ph" }, openInput(unit));
  if (!opened.ok) throw new Error(`open failed: ${opened.code}`);
  const id = opened.value.id;
  const notified = await svc.notify(DEV_COPROPERTY_A, id, { role: "admin_ph" }, {
    recipientUnitId: unit,
    facts: "Ruido reiterado en horario nocturno.",
    norm: "Reglamento, art. 12",
    deliveredAt: WED_CONTACT_INSTANT,
  });
  if (!notified.ok) throw new Error(`notify failed: ${notified.code}`);
  return { id, unit, clk, svc, deadline: notified.value.notice!.descargosDeadline };
}

describe.skipIf(!DB_TESTS)("M25 convivencia: state machine on Postgres", () => {
  test("a multa path persists state, descargos, decision and seven audit events in order", async () => {
    const { id, unit, clk, svc } = await openAndNotify();
    clk.set(new Date(WED_CONTACT_INSTANT.getTime() + 1 * DAY));
    const sub = await svc.submitDescargos(DEV_COPROPERTY_A, id, { role: "afectado", unitId: unit }, {
      text: "Los hechos ocurrieron en otra torre.",
      attachmentRefs: ["doc-ref-1"],
      submittedAt: clk.now(),
    });
    expect(sub.ok).toBe(true);

    clk.set(new Date(WED_CONTACT_INSTANT.getTime() + 2 * DAY));
    const rec = await svc.recordCommittee(DEV_COPROPERTY_A, id, { role: "comite_presidente" }, {
      actId: "ACTA-CV-1",
      recordedAt: clk.now(),
      recommendation: "multa",
    });
    expect(rec.ok).toBe(true);

    const dec = await svc.decide(DEV_COPROPERTY_A, id, { role: "consejo" }, {
      kind: "multa",
      motivation: "Reincidencia acreditada en descargos y acta.",
      decidedAt: clk.now(),
      noticeDeliveredAt: WED_CONTACT_INSTANT,
      asambleaActaId: "ASM-CV-1",
      amountMinor: 200_000n,
      monthlyDuesMinor: 100_000n,
    });
    expect(dec.ok).toBe(true);

    clk.set(new Date(WED_CONTACT_INSTANT.getTime() + 3 * DAY));
    expect((await svc.appeal(DEV_COPROPERTY_A, id, { role: "afectado", unitId: unit }, {
      filedAt: clk.now(),
      grounds: "Falta de competencia del consejo.",
    })).ok).toBe(true);
    expect((await svc.resolveAppeal(DEV_COPROPERTY_A, id, { role: "consejo" }, {
      decidedAt: clk.now(),
      result: "confirm",
      motivation: "Se confirma la sanción.",
    })).ok).toBe(true);

    const state = await svc.get(DEV_COPROPERTY_A, id);
    expect(state).not.toBeNull();
    expect(state!.status).toBe("closed");
    expect(state!.outcome).toBe("sanctioned");
    expect(state!.version).toBe(7);
    expect(state!.descargos.map((d) => d.attachmentRefs)).toEqual([["doc-ref-1"]]);
    expect(state!.committee?.actId).toBe("ACTA-CV-1");
    expect(state!.decision?.amountMinor).toBe(200_000n);
    expect(state!.decision?.asambleaActaId).toBe("ASM-CV-1");
    expect(state!.appeal?.resolution).toBe("confirm");

    const events = await svc.events(DEV_COPROPERTY_A, id);
    expect(events.map((e) => [e.seq, e.action, e.toStatus])).toEqual([
      [1, "open", "reported"],
      [2, "notify", "notified"],
      [3, "submit_descargos", "notified"],
      [4, "record_committee", "committee_review"],
      [5, "decide", "decided"],
      [6, "appeal", "appealed"],
      [7, "resolve_appeal", "closed"],
    ]);

    const proposal = await svc.fineChargeProposal(DEV_COPROPERTY_A, id);
    expect(proposal.ok).toBe(true);
    expect(proposal.ok && proposal.value.amountMinor).toBe(200_000n);
  });

  test("an archive decision closes the case after the descargos deadline with a decision row of kind archive", async () => {
    const { id, clk, svc, deadline } = await openAndNotify();
    clk.set(new Date(deadline.getTime() + 3_600_000));
    expect((await svc.recordCommittee(DEV_COPROPERTY_A, id, { role: "comite_miembro" }, {
      actId: "ACTA-CV-2",
      recordedAt: clk.now(),
      recommendation: "archive",
    })).ok).toBe(true);
    const dec = await svc.decide(DEV_COPROPERTY_A, id, { role: "consejo" }, {
      kind: "archive",
      motivation: "Sin mérito para sancionar.",
      decidedAt: clk.now(),
      noticeDeliveredAt: WED_CONTACT_INSTANT,
    });
    expect(dec.ok).toBe(true);
    const state = await svc.get(DEV_COPROPERTY_A, id);
    expect(state?.status).toBe("closed");
    expect(state?.outcome).toBe("archived");
    const [row] = await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.select().from(convivenciaSanction).where(eq(convivenciaSanction.caseId, id)),
    );
    expect(row?.kind).toBe("archive");
    expect(row?.appealDeadline).toBeNull();
  });

  test("replace refuses a stale version (optimistic check) and stores nothing", async () => {
    const { id } = await openAndNotify();
    const repo = createPostgresCaseRepository(ctxAdmin, CAPPED_PACK);
    const current = (await repo.get(DEV_COPROPERTY_A, id)) as CaseState;
    const next: CaseState = { ...current, status: "closed", outcome: "archived", version: current.version + 1 };
    expect(await repo.replace(DEV_COPROPERTY_A, next, current.version + 5)).toBe(false);
    expect((await repo.get(DEV_COPROPERTY_A, id))?.status).toBe("notified");
  });

  test("the app role cannot update or delete audit events (no grant)", async () => {
    const { id } = await openAndNotify();
    await expectDbRefusal(
      withTenantContext(ctxAdmin, (tx) =>
        tx.execute(sql`update convivencia_event set action = 'close' where case_id = ${id}`),
      ),
      /permission denied/,
    );
    await expectDbRefusal(
      withTenantContext(ctxAdmin, (tx) => tx.execute(sql`delete from convivencia_event where case_id = ${id}`)),
      /permission denied/,
    );
  });

  test("the owner connection cannot rewrite audit events either (trigger)", async () => {
    const { id } = await openAndNotify();
    await expectDbRefusal(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`update convivencia_event set action = 'close' where case_id = ${id}`)),
      /append-only/,
    );
    await expectDbRefusal(
      ownerTx(DEV_COPROPERTY_A, (tx) => tx.execute(sql`delete from convivencia_event where case_id = ${id}`)),
      /append-only/,
    );
  });
});

describe.skipIf(!DB_TESTS)("M25 convivencia: due process and fine cap at storage", () => {
  async function insertDecisionRow(caseId: string, overrides: Partial<typeof convivenciaSanction.$inferInsert>) {
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx.insert(convivenciaSanction).values({
        caseId,
        copropertyId: DEV_COPROPERTY_A,
        kind: "amonestacion",
        motivation: "Llamado de atención.",
        decidedAt: new Date(WED_CONTACT_INSTANT.getTime() + 5 * DAY),
        noticeDeliveredAt: WED_CONTACT_INSTANT,
        appealDeadline: new Date(WED_CONTACT_INSTANT.getTime() + 20 * DAY),
        ...overrides,
      }),
    );
  }

  test("a decision row without a notice is refused by the storage gate", async () => {
    const unit = await createUnit(DEV_COPROPERTY_A);
    const svc = pgService(ctxAdmin, { clock: () => WED_CONTACT_INSTANT });
    const opened = await svc.openCase(DEV_COPROPERTY_A, { role: "admin_ph" }, openInput(unit));
    if (!opened.ok) throw new Error("open failed");
    await expectDbRefusal(insertDecisionRow(opened.value.id, {}), /due_process_incomplete: notice/);
  });

  test("a decision before the descargos deadline, with no submission, is refused", async () => {
    const { id } = await openAndNotify();
    // The policy would refuse a committee act before the deadline (RN-8), so the act is written directly as owner
    // to exercise the storage gate on its own.
    await ownerTx(DEV_COPROPERTY_A, (tx) =>
      tx
        .update(convivenciaHearing)
        .set({
          committeeActId: "ACTA-CV-3",
          committeeRecordedAt: new Date(WED_CONTACT_INSTANT.getTime() + 2 * DAY),
          committeeRecommendation: "amonestacion",
        })
        .where(eq(convivenciaHearing.caseId, id)),
    );
    await expectDbRefusal(insertDecisionRow(id, { kind: "amonestacion" }), /due_process_incomplete: descargos_period/);
  });

  test("a decision that differs from the committee recommendation is refused", async () => {
    const { id, clk, svc, deadline } = await openAndNotify();
    clk.set(new Date(deadline.getTime() + 3_600_000));
    await svc.recordCommittee(DEV_COPROPERTY_A, id, { role: "comite_presidente" }, {
      actId: "ACTA-CV-4",
      recordedAt: clk.now(),
      recommendation: "amonestacion",
    });
    await expectDbRefusal(insertDecisionRow(id, { kind: "restriccion", appealDeadline: deadline }), /recommendation_match/);
  });

  test("with no counsel-confirmed cap the service refuses a fine, and storage refuses it too", async () => {
    const { id, clk, svc, deadline } = await openAndNotify(CO_CONVIVENCIA_PACK);
    clk.set(new Date(deadline.getTime() + 3_600_000));
    await svc.recordCommittee(DEV_COPROPERTY_A, id, { role: "comite_presidente" }, {
      actId: "ACTA-CV-5",
      recordedAt: clk.now(),
      recommendation: "multa",
    });
    const refused = await svc.decide(DEV_COPROPERTY_A, id, { role: "consejo" }, {
      kind: "multa",
      motivation: "Sin tope confirmado.",
      decidedAt: clk.now(),
      noticeDeliveredAt: WED_CONTACT_INSTANT,
      asambleaActaId: "ASM-CV-5",
      amountMinor: 100n,
      monthlyDuesMinor: 100n,
    });
    expect(refused).toEqual({ ok: false, code: "fine_cap_unknown" });

    // Bypass the policy: the repository with a null cap must still refuse the fine row.
    const current = (await createPostgresCaseRepository(ctxAdmin, CO_CONVIVENCIA_PACK).get(DEV_COPROPERTY_A, id)) as CaseState;
    const forced: CaseState = {
      ...current,
      status: "decided",
      version: current.version + 1,
      decision: {
        decidedAt: clk.now(),
        kind: "multa",
        motivation: "Intento sin tope.",
        noticeDeliveredAt: WED_CONTACT_INSTANT,
        appealDeadline: deadline,
        asambleaActaId: "ASM-CV-5",
        amountMinor: 100n,
        monthlyDuesMinor: 100n,
      },
    };
    await expectDbRefusal(
      createPostgresCaseRepository(ctxAdmin, CO_CONVIVENCIA_PACK).replace(DEV_COPROPERTY_A, forced, current.version),
      /convivencia_sanction_fine_check/,
    );
  });

  test("a fine above the cap (multiple of monthly dues) is refused at storage", async () => {
    const { id, clk, svc, deadline } = await openAndNotify(CAPPED_PACK);
    clk.set(new Date(deadline.getTime() + 3_600_000));
    await svc.recordCommittee(DEV_COPROPERTY_A, id, { role: "comite_presidente" }, {
      actId: "ACTA-CV-6",
      recordedAt: clk.now(),
      recommendation: "multa",
    });
    const repo = createPostgresCaseRepository(ctxAdmin, CAPPED_PACK);
    const current = (await repo.get(DEV_COPROPERTY_A, id)) as CaseState;
    const forced: CaseState = {
      ...current,
      status: "decided",
      version: current.version + 1,
      decision: {
        decidedAt: clk.now(),
        kind: "multa",
        motivation: "Monto excesivo.",
        noticeDeliveredAt: WED_CONTACT_INSTANT,
        appealDeadline: deadline,
        asambleaActaId: "ASM-CV-6",
        amountMinor: 400_000n,
        monthlyDuesMinor: 100_000n,
      },
    };
    await expectDbRefusal(
      repo.replace(DEV_COPROPERTY_A, forced, current.version),
      /convivencia_sanction_fine_check/,
    );
  });
});
