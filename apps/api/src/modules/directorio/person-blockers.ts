// M1-8 / D-M1-3: what keeps a person from being anonymized. One read-only query over every source of the inventory in
// docs/specs/modulos/M1-directorio.md (section 5, "Fontes de pendência"). Each reason code here has one row there.
//
// Rules shared by the sources:
// - A state counts unless it is terminal (no transition out of it), so an unknown state blocks.
// - Unit-level rows count when they are dated up to the day the person left that unit. Later rows belong to the next
//   occupant. Dates are compared as UTC day minus one, so a row near midnight counts in every offset west of UTC.
// - A row with no unit and no requester blocks. So does one whose requester cannot be told apart from this person,
//   which happens when the person has no linked login (fail closed).
import { sql, type SQL } from "drizzle-orm";
import type { DbTx } from "../../tenant/rls.ts";

/** Reasons of kind "link": the person has not (provably) left the coproperty. */
const LINK_MESSAGES = {
  unit_link_active: "Tiene un vínculo vigente o futuro con una unidad.",
  unit_history_missing: "No hay registro de una unidad de la que haya salido; no se puede comprobar su estado de cuenta.",
  operational_role_active: "Tiene un rol de administración, consejo o personal en la copropiedad.",
  staff_active: "Es miembro activo del equipo de trabajo.",
  invitation_pending: "Tiene una invitación de acceso pendiente.",
} as const;

/** Reasons of kind "pendency": something is still open between the person, or the unit they left, and the coproperty. */
const PENDENCY_MESSAGES = {
  charge_outstanding: "Hay cobros sin pagar en la unidad.",
  payment_pending: "Hay pagos en proceso.",
  credit_balance: "Hay un saldo a favor sin aplicar.",
  coexistence_case_open: "Hay un proceso de convivencia abierto en la unidad.",
  fine_unverified: "Hay una multa cuyo pago no se puede comprobar.",
  pqrs_open: "Hay una PQRS abierta.",
  support_ticket_open: "Hay una solicitud de soporte sin cerrar.",
  reservation_active: "Hay una reserva pendiente o confirmada que no ha terminado.",
  move_open: "Hay una mudanza sin finalizar.",
  visit_open: "Hay una visita autorizada o en curso.",
  parcel_undelivered: "Hay un paquete sin entregar.",
  asset_custody: "Es responsable de un bien de la copropiedad.",
  signature_pending: "Tiene una firma pendiente.",
  approval_pending: "Tiene una solicitud de aprobación pendiente.",
  task_open: "Tiene una tarea asignada sin terminar.",
} as const;

export type LinkReason = keyof typeof LINK_MESSAGES;
export type PendencyReason = keyof typeof PENDENCY_MESSAGES;
export type PersonBlocker = {
  code: LinkReason | PendencyReason;
  kind: "link" | "pendency";
  message: string;
  count: number;
};

const MESSAGES: Record<LinkReason | PendencyReason, string> = { ...LINK_MESSAGES, ...PENDENCY_MESSAGES };

const utcToday = sql`(now() at time zone 'UTC')::date`;
/** Earliest local day the instant can fall on, for any offset west of UTC. */
const earliestDay = (instant: SQL) => sql`((${instant} at time zone 'UTC')::date - 1)`;

/**
 * Reads every blocker of the person. Run it after the locks of anonymizePerson, in the same transaction: the result is
 * only valid while those locks are held. Every table is read under the tenant policies plus the explicit filter.
 */
