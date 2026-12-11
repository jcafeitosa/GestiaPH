// M53 deterministic rules (the floor). Pure: no I/O, no clock, no database. The service reads the facts, the clock and the
// velocity count, then calls evaluateRules. The same input always gives the same outcome, and every hold carries a code and
// a readable summary (es-CO) so the council can see why the act was held.
//
// Thresholds are inputs, not constants of the business: the values in FRAUD_RULE_CONFIG are [INFERÊNCIA] placeholders until
// CFO and Legal calibrate them (M53 D-3, Q-5). They sit in one object so that calibration changes one place.
import type { FraudAssessmentBody } from "@gestiaph/contracts/fraud";
import type { FRAUD_ACT_TYPES } from "@gestiaph/contracts/fraud";
import { Role, type RoleId } from "../../auth/roles.ts";

export type ActType = (typeof FRAUD_ACT_TYPES)[number];

export const RULE_TIME_ZONE = "America/Bogota";

export type FraudRuleConfig = {
  /** Business hours in local time (America/Bogota): an act at hour h is inside when startHour <= h < endHour. */
  businessHours: { startHour: number; endHour: number };
  /** Acts of one type by one actor inside this window count as velocity. */
  velocity: { windowMinutes: number; maxActs: number };
  /** A payout to a payee whose account changed this many minutes ago or fewer is held. */
  payoutAfterPayeeChangeMinutes: number;
  /** Value above which an act is held, in COP. An act type without an entry has no value rule. */
  valueThresholdCop: Partial<Record<ActType, number>>;
};

/** [INFERÊNCIA] placeholders for D-3. Replace after CFO and Legal calibration; the tests pin the boundaries, not the values. */
export const FRAUD_RULE_CONFIG: FraudRuleConfig = {
  businessHours: { startHour: 7, endHour: 19 },
  velocity: { windowMinutes: 60, maxActs: 5 },
  payoutAfterPayeeChangeMinutes: 24 * 60,
  valueThresholdCop: {
    "payment.outgoing": 5_000_000,
    "payment.reversal": 2_000_000,
    "billing.charge_waived": 1_000_000,
    "fund.movement": 3_000_000,
  },
};

/** Roles whose acts are checked for a new device and a new IP (M53 FR-03, FR-04). Money and control roles only. */
export const PRIVILEGED_ROLES: readonly RoleId[] = [
  Role.ADMIN_PH,
  Role.DIRECTOR,
  Role.ACCOUNTANT,
  Role.PRESIDENTE_CONSEJO,
  Role.TESORERO_CONSEJO,
  Role.REVISOR_FISCAL,
];

export function isPrivilegedRole(roles: readonly string[]): boolean {
  return roles.some((role) => (PRIVILEGED_ROLES as readonly string[]).includes(role));
}

export type ActFacts = {
  actType: ActType;
  amountCop: number | null;
  /** null = unknown. A payment to an account that is not registered on the payee is held; unknown counts as not registered. */
  payeeAccountRegistered: boolean | null;
  actorIsPrivileged: boolean;
  /** null = unknown. For a privileged actor, unknown counts as new (fail-closed). */
  deviceKnown: boolean | null;
  ipKnown: boolean | null;
  /** Acts of this type by this actor inside the velocity window, computed by the service from the audit table. */
  priorActsInWindow: number;
  /** Minutes since the last bank-change assessment of the payee, computed by the service; null when there is none. */
  minutesSincePayeeChange: number | null;
  occurredAt: Date;
};

export type RuleCode = "FR-01" | "FR-02" | "FR-03" | "FR-04" | "FR-05" | "FR-06" | "FR-07" | "FR-08";

export type RuleResult = {
  code: RuleCode;
  name: string;
  outcome: "hold" | "allow" | "not_applicable";
  summary: string;
};

export type RuleEvaluation = {
  outcome: "hold" | "allow";
  rules: RuleResult[];
  holdCodes: RuleCode[];
};

const NOT_APPLICABLE = "No aplica a este tipo de acto.";

