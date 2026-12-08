import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";

export type ApprovalQuorum = "double" | "triple" | "plenary";

export type ApprovalRecord = {
  id: string;
  copropertyId: string;
  title: string;
  amountCop: number | null;
  quorum: ApprovalQuorum;
  votes_required: number;
  votes_cast: number;
  status: "pending" | "approved" | "rejected";
  module_ref: "M36" | "M32" | "M10";
};

export type RendicionPeriod = {
  period: string;
  copropertyId: string;
  status: "draft" | "open" | "closed";
  prestacion_administradora_required: boolean;
};

export type MonthCloseSnapshot = {
  period: string;
  copropertyId: string;
  bank_reconciled: boolean;
  wompi_matched: boolean;
  ledger_closed: boolean;
};

export type ObligationRecord = {
  id: string;
  copropertyId: string;
  title: string;
  due_date: string;
  area: "SST" | "DIAN" | "SEGURO" | "ASCENSOR" | "LEGAL";
  council_signature_required: boolean;
};

export type PqrsRecord = {
  id: string;
  copropertyId: string;
  subject: string;
  type_code: string;
  routed_to: "M5" | "M11" | "M21" | "M25" | "M33";
  status: "open" | "in_progress" | "closed";
  created_at: string;
};

export type CommonArea = {
  id: string;
  copropertyId: string;
  name: string;
  max_occupancy: number;
  approval_mode: "auto" | "manual";
};

export type Reservation = {
  id: string;
  copropertyId: string;
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
  status: "pending" | "confirmed" | "rejected" | "cancelled";
};

export type WorkTask = {
  id: string;
  copropertyId: string;
  title: string;
  status: "todo" | "in_progress" | "in_review" | "done" | "blocked";
  priority: "routine" | "high" | "emergency";
  source_type:
    | "manual"
    | "pqrs"
    | "mqtt"
    | "inspection"
    | "preventive_plan";
  source_id: string | null;
  due_at: string | null;
};

export type SecurityIncident = {
  id: string;
  copropertyId: string;
  kind: "novedad" | "incidente" | "hallazgo" | "entrega_turno";
  severity: "low" | "medium" | "high" | "critical";
  summary: string;
  status:
    | "radicado"
    | "en_investigacion"
    | "en_tramite"
    | "cerrado"
    | "archivado";
  created_at: string;
};

export type SacTicket = {
  id: string;
  copropertyId: string;
  tier: "L2";
  subject: string;
  status: "open" | "escalated";
};

export type VisitorLog = {
  id: string;
  copropertyId: string;
  visitor_name: string;
  checked_in_at: string;
};

export type ParcelPending = {
  id: string;
  copropertyId: string;
  recipient_unit: string;
  received_at: string;
};

export type VendorBidSession = {
  token: string;
  copropertyId: string;
  title: string;
  closes_at: string;
};

const approvals: ApprovalRecord[] = [
  {
    id: "appr-001",
    copropertyId: DEV_COPROPERTY_A,
    title: "Pago vigilancia Noviembre 2025",
    amountCop: 18_500_000,
    quorum: "double",
    votes_required: 2,
    votes_cast: 1,
    status: "pending",
    module_ref: "M36",
  },
  {
    id: "appr-002",
    copropertyId: DEV_COPROPERTY_A,
    title: "Aprobación rendición Q3 2025",
    amountCop: null,
    quorum: "plenary",
    votes_required: 5,
    votes_cast: 3,
    status: "pending",
    module_ref: "M32",
  },
];

const rendiciones: RendicionPeriod[] = [
  {
    period: "2025-Q3",
    copropertyId: DEV_COPROPERTY_A,
    status: "open",
    prestacion_administradora_required: true,
  },
];

const monthClose: MonthCloseSnapshot[] = [
  {
    period: "2025-11",
    copropertyId: DEV_COPROPERTY_A,
    bank_reconciled: false,
    wompi_matched: true,
    ledger_closed: false,
  },
];

const obligations: ObligationRecord[] = [
  {
    id: "obl-001",
    copropertyId: DEV_COPROPERTY_A,
    title: "Renovación póliza todo riesgo",
    due_date: "2026-01-15",
    area: "SEGURO",
    council_signature_required: true,
  },
  {
    id: "obl-002",
    copropertyId: DEV_COPROPERTY_A,
    title: "Informe exógena DIAN",
    due_date: "2026-03-31",
    area: "DIAN",
    council_signature_required: false,
  },
];

