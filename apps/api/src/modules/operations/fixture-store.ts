import { eq, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import {
  commonArea,
  convivenciaCase,
  convivenciaDescargo,
  convivenciaEvent,
  convivenciaHearing,
  convivenciaSanction,
  memberships,
  obligation,
  parcel,
  parcelEvent,
  pqrs,
  pqrsEvent,
  reservation,
  reservationBlackout,
  sacCategory,
  sacSlaPolicy,
  sacTicket,
  sacTicketEvent,
  securityIncident,
  units,
  user,
  visitorLog,
  workTask,
  workTaskEvent,
  visits,
  visitEvents,
  accessCodes,
  visitorDocKey,
} from "../../db/schema.ts";
import {
  DEV_COPROPERTY_A,
  DEV_COPROPERTY_B,
  DEV_MANAGEMENT_COMPANY_ID,
  DEV_USER_ALPHA,
  DEV_USER_ETA,
  DEV_USER_IOTA,
  DEV_USER_THETA,
} from "../../tenant/dev-store.ts";
import {
  assertOwnerHelperAllowed,
  ensureDevMemberships,
  ownerInsertCoproperties,
  ownerInsertManagementCompanies,
  ownerLinkActive,
  ownerTx,
} from "../../tenant/owner-write.ts";
import { enterOwnerTenantScope, type DbTx } from "../../tenant/rls.ts";

/** Bogotá is UTC-5 with no DST, so a fixed offset gives its wall clock from an instant. */
const BOGOTA_OFFSET_MS = 5 * 3_600_000;

/**
 * The seeded slot of res-001: 18:00 Bogotá on the Bogotá day 7 days after `nowMs` (RF-099, #371).
 * Pure function of the injected instant: every process computing it on the same Bogotá day derives
 * the same slot, and it is always ~7 days in the future. The old load-time constant set 18:00 UTC
 * *today* + 7 days, which was in the past whenever the module loaded after 18:00 UTC.
 */
export function seedReservationSlot(nowMs = Date.now()): { startsAt: Date; endsAt: Date } {
  const bogota = new Date(nowMs - BOGOTA_OFFSET_MS);
  const slotBogota = new Date(
    Date.UTC(bogota.getUTCFullYear(), bogota.getUTCMonth(), bogota.getUTCDate() + 7, 18, 0, 0, 0),
  );
  const startsAt = new Date(slotBogota.getTime() + BOGOTA_OFFSET_MS);
  return { startsAt, endsAt: new Date(startsAt.getTime() + 4 * 3_600_000) };
}

/** Fixed unit ids of the dev coproperty A (units table). */
export const SEED_UNITS = {
  "1204": "c0000000-0000-4000-8000-000000001204",
  "1501": "c0000000-0000-4000-8000-000000001501",
  "2001": "c0000000-0000-4000-8000-000000002001",
  "2002": "c0000000-0000-4000-8000-000000002002",
} as const;

/** A Bogotá calendar slot, minute-aligned to the current minute past the hour. */
function fixtureSlot(offsetDays: number, hour: number, now: number): Date {
  const bogota = new Date(now - BOGOTA_OFFSET_MS);
  const minute = bogota.getUTCMinutes();
  const slot = new Date(bogota);
  slot.setUTCDate(slot.getUTCDate() + offsetDays);
  slot.setUTCHours(hour, minute, 0, 0);
  return new Date(slot.getTime() + BOGOTA_OFFSET_MS);
}

/** PQRS history: one or two per week over 8 weeks, spread across types and routed-to modules. */
const PQRS_FIXTURES = [
  { offsetDays: 49, type: "PQRS-QUE", route: "M5", subject: "Ruido en zona común", status: "closed" },
  { offsetDays: 46, type: "PQRS-PET", route: "M11", subject: "Solicitud certificación de residencia", status: "closed" },
  { offsetDays: 38, type: "PQRS-REC", route: "M5", subject: "Ascensor sin servicio los fines de semana", status: "in_progress" },
  { offsetDays: 34, type: "PQRS-QUE", route: "M21", subject: "Olores en cuarto de basuras", status: "closed" },
  { offsetDays: 26, type: "PQRS-CON", route: "M5", subject: "Publicidad no autorizada en el salón comunal", status: "closed" },
  { offsetDays: 19, type: "PQRS-PET", route: "M11", subject: "Copia del reglamento de propiedad horizontal", status: "closed" },
  { offsetDays: 13, type: "PQRS-QUE", route: "M25", subject: "Filtración en parqueadero nivel 2", status: "in_progress" },
  { offsetDays: 9, type: "PQRS-REC", route: "M5", subject: "Iluminación del parque de juegos", status: "closed" },
  { offsetDays: 5, type: "PQRS-CON", route: "M21", subject: "Recolección de escombros en zona de obra", status: "closed" },
  { offsetDays: 2, type: "PQRS-QUE", route: "M33", subject: "Mascota suelta en las zonas comunes", status: "open" },
  { offsetDays: 1, type: "PQRS-PET", route: "M11", subject: "Constancia de paz y salvo", status: "open" },
] as const;

/** Reservations: confirmed/pending/cancelled past and upcoming, so the window comparison has both sides. */
const RESERVATION_FIXTURES = [
  { id: "res-001", areaId: "area-bbq", offsetDays: -12, status: "confirmed", guestCount: 8 },
  { id: "res-002", areaId: "area-salon", offsetDays: -5, status: "confirmed", guestCount: 30 },
  { id: "res-003", areaId: "area-juegos", offsetDays: -2, status: "cancelled", guestCount: 6 },
  { id: "res-004", areaId: "area-bbq", offsetDays: -1, status: "confirmed", guestCount: 10 },
  { id: "res-005", areaId: "area-salon", offsetDays: 3, status: "pending", guestCount: 24 },
  { id: "res-006", areaId: "area-gym", offsetDays: 5, status: "confirmed", guestCount: 4 },
  { id: "res-007", areaId: "area-bbq", offsetDays: 9, status: "pending", guestCount: 12 },
  { id: "res-008", areaId: "area-salon", offsetDays: 13, status: "rejected", guestCount: 5 },
] as const;

/** Security incidents covering the open states the porteria dashboard counts. */
const INCIDENT_FIXTURES = [
  { id: "inc-001", dayOffset: -7, kind: "incidente", severity: "medium", summary: "Intento ingreso sin autorización parqueadero", status: "en_investigacion" },
  { id: "inc-002", dayOffset: -4, kind: "novedad", severity: "low", summary: "Vehículo mal estacionado en bahía de visitantes", status: "cerrado" },
  { id: "inc-003", dayOffset: -2, kind: "hallazgo", severity: "high", summary: "Extintor vencido en cuarto útiles", status: "en_tramite" },
  { id: "inc-004", dayOffset: -1, kind: "entrega_turno", severity: "low", summary: "Turno nocturno sin novedades", status: "archivado" },
] as const;

/** Dev fixture rows for one coproperty; idempotent and date-relative. */
export async function seedOperationsFixtures(tx: DbTx, copropertyId: string, now = Date.now()): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administración de desarrollo" });
  await ownerInsertCoproperties({
    id: copropertyId,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    displayName: "Conjunto de desarrollo A",
    countryCode: "CO",
  });
  await tx
    .insert(units)
    .values(
      Object.entries(SEED_UNITS).map(([code, id]) => ({
        id,
        copropertyId,
        countryCode: "CO",
        unitCode: `OPS-${code}`,
        unitType: "apartamento",
        kindCode: "apartamento",
      })),
    )
    .onConflictDoNothing();
  const obligations = [
    { id: "obl-001", copropertyId, title: "Renovación póliza todo riesgo", dueDate: "2026-01-15", area: "SEGURO", councilSignatureRequired: true },
    { id: "obl-002", copropertyId, title: "Informe exógena DIAN", dueDate: "2026-03-31", area: "DIAN", councilSignatureRequired: false },
    { id: "obl-003", copropertyId, title: "Certificado bomberitos ascensores", dueDate: "2026-02-10", area: "ASCENSOR", councilSignatureRequired: false },
    { id: "obl-004", copropertyId, title: "Plan anual SST", dueDate: "2026-01-31", area: "SST", councilSignatureRequired: true },
  ];
  await tx.insert(obligation).values(obligations).onConflictDoNothing();

  const pqrsRows = PQRS_FIXTURES.map((row, index) => ({
    id: `pqrs-${String(index + 1).padStart(3, "0")}`,
    copropertyId,
    radicadoNumber: index + 1,
    subject: row.subject,
    typeCode: row.type,
    routedTo: row.route,
    status: row.status,
    createdAt: fixtureSlot(-row.offsetDays, 17, now),
    receivedAt: fixtureSlot(-row.offsetDays, 17, now),
    responseDaysBusiness: 15,
  }));
  await tx.insert(pqrs).values(pqrsRows).onConflictDoNothing();

  // Append-only history (0119): one "created" event per fixture case, only when this coproperty has none yet
  // (same guard as workTaskEvent below), so seeded cases read back with their creation row and the
  // cross-tenant coverage check finds real pqrs_event rows. INSERT is allowed; the trigger blocks change.
  const existingPqrsEvents = await tx
    .select({ seq: pqrsEvent.seq })
    .from(pqrsEvent)
    .where(eq(pqrsEvent.copropertyId, copropertyId))
    .limit(1);
  if (existingPqrsEvents.length === 0) {
    await tx.insert(pqrsEvent).values(
      pqrsRows.map((row) => ({
        copropertyId,
        pqrsId: row.id,
        kind: "created",
        fromStatus: null,
        toStatus: "open",
        actorUserId: DEV_USER_ALPHA,
        occurredAt: row.createdAt,
      })),
    );
  }

  const areas = [
    { id: "area-bbq", copropertyId, name: "Zona BBQ", maxOccupancy: 12, approvalMode: "auto" },
    { id: "area-salon", copropertyId, name: "Salón comunal", maxOccupancy: 40, approvalMode: "manual" },
    { id: "area-juegos", copropertyId, name: "Parque de juegos", maxOccupancy: 25, approvalMode: "auto" },
    { id: "area-gym", copropertyId, name: "Gimnasio", maxOccupancy: 15, approvalMode: "auto" },
  ];
  await tx.insert(commonArea).values(areas).onConflictDoNothing();

  const reservations = RESERVATION_FIXTURES.map((row) => ({
    id: row.id,
    copropertyId,
    areaId: row.areaId,
    unitId: row.id === "res-001" ? SEED_UNITS["1204"] : SEED_UNITS["1501"],
    startsAt: row.id === "res-001" ? seedReservationSlot(now).startsAt : fixtureSlot(row.offsetDays, 18, now),
    endsAt: row.id === "res-001" ? seedReservationSlot(now).endsAt : fixtureSlot(row.offsetDays, 22, now),
    guestCount: row.guestCount,
    status: row.status,
  }));
  await tx.insert(reservation).values(reservations).onConflictDoNothing();

  // M7 RN-7 demo blackout (spec §5/§9 checklist): one maintenance window on the gym, away from the
  // areas the reservation tests book. Fixed id keeps the seed idempotent.
  await tx
    .insert(reservationBlackout)
    .values({
      id: "d0000000-0000-4000-8000-000000000001",
      copropertyId,
      countryCode: "CO",
      areaId: "area-gym",
      startsAt: fixtureSlot(20, 8, now),
      endsAt: fixtureSlot(20, 11, now),
      reason: "Mantenimiento de equipos",
      source: "admin",
      createdByUserId: DEV_USER_ALPHA,
    })
    .onConflictDoNothing();

  // #867: the area window triple is atomic (migration 0141). task-001 is open with a window, so
  // it carries the work_order blackout seeded below; task-004 is done and keeps its past window
  // as history, with no blackout. The others block no reservation.
  const tasks: Array<typeof workTask.$inferInsert> = [
    { id: "task-001", copropertyId, title: "Revisar filtración garaje N2", status: "in_progress", priority: "high", sourceType: "pqrs", sourceId: "pqrs-003", dueAt: fixtureSlot(2, 23, now), areaId: "area-gym", startsAt: fixtureSlot(21, 8, now), endsAt: fixtureSlot(21, 12, now) },
    { id: "task-002", copropertyId, title: "Ronda nocturna torre B", status: "todo", priority: "routine", sourceType: "manual", sourceId: null, dueAt: null },
    { id: "task-003", copropertyId, title: "Mantenimiento preventivo ascensor A", status: "in_review", priority: "routine", sourceType: "preventive_plan", sourceId: null, dueAt: fixtureSlot(6, 23, now) },
    { id: "task-004", copropertyId, title: "Reponer bombillos parque de juegos", status: "done", priority: "routine", sourceType: "manual", sourceId: null, dueAt: fixtureSlot(-3, 23, now), areaId: "area-juegos", startsAt: fixtureSlot(-4, 9, now), endsAt: fixtureSlot(-4, 11, now) },
    { id: "task-005", copropertyId, title: "Fuga de agua en cuarto de basuras", status: "blocked", priority: "emergency", sourceType: "pqrs", sourceId: "pqrs-004", dueAt: fixtureSlot(-1, 23, now) },
  ];
  await tx.insert(workTask).values(tasks).onConflictDoNothing();

  // #867 demo: the open task-001 window as its reservation_blackout row (source='work_order'),
  // the same row syncWorkOrderBlackout writes in production. Fixed id keeps the seed idempotent.
  await tx
    .insert(reservationBlackout)
    .values({
      id: "d0000000-0000-4000-8000-000000000002",
      copropertyId,
      countryCode: "CO",
      areaId: "area-gym",
      startsAt: fixtureSlot(21, 8, now),
      endsAt: fixtureSlot(21, 12, now),
      reason: "Orden de trabajo vigente",
      source: "work_order",
      workTaskId: "task-001",
      createdByUserId: DEV_USER_ALPHA,
    })
    .onConflictDoNothing();

  const existingEvents = await tx
    .select({ seq: workTaskEvent.seq })
    .from(workTaskEvent)
    .where(eq(workTaskEvent.copropertyId, copropertyId))
    .limit(1);
  if (existingEvents.length === 0) {
    const forwardPath: Record<string, string[]> = {
      in_progress: ["in_progress"],
      in_review: ["in_progress", "in_review"],
      done: ["in_progress", "in_review", "done"],
      blocked: ["blocked"],
    };
    const historyRows = tasks.flatMap((task, taskIndex) => {
      const base = -(10 - taskIndex);
      const rows: Array<typeof workTaskEvent.$inferInsert> = [
        {
          copropertyId,
          workTaskId: task.id,
          eventType: "created",
          fromStatus: null,
          toStatus: "todo",
          actorUserId: DEV_USER_ALPHA,
          occurredAt: fixtureSlot(base, 9, now),
        },
      ];
      let from = "todo";
      (forwardPath[task.status] ?? []).forEach((to, stepIndex) => {
        rows.push({
          copropertyId,
          workTaskId: task.id,
          eventType: "status_changed",
          fromStatus: from,
          toStatus: to,
          actorUserId: DEV_USER_ALPHA,
          occurredAt: fixtureSlot(base + stepIndex + 1, 9, now),
        });
        from = to;
      });
      return rows;
    });
    if (historyRows.length > 0) await tx.insert(workTaskEvent).values(historyRows);
  }

  const incidents = INCIDENT_FIXTURES.map((row) => ({
    id: row.id,
    copropertyId,
    kind: row.kind,
    severity: row.severity,
    summary: row.summary,
    status: row.status,
    createdAt: fixtureSlot(row.dayOffset, 22, now),
  }));
  await tx.insert(securityIncident).values(incidents).onConflictDoNothing();

  const sacTickets = [
    { id: "sac-001", copropertyId, tier: "L2", subject: "Demora en respuesta PQRS", status: "escalado" },
    { id: "sac-002", copropertyId, tier: "L2", subject: "Revisión de estados de cuenta", status: "nuevo" },
    { id: "sac-003", copropertyId, tier: "L2", subject: "Solicitud de paz y salvo", status: "nuevo" },
  ];
  await tx.insert(sacTicket).values(sacTickets).onConflictDoNothing();

  const visitorSlots = [
    { dayOffset: 9, hour: 9 },
    { dayOffset: 5, hour: 11 },
    { dayOffset: 3, hour: 16 },
    { dayOffset: 1, hour: 18 },
  ] as const;
  const visitorNames = ["Carlos Méndez", "Ana Lucía Rojas", "Javier Ortiz", "María Fernanda Gil", "Andrés Camargo"];
  const visitors = visitorNames.flatMap((visitorName, personIndex) =>
    visitorSlots.map(({ dayOffset, hour }, slotIndex) => ({
      id: `vis-${String(personIndex * visitorSlots.length + slotIndex + 1).padStart(3, "0")}`,
      copropertyId,
      visitorName,
      checkedInAt: fixtureSlot(dayOffset, hour, now),
    })),
  );
  await tx.insert(visitorLog).values(visitors).onConflictDoNothing();

  const parcels = [
    { id: "pkg-001", copropertyId, recipientUnit: "1204", dayOffset: -6, hour: 11 },
    { id: "pkg-002", copropertyId, recipientUnit: "902", dayOffset: -3, hour: 16 },
    { id: "pkg-003", copropertyId, recipientUnit: "705", dayOffset: -2, hour: 9 },
    { id: "pkg-004", copropertyId, recipientUnit: "1101", dayOffset: -1, hour: 18 },
  ].map((row) => ({
    id: row.id,
    copropertyId,
    recipientUnit: row.recipientUnit,
    receivedAt: fixtureSlot(row.dayOffset, row.hour, now),
  }));
  await tx.insert(parcel).values(parcels).onConflictDoNothing();
}