/** Hour and minute of an instant in America/Bogota (UTC-5, no daylight saving). Uses Intl, so the zone is data, not code. */
const bogotaParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: RULE_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function bogotaLocalHourMinute(instant: Date): { hour: number; minute: number } {
  const parts = bogotaParts.formatToParts(instant);
  const hour = Number(parts.find((p) => p.type === "hour")?.value);
  const minute = Number(parts.find((p) => p.type === "minute")?.value);
  return { hour, minute };
}

/** Start of the Bogota calendar day that contains `instant`, as a UTC instant (Bogota is UTC-5 year round). */
export function bogotaDayStart(instant: Date): Date {
  const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: RULE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
  const [y, m, d] = dayFormat.format(instant).split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, 5, 0, 0));
}

/** The eight rules. Each one reads only the facts it names; applicability is decided by the act type. */
export function evaluateRules(facts: ActFacts, config: FraudRuleConfig = FRAUD_RULE_CONFIG): RuleEvaluation {
  const { hour, minute } = bogotaLocalHourMinute(facts.occurredAt);
  const minutesOfDay = hour * 60 + minute;
  const openAt = config.businessHours.startHour * 60;
  const closeAt = config.businessHours.endHour * 60;
  const threshold = config.valueThresholdCop[facts.actType];

  const rules: RuleResult[] = [];

  // FR-01 (RN-3, S-08): any change of the payee's bank account is held until an out-of-band confirmation by another person.
  rules.push({
    code: "FR-01",
    name: "payee_account_change",
    outcome: facts.actType === "vendor.bank_changed" ? "hold" : "not_applicable",
    summary:
      facts.actType === "vendor.bank_changed"
        ? "Cambio de cuenta bancaria del beneficiario: queda retenido hasta confirmarlo fuera de banda con otra persona."
        : NOT_APPLICABLE,
  });

  // FR-02 (RN-2, S-03): a payout must go to an account registered on the payee. Unknown counts as not registered.
  const payoutToUnregistered = facts.actType === "payment.outgoing" && facts.payeeAccountRegistered !== true;
  rules.push({
    code: "FR-02",
    name: "payee_account_unregistered",
    outcome: payoutToUnregistered ? "hold" : "not_applicable",
    summary: payoutToUnregistered
      ? facts.payeeAccountRegistered === null
        ? "No se pudo confirmar que la cuenta de destino esté registrada en el beneficiario."
        : "La cuenta de destino no está registrada en el beneficiario."
      : NOT_APPLICABLE,
  });

  // FR-03 and FR-04 (S-09 and the device and network signals): a privileged actor on a device or IP not known to the system.
  const newDevice = facts.actorIsPrivileged && facts.deviceKnown !== true;
  rules.push({
    code: "FR-03",
    name: "privileged_new_device",
    outcome: newDevice ? "hold" : "allow",
    summary: newDevice
      ? facts.deviceKnown === null
        ? "Rol con privilegios sin dispositivo verificado: la retención queda por defecto."
        : "Rol con privilegios desde un dispositivo nuevo."
      : "Dispositivo conocido o rol sin privilegios.",
  });

  const newIp = facts.actorIsPrivileged && facts.ipKnown !== true;
  rules.push({
    code: "FR-04",
    name: "privileged_new_ip",
    outcome: newIp ? "hold" : "allow",
    summary: newIp
      ? facts.ipKnown === null
        ? "Rol con privilegios sin red verificada: la retención queda por defecto."
        : "Rol con privilegios desde una red nueva."
      : "Red conocida o rol sin privilegios.",
  });

  // FR-05: value above the threshold of the act type. Strictly above holds; equal to the threshold passes.
  let valueOutcome: RuleResult["outcome"] = "not_applicable";
  let valueSummary = NOT_APPLICABLE;
  if (threshold !== undefined) {
    if (facts.amountCop === null) {
      valueOutcome = "hold";
      valueSummary = "El monto no fue informado en un acto con límite de valor: la retención queda por defecto.";
    } else if (facts.amountCop > threshold) {
      valueOutcome = "hold";
      valueSummary = `Monto por encima del límite de su tipo de acto (${threshold} COP).`;
    } else {
      valueOutcome = "allow";
      valueSummary = `Monto dentro del límite de su tipo de acto (${threshold} COP).`;
    }
  }
  rules.push({ code: "FR-05", name: "value_above_threshold", outcome: valueOutcome, summary: valueSummary });

  // FR-06: velocity. With maxActs = 5, four earlier acts in the window let the fifth through; five earlier acts hold the sixth.
  const velocityHold = facts.priorActsInWindow >= config.velocity.maxActs;
  rules.push({
    code: "FR-06",
    name: "velocity",
    outcome: velocityHold ? "hold" : "allow",
    summary: velocityHold
      ? `Demasiados actos del mismo tipo por la misma persona en ${config.velocity.windowMinutes} minutos.`
      : "Ritmo de actos dentro del límite.",
  });

  // FR-07 (horario): outside [startHour, endHour) in America/Bogota. The end minute is excluded: 19:00 holds.
  const outsideHours = minutesOfDay < openAt || minutesOfDay >= closeAt;
  rules.push({
    code: "FR-07",
    name: "outside_business_hours",
    outcome: outsideHours ? "hold" : "allow",
    summary: outsideHours
      ? `Acto fuera del horario de la administración (${config.businessHours.startHour}:00 a ${config.businessHours.endHour}:00, hora de Bogotá).`
      : "Acto dentro del horario de la administración.",
  });

  // FR-08 (S-08 and the payout after a change): a payout soon after the payee's account changed.
  const payoutAfterChange =
    facts.actType === "payment.outgoing" &&
    facts.minutesSincePayeeChange !== null &&
    facts.minutesSincePayeeChange <= config.payoutAfterPayeeChangeMinutes;
  rules.push({
    code: "FR-08",
    name: "payout_after_payee_change",
    outcome: payoutAfterChange ? "hold" : facts.actType === "payment.outgoing" ? "allow" : "not_applicable",
    summary: payoutAfterChange
      ? `Pago a un beneficiario cuya cuenta cambió hace ${facts.minutesSincePayeeChange} minutos.`
      : facts.actType === "payment.outgoing"
        ? "El beneficiario no cambió su cuenta en la ventana de riesgo."
        : NOT_APPLICABLE,
  });

  const holdCodes = rules.filter((r) => r.outcome === "hold").map((r) => r.code);
  return { outcome: holdCodes.length > 0 ? "hold" : "allow", rules, holdCodes };
}