export async function findPersonBlockers(
  tx: DbTx,
  copropertyId: string,
  person: { id: string; userId: string | null; email: string | null },
): Promise<PersonBlocker[]> {
  const co = sql`${copropertyId}::uuid`;
  const pid = sql`${person.id}::uuid`;
  const uid = sql`${person.userId}::text`;
  const email = sql`lower(btrim(${person.email}::text))`;

  const isTheirLogin = (login: SQL) => sql`coalesce(${login} = ${uid}, false)`;
  /** The login is linked to another person of the coproperty. */
  const isAnotherPersons = (login: SQL) => sql`exists (select 1 from other_logins o where o.user_id = ${login})`;
  /** The row may be this person's: no login on it, their login, or a login nobody can attribute. */
  const mayBeTheirs = (login: SQL) => sql`case
    when ${login} is null then true
    when ${uid} is not null then ${login} = ${uid}
    else not ${isAnotherPersons(login)} and not exists (select 1 from operational_logins o where o.user_id = ${login})
  end`;
  const heldUpTo = (unit: SQL, day: SQL) =>
    sql`exists (select 1 from held h where h.unit_id = ${unit} and ${day} <= h.left_on)`;
  const isHeld = (unit: SQL) => sql`exists (select 1 from held h where h.unit_id = ${unit})`;
  const theirs = (unit: SQL, day: SQL, login: SQL) =>
    sql`(${isTheirLogin(login)} or ${heldUpTo(unit, day)} or (${unit} is null and ${mayBeTheirs(login)}))`;

  const sources: [LinkReason | PendencyReason, SQL][] = [
    [
      "unit_link_active",
      sql`from unit_membership m where m.coproperty_id = ${co} and m.person_id = ${pid}
            and (m.valid_to is null or m.valid_to >= ${utcToday} - 1)`,
    ],
    ["unit_history_missing", sql`from (select 1) one where not exists (select 1 from held)`],
    ["operational_role_active", sql`from operational_logins o where o.user_id = ${uid}`],
    ["staff_active", sql`from staff_members s where s.coproperty_id = ${co} and s.user_id = ${uid} and s.active`],
    [
      "invitation_pending",
      sql`from membership_invitation i where i.coproperty_id = ${co} and i.status = 'pending' and i.expires_at > now()
            and lower(btrim(i.email)) = ${email}`,
    ],
    [
      "charge_outstanding",
      sql`from billing_charge c where c.coproperty_id = ${co} and c.status <> 'void'
            and (c.status <> 'settled' or c.amount_minor > (
              select coalesce(sum(case a.kind when 'reversal' then -a.amount_minor else a.amount_minor end), 0)
                from payment_allocation a where a.coproperty_id = ${co} and a.charge_id = c.id))
            and ${heldUpTo(sql`c.unit_id`, sql`least(c.period, ${earliestDay(sql`c.created_at`)})`)}`,
    ],
    [
      "payment_pending",
      sql`from payment_intents i where i.coproperty_id = ${co} and i.status not in ('approved','declined','voided','error')
            and ${theirs(sql`i.unit_id`, earliestDay(sql`i.created_at`), sql`i.created_by_user_id`)}`,
    ],
    [
      "credit_balance",
      sql`from payment_settlement s join payment_intents i on i.id = s.payment_intent_id and i.coproperty_id = s.coproperty_id
            where s.coproperty_id = ${co} and s.status <> 'reversed' and s.unapplied_minor > 0
            and ${theirs(sql`i.unit_id`, earliestDay(sql`i.created_at`), sql`i.created_by_user_id`)}`,
    ],
    // No date cut for coexistence cases: opened_at is when the case was opened, not when the facts happened.
    [
      "coexistence_case_open",
      sql`from convivencia_case c where c.coproperty_id = ${co} and c.status <> 'closed' and ${isHeld(sql`c.affected_unit_id`)}`,
    ],
    // Nothing links a fine to a billing_charge, so its payment cannot be proved.
    [
      "fine_unverified",
      sql`from convivencia_case c join convivencia_sanction s on s.case_id = c.id and s.coproperty_id = c.coproperty_id
            where c.coproperty_id = ${co} and c.status = 'closed' and c.outcome <> 'archived' and s.kind = 'multa'
            and ${isHeld(sql`c.affected_unit_id`)}`,
    ],
    [
      "pqrs_open",
      sql`from pqrs p where p.coproperty_id = ${co} and p.status <> 'closed'
            and ${theirs(sql`p.unit_id`, earliestDay(sql`p.received_at`), sql`p.requester_user_id`)}`,
    ],
    // 'resuelto' can go back to 'en_proceso' (sac-policy.ts): only 'cerrado' is terminal.
    [
      "support_ticket_open",
      sql`from sac_ticket t where t.coproperty_id = ${co} and t.status <> 'cerrado' and ${mayBeTheirs(sql`t.requester_user_id`)}`,
    ],
    // reservation has no creation date, so a future booking of the unit counts unless another linked person made it.
    [
      "reservation_active",
      sql`from reservation r where r.coproperty_id = ${co} and r.status not in ('rejected','cancelled') and r.ends_at > now()
            and (${isTheirLogin(sql`r.booked_by_user_id`)}
              or (${isHeld(sql`r.unit_id`)} and not ${isAnotherPersons(sql`r.booked_by_user_id`)})
              or (r.unit_id is null and ${mayBeTheirs(sql`r.booked_by_user_id`)}))`,
    ],
    [
      "move_open",
      sql`from move_request r where r.coproperty_id = ${co} and r.status not in ('rejected','completed','cancelled')
            and ${theirs(sql`r.unit_id`, earliestDay(sql`r.created_at`), sql`r.requested_by`)}`,
    ],
    // A planned visit whose window ended reads as expired (visitor-policy.ts statusAt).
    [
      "visit_open",
      sql`from visits v where v.coproperty_id = ${co} and v.status not in ('checked_out','expired','revoked')
            and (v.status <> 'planned' or v.valid_to > now())
            and (${isTheirLogin(sql`v.host_user_id`)} or ${heldUpTo(sql`v.unit_id`, earliestDay(sql`v.created_at`))})`,
    ],
    // A parcel with no unit id is this person's unless its label is exactly the code of a unit they never held.
    [
      "parcel_undelivered",
      sql`from parcel p where p.coproperty_id = ${co} and p.status not in ('delivered','returned')
            and (${heldUpTo(sql`p.unit_id`, earliestDay(sql`p.received_at`))}
              or (p.unit_id is null
                and exists (select 1 from held h where ${earliestDay(sql`p.received_at`)} <= h.left_on)
                and not exists (select 1 from unit u where u.coproperty_id = ${co} and u.unit_code = p.recipient_unit
                  and not ${isHeld(sql`u.id`)})))`,
    ],
    [
      "asset_custody",
      sql`from assets a where a.coproperty_id = ${co} and a.responsible_staff_id = ${pid} and a.status <> 'decommissioned'`,
    ],
    // sign_signer.person_id and approval_request.owner_person_id are free text: the code stores a login id in the first
    // and the caller's value in the second, so both ids are compared.
    [
      "signature_pending",
      sql`from sign_signer s join sign_envelope e on e.id = s.envelope_id and e.coproperty_id = s.coproperty_id
            where s.coproperty_id = ${co} and s.status not in ('signed','declined') and s.person_id in (${pid}::text, ${uid})
            and e.status not in ('completed','declined','expired','voided') and e.expires_at > now()`,
    ],
    [
      "approval_pending",
      sql`from approval_request r where r.coproperty_id = ${co} and r.status not in ('approved','rejected','expired')
            and r.owner_person_id in (${pid}::text, ${uid})`,
    ],
    ["task_open", sql`from work_task t where t.coproperty_id = ${co} and t.status <> 'done' and t.assignee_user_id = ${uid}`],
  ];

  const rows = (await tx.execute(sql`
    with held as (
      select m.unit_id, max(coalesce(m.valid_to, 'infinity'::date)) as left_on
        from unit_membership m where m.coproperty_id = ${co} and m.person_id = ${pid} group by m.unit_id
    ), other_logins as (
      select p.user_id from person p where p.coproperty_id = ${co} and p.user_id is not null and p.id <> ${pid}
    ), operational_logins as (
      select m.user_id from memberships m where m.coproperty_id = ${co} and not (m.roles <@ array['residente','copropietario']::text[])
    )
    select code, n from (${sql.join(
      sources.map(([code, from]) => sql`select ${code}::text as code, count(*)::int as n ${from}`),
      sql` union all `,
    )}) found where n > 0`)) as unknown as { code: LinkReason | PendencyReason; n: number }[];

  const order = sources.map(([code]) => code);
  return rows
    .map((row) => ({
      code: row.code,
      kind: row.code in LINK_MESSAGES ? ("link" as const) : ("pendency" as const),
      message: MESSAGES[row.code],
      count: Number(row.n),
    }))
    .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
}