/**
 * Highest radicado_number among the PQRS fixtures (rows are numbered 1..N in order). The pqrs suite resets
 * fixtures before each test, so the next radicado in coproperty A is this base + 1. Migration 0144 (RF-167)
 * dropped the global id sequences this reset used to setval; radicado assignment never depended on them.
 */
export function fixturePqrsRadicadoBase(): number {
  return PQRS_FIXTURES.length;
}

/** The fixture booking slot, so tests need not hard-code a calendar date. */
export function reservationFixtureSlot(id: string, now = Date.now()): { startsAt: Date; endsAt: Date } {
  if (id === "res-001") return seedReservationSlot(now);
  const row = RESERVATION_FIXTURES.find((fixture) => fixture.id === id);
  if (!row) throw new Error(`unknown reservation fixture: ${id}`);
  return { startsAt: fixtureSlot(row.offsetDays, 18, now), endsAt: fixtureSlot(row.offsetDays, 22, now) };
}

/**
 * Dev and test only. sac_ticket_event is append-only (migration 0121 trigger `sac_ticket_event_append_only`), so
 * the reset disables that trigger around the scoped delete and re-enables it. Plain DELETEs under
 * session_replication_role = replica would need a superuser; the owner connection used by CI/local tests gets 42501
 * (same proven limit as the pqrs_event reset below). Events go first: they reference the tickets.
 */