/** Short enum or number features for the AI port (no free text, no PII). Every value is a number or a whitelisted word. */
export function featuresFor(facts: ActFacts, evaluation: RuleEvaluation, config: FraudRuleConfig = FRAUD_RULE_CONFIG) {
  const { hour } = bogotaLocalHourMinute(facts.occurredAt);
  const threshold = config.valueThresholdCop[facts.actType];
  return {
    act_type: facts.actType,
    actor_privileged: facts.actorIsPrivileged ? 1 : 0,
    device_known: tri(facts.deviceKnown),
    ip_known: tri(facts.ipKnown),
    payee_registered: tri(facts.payeeAccountRegistered),
    amount_over_threshold: threshold === undefined ? -1 : facts.amountCop === null ? 2 : facts.amountCop > threshold ? 1 : 0,
    prior_acts_window: facts.priorActsInWindow,
    minutes_since_payee_change: facts.minutesSincePayeeChange ?? -1,
    local_hour: hour,
    rule_holds: evaluation.holdCodes.length,
  };
}

/** Maps true/false/unknown to 1/0/-1 so the AI sees a number and never a free-text "unknown". */
function tri(value: boolean | null): number {
  return value === null ? -1 : value ? 1 : 0;
}

/** Converts a validated request body and server-computed values into rule facts. Keeps the body shape out of the rules. */
export function factsFromBody(
  body: FraudAssessmentBody,
  computed: { actorRoles: readonly string[]; priorActsInWindow: number; minutesSincePayeeChange: number | null; occurredAt: Date },
): ActFacts {
  return {
    actType: body.act_type,
    amountCop: body.amount_cop ?? null,
    payeeAccountRegistered: body.payee_account_registered ?? null,
    actorIsPrivileged: isPrivilegedRole(computed.actorRoles),
    deviceKnown: body.device_known ?? null,
    ipKnown: body.ip_known ?? null,
    priorActsInWindow: computed.priorActsInWindow,
    minutesSincePayeeChange: computed.minutesSincePayeeChange,
    occurredAt: computed.occurredAt,
  };
}