const pqrs: PqrsRecord[] = [
  {
    id: "pqrs-001",
    copropertyId: DEV_COPROPERTY_A,
    subject: "Ruido en zona común",
    type_code: "PQRS-QUE",
    routed_to: "M5",
    status: "open",
    created_at: "2025-12-01T10:00:00.000Z",
  },
];

const commonAreas: CommonArea[] = [
  {
    id: "area-bbq",
    copropertyId: DEV_COPROPERTY_A,
    name: "Zona BBQ",
    max_occupancy: 12,
    approval_mode: "auto",
  },
  {
    id: "area-salon",
    copropertyId: DEV_COPROPERTY_A,
    name: "Salón comunal",
    max_occupancy: 40,
    approval_mode: "manual",
  },
];

const reservations: Reservation[] = [
  {
    id: "res-001",
    copropertyId: DEV_COPROPERTY_A,
    area_id: "area-bbq",
    unit_id: "1204",
    starts_at: "2025-12-15T18:00:00.000Z",
    ends_at: "2025-12-15T22:00:00.000Z",
    guest_count: 8,
    status: "confirmed",
  },
];

const workTasks: WorkTask[] = [
  {
    id: "task-001",
    copropertyId: DEV_COPROPERTY_A,
    title: "Revisar filtración garaje N2",
    status: "in_progress",
    priority: "high",
    source_type: "pqrs",
    source_id: "pqrs-001",
    due_at: "2025-12-12T23:59:59.000Z",
  },
  {
    id: "task-002",
    copropertyId: DEV_COPROPERTY_A,
    title: "Ronda nocturna torre B",
    status: "todo",
    priority: "routine",
    source_type: "manual",
    source_id: null,
    due_at: null,
  },
];

const securityIncidents: SecurityIncident[] = [
  {
    id: "inc-001",
    copropertyId: DEV_COPROPERTY_A,
    kind: "incidente",
    severity: "medium",
    summary: "Intento ingreso sin autorización parqueadero",
    status: "en_investigacion",
    created_at: "2025-12-07T22:10:00.000Z",
  },
];

const sacTickets: SacTicket[] = [
  {
    id: "sac-001",
    copropertyId: DEV_COPROPERTY_A,
    tier: "L2",
    subject: "Demora en respuesta PQRS",
    status: "open",
  },
];

const visitors: VisitorLog[] = [
  {
    id: "vis-001",
    copropertyId: DEV_COPROPERTY_A,
    visitor_name: "Carlos Méndez",
    checked_in_at: "2025-12-08T14:00:00.000Z",
  },
];

const parcels: ParcelPending[] = [
  {
    id: "pkg-001",
    copropertyId: DEV_COPROPERTY_A,
    recipient_unit: "1204",
    received_at: "2025-12-08T11:30:00.000Z",
  },
];

const vendorBid: VendorBidSession = {
  token: "demo-vendor-bid-token-a",
  copropertyId: DEV_COPROPERTY_A,
  title: "Mantenimiento ascensores 2026",
  closes_at: "2026-01-20T23:59:59.000Z",
};

function scope<T extends { copropertyId: string }>(
  rows: T[],
  copropertyId: string,
): T[] {
  return rows.filter((r) => r.copropertyId === copropertyId);
}

export function listApprovals(copropertyId: string): ApprovalRecord[] {
  return scope(approvals, copropertyId);
}

export function countPendingApprovals(copropertyId: string): number {
  return listApprovals(copropertyId).filter((a) => a.status === "pending")
    .length;
}

export function castApprovalVote(
  copropertyId: string,
  approvalId: string,
): ApprovalRecord | null {
  const row = approvals.find(
    (a) => a.id === approvalId && a.copropertyId === copropertyId,
  );
  if (!row || row.status !== "pending") return null;
  row.votes_cast += 1;
  if (row.votes_cast >= row.votes_required) row.status = "approved";
  return row;
}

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

export function getMonthClose(
  copropertyId: string,
  period: string,
): MonthCloseSnapshot | null {
  return (
    monthClose.find(
      (m) => m.copropertyId === copropertyId && m.period === period,
    ) ?? null
  );
}

export function listObligations(copropertyId: string): ObligationRecord[] {
  return scope(obligations, copropertyId);
}

export function listPqrs(copropertyId: string): PqrsRecord[] {
  return scope(pqrs, copropertyId);
}