async function clearSacTicketsOf(tx: DbTx, copropertyId: string): Promise<void> {
  await enterOwnerTenantScope(tx, copropertyId);
  await tx.execute(sql`ALTER TABLE "sac_ticket_event" DISABLE TRIGGER "sac_ticket_event_append_only"`);
  await tx.delete(sacTicketEvent).where(eq(sacTicketEvent.copropertyId, copropertyId));
  await tx.execute(sql`ALTER TABLE "sac_ticket_event" ENABLE TRIGGER "sac_ticket_event_append_only"`);
  await tx.delete(sacTicket).where(eq(sacTicket.copropertyId, copropertyId));
  // Tenant overrides only: the platform defaults (coproperty_id NULL) are migration data and stay.
  await tx.delete(sacSlaPolicy).where(eq(sacSlaPolicy.copropertyId, copropertyId));
  await tx.delete(sacCategory).where(eq(sacCategory.copropertyId, copropertyId));
}

/** Dev/test only: reset operations fixtures. Generated ids are random since migration 0144 (RF-167), so no sequence reset remains. */
export async function resetOperationsFixtures(): Promise<void> {
  assertOwnerHelperAllowed();
  await db.transaction(async (tx) => {
    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    // work_task_event is append-only (migration 0105): its trigger refuses row DELETE for every role, so the history is
    // truncated instead. This test-only reset truncates history for EVERY coproperty, not only DEV_COPROPERTY_A.
    // TRUNCATE is global (not row-level), gestiaph_app does not hold it, and assertOwnerHelperAllowed above must stay intact.
    await tx.execute(sql`truncate "work_task_event"`);

    // pqrs_event is append-only (migration 0119): its BEFORE DELETE trigger refuses every role, so this test-only
    // cleanup disables that trigger (the table owner may) and re-enables it before seeding. Plain DELETEs under
    // session_replication_role = replica would be nicer, but that GUC is superuser-only: the owner connection used
    // by CI/local tests gets 42501 (verified on PG 19). The deletes stay scoped per coproperty below (A, then B).
    await tx.execute(sql`ALTER TABLE "pqrs_event" DISABLE TRIGGER "pqrs_event_immutable"`);

    // Convivencia (0120) is append-only on descargo, sanction and event the same way: disable those three triggers
    // for the scoped A/B deletes below and re-enable them before seeding. Children go before the case (composite FKs).
    await tx.execute(sql`ALTER TABLE "convivencia_descargo" DISABLE TRIGGER "convivencia_descargo_append_only"`);
    await tx.execute(sql`ALTER TABLE "convivencia_sanction" DISABLE TRIGGER "convivencia_sanction_append_only"`);
    await tx.execute(sql`ALTER TABLE "convivencia_event" DISABLE TRIGGER "convivencia_event_append_only"`);
    // parcel_event is append-only (migration 0123) the same way: disable its trigger for the scoped A/B deletes below
    // and re-enable it before seeding, so fixed client_event_id values in the parcel tests survive a rerun.
    await tx.execute(sql`ALTER TABLE "parcel_event" DISABLE TRIGGER "parcel_event_append_only"`);
    for (const table of [convivenciaSanction, convivenciaEvent, convivenciaDescargo, convivenciaHearing, convivenciaCase]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    // sac_ticket and sac_ticket_event are cleared by clearSacTicketsOf (below), so only the plain tables remain.
    await tx.delete(parcelEvent).where(eq(parcelEvent.copropertyId, DEV_COPROPERTY_A));
    // workTask goes before commonArea (#867): work_task_area_fk is ON DELETE RESTRICT, so the
    // orders referencing an area must be gone before the area row can be deleted.
    for (const table of [reservationBlackout, reservation, workTask, commonArea, pqrsEvent, pqrs, securityIncident, obligation, parcel]) {
      await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_A));
    }
    // visitor_log (0124) refuses DELETE via `visitor_log_guard`, and visit_events is append-only via
    // `visit_events_immutable`; disable those triggers (table owner) for the scoped A/B cleanup and re-enable
    // in a finally so the guards are restored even if a DELETE throws.
    await tx.execute(sql`ALTER TABLE "visit_events" DISABLE TRIGGER "visit_events_immutable"`);
    await tx.execute(sql`ALTER TABLE "visitor_log" DISABLE TRIGGER "visitor_log_guard"`);
    try {
      await tx.delete(accessCodes).where(eq(accessCodes.copropertyId, DEV_COPROPERTY_A));
      await tx.delete(visitEvents).where(eq(visitEvents.copropertyId, DEV_COPROPERTY_A));
      await tx.delete(visits).where(eq(visits.copropertyId, DEV_COPROPERTY_A));
      await tx.delete(visitorLog).where(eq(visitorLog.copropertyId, DEV_COPROPERTY_A));
      await tx.delete(visitorDocKey).where(eq(visitorDocKey.copropertyId, DEV_COPROPERTY_A));
      await clearSacTicketsOf(tx, DEV_COPROPERTY_A);
      await enterOwnerTenantScope(tx, DEV_COPROPERTY_B);
      await tx.delete(accessCodes).where(eq(accessCodes.copropertyId, DEV_COPROPERTY_B));
      await tx.delete(reservationBlackout).where(eq(reservationBlackout.copropertyId, DEV_COPROPERTY_B));
      await tx.delete(visitEvents).where(eq(visitEvents.copropertyId, DEV_COPROPERTY_B));
      await tx.delete(visits).where(eq(visits.copropertyId, DEV_COPROPERTY_B));
      for (const table of [convivenciaSanction, convivenciaEvent, convivenciaDescargo, convivenciaHearing, convivenciaCase]) {
        await tx.delete(table).where(eq(table.copropertyId, DEV_COPROPERTY_B));
      }
      await tx.delete(workTask).where(eq(workTask.copropertyId, DEV_COPROPERTY_B));
      await tx.delete(pqrsEvent).where(eq(pqrsEvent.copropertyId, DEV_COPROPERTY_B));
      await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    } finally {
      await tx.execute(sql`ALTER TABLE "visit_events" ENABLE TRIGGER "visit_events_immutable"`);
      await tx.execute(sql`ALTER TABLE "visitor_log" ENABLE TRIGGER "visitor_log_guard"`);
    }
    await tx.delete(workTask).where(eq(workTask.copropertyId, DEV_COPROPERTY_B));
    await tx.delete(pqrsEvent).where(eq(pqrsEvent.copropertyId, DEV_COPROPERTY_B));
    await tx.delete(pqrs).where(eq(pqrs.copropertyId, DEV_COPROPERTY_B));
    await tx.delete(parcelEvent).where(eq(parcelEvent.copropertyId, DEV_COPROPERTY_B));

    await tx.execute(sql`ALTER TABLE "convivencia_descargo" ENABLE TRIGGER "convivencia_descargo_append_only"`);
    await tx.execute(sql`ALTER TABLE "convivencia_sanction" ENABLE TRIGGER "convivencia_sanction_append_only"`);
    await tx.execute(sql`ALTER TABLE "convivencia_event" ENABLE TRIGGER "convivencia_event_append_only"`);


    await clearSacTicketsOf(tx, DEV_COPROPERTY_B);

    await tx.execute(sql`ALTER TABLE "pqrs_event" ENABLE TRIGGER "pqrs_event_immutable"`);
    await tx.execute(sql`ALTER TABLE "parcel_event" ENABLE TRIGGER "parcel_event_append_only"`);

    await enterOwnerTenantScope(tx, DEV_COPROPERTY_A);
    await seedOperationsFixtures(tx, DEV_COPROPERTY_A);
  });
  // RF-166: tenant rows now FK to memberships, so the reset leaves the dev bonds seeded (idempotent)
  // instead of depending on whichever suite ran first in the shared test database.
  await ensureDevMemberships();
}

