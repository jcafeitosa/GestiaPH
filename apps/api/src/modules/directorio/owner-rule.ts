// M1 RN-4: the copropietario is the titular of a unit; the residente is an occupant and never counts as titular.
// At most one copropietario is vigente (valid_to is null) per unit. The database enforces this with the partial
// unique index unit_membership_one_active_owner (migration 0003); the import checks it first so the refusal
// names the rule instead of surfacing a driver error.

export const OWNER_CONFLICT_REASON = "unit already has an active copropietario (RN-4)";

export type OwnerKey = { documentType: string; documentNumber: string };

export function ownerKey(person: OwnerKey): string {
  return `${person.documentType}:${person.documentNumber}`;
}

/**
 * True when a line would make `owner` the copropietario of a unit whose vigente copropietario is someone else.
 * `activeOwnerKeys` maps unit code to the key of its vigente copropietario; residentes never enter that map.
 * A line without an owner (residente only) never conflicts.
 */
export function isOwnerConflict(
  unitCode: string,
  owner: OwnerKey | null | undefined,
  activeOwnerKeys: ReadonlyMap<string, string>,
): boolean {
  if (!owner) return false;
  const current = activeOwnerKeys.get(unitCode);
  return current !== undefined && current !== ownerKey(owner);
}