export function createPqrs(
  copropertyId: string,
  subject: string,
  type_code: string,
  routed_to: PqrsRecord["routed_to"],
): PqrsRecord {
  const row: PqrsRecord = {
    id: `pqrs-${String(pqrs.length + 1).padStart(3, "0")}`,
    copropertyId,
    subject,
    type_code,
    routed_to,
    status: "open",
    created_at: new Date().toISOString(),
  };
  pqrs.push(row);
  return row;
}

function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function listCommonAreas(copropertyId: string): CommonArea[] {
  return scope(commonAreas, copropertyId);
}

export function listReservations(copropertyId: string): Reservation[] {
  return scope(reservations, copropertyId);
}

export type ReservationCreateInput = {
  area_id: string;
  unit_id: string;
  starts_at: string;
  ends_at: string;
  guest_count: number;
};

export function createReservation(
  copropertyId: string,
  input: ReservationCreateInput,
): { ok: true; reservation: Reservation } | { ok: false; code: "overlap" | "capacity" | "unknown_area" } {
  const area = commonAreas.find(
    (a) => a.id === input.area_id && a.copropertyId === copropertyId,
  );
  if (!area) return { ok: false, code: "unknown_area" };
  if (input.guest_count > area.max_occupancy) return { ok: false, code: "capacity" };

  const conflict = reservations.some(
    (r) =>
      r.copropertyId === copropertyId &&
      r.area_id === input.area_id &&
      r.status !== "cancelled" &&
      r.status !== "rejected" &&
      rangesOverlap(input.starts_at, input.ends_at, r.starts_at, r.ends_at),
  );
  if (conflict) return { ok: false, code: "overlap" };

  const row: Reservation = {
    id: `res-${String(reservations.length + 1).padStart(3, "0")}`,
    copropertyId,
    area_id: input.area_id,
    unit_id: input.unit_id,
    starts_at: input.starts_at,
    ends_at: input.ends_at,
    guest_count: input.guest_count,
    status: area.approval_mode === "auto" ? "confirmed" : "pending",
  };
  reservations.push(row);
  return { ok: true, reservation: row };
}

export function listWorkTasks(copropertyId: string): WorkTask[] {
  return scope(workTasks, copropertyId);
}

export function updateWorkTaskStatus(
  copropertyId: string,
  taskId: string,
  status: WorkTask["status"],
): WorkTask | null {
  const row = workTasks.find(
    (t) => t.id === taskId && t.copropertyId === copropertyId,
  );
  if (!row) return null;
  row.status = status;
  return row;
}

export function listSecurityIncidents(
  copropertyId: string,
): SecurityIncident[] {
  return scope(securityIncidents, copropertyId);
}

export function createSecurityIncident(
  copropertyId: string,
  input: {
    kind: SecurityIncident["kind"];
    severity: SecurityIncident["severity"];
    summary: string;
  },
): SecurityIncident {
  const row: SecurityIncident = {
    id: `inc-${String(securityIncidents.length + 1).padStart(3, "0")}`,
    copropertyId,
    kind: input.kind,
    severity: input.severity,
    summary: input.summary.trim(),
    status: "radicado",
    created_at: new Date().toISOString(),
  };
  securityIncidents.push(row);
  return row;
}

export function listSacTickets(copropertyId: string): SacTicket[] {
  return scope(sacTickets, copropertyId);
}

export function listVisitors(copropertyId: string): VisitorLog[] {
  return scope(visitors, copropertyId);
}

export function listParcels(copropertyId: string): ParcelPending[] {
  return scope(parcels, copropertyId);
}

export function getVendorBidByToken(
  token: string,
): VendorBidSession | null {
  return vendorBid.token === token ? vendorBid : null;
}

export function portalTransparenciaNivel(copropertyId: string): string | null {
  if (copropertyId !== DEV_COPROPERTY_A) return null;
  return "estandar";
}

export function resetDomainFixtures(): void {
  approvals.forEach((a) => {
    if (a.id === "appr-001") {
      a.votes_cast = 1;
      a.status = "pending";
    }
    if (a.id === "appr-002") {
      a.votes_cast = 3;
      a.status = "pending";
    }
  });
  while (pqrs.length > 1) pqrs.pop();
  if (pqrs[0]) {
    pqrs[0].type_code = "PQRS-QUE";
    pqrs[0].routed_to = "M5";
  }
  while (reservations.length > 1) reservations.pop();
  while (securityIncidents.length > 1) securityIncidents.pop();
}