/** Dev/test fixture: creates the assignee memberships required by work-task tests. */
export async function ensureAssigneeMembersOfA(): Promise<void> {
  const now = new Date();
  await ownerInsertManagementCompanies({ id: DEV_MANAGEMENT_COMPANY_ID, legalName: "Administración de desarrollo" });
  await ownerInsertCoproperties({
    id: DEV_COPROPERTY_A,
    managementCompanyId: DEV_MANAGEMENT_COMPANY_ID,
    displayName: "Conjunto de desarrollo A",
    countryCode: "CO",
  });
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .insert(user)
      .values([
        { id: DEV_USER_THETA, name: "Prueba M11 staff", email: `${DEV_USER_THETA}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
        { id: DEV_USER_IOTA, name: "Prueba M11 contador", email: `${DEV_USER_IOTA}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
        // RF-166: assignSacTicket now validates membership, so the SAC suite's director assignee needs the
        // same seeded membership the work-task assignees get here (dev-store already lists ETA in A).
        { id: DEV_USER_ETA, name: "Prueba director", email: `${DEV_USER_ETA}@test.local`, emailVerified: true, createdAt: now, updatedAt: now },
      ])
      .onConflictDoNothing(),
  );
  await ownerLinkActive(DEV_COPROPERTY_A, DEV_MANAGEMENT_COMPANY_ID);
  await ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .insert(memberships)
      .values([
        { userId: DEV_USER_THETA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["staff"] },
        { userId: DEV_USER_IOTA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["accountant"] },
        { userId: DEV_USER_ETA, copropertyId: DEV_COPROPERTY_A, managementCompanyId: DEV_MANAGEMENT_COMPANY_ID, roles: ["director"] },
      ])
      .onConflictDoNothing(),
  );
}
