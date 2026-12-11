// M24 use cases over the in-memory repository (no database). The double enforces the same rules as migration 0099,
// so these tests cover idempotency, uniqueness, status events and tenant isolation at the port level.
import { beforeEach, describe, expect, test } from "bun:test";
import { MemoryProveedoresRepository } from "./memory-repository.ts";
import type { NewContractRow, NewVendorRow, TenantScope } from "./repository.ts";
import { VENDOR_STATUS_CHANGED_EVENT, VENDOR_STATUS_UNBLOCKED_EVENT } from "./repository.ts";
import {
  createContract,
  createVendor,
  fingerprintOf,
  getVendor,
  listContracts,
  listVendors,
  patchVendor,
  unblockVendor,
  type CreateVendorCommand,
} from "./use-cases.ts";

const CO_A = "11111111-1111-4111-8111-111111111111";
const CO_B = "22222222-2222-4222-8222-222222222222";
const US_A = "00000000-0000-4000-8000-000000000001";
const MC = "33333333-3333-4333-8333-333333333333";

const scopeA: TenantScope = { userId: US_A, copropertyId: CO_A, managementCompanyId: MC };
const scopeB: TenantScope = { userId: US_A, copropertyId: CO_B, managementCompanyId: MC };

const vendorCommand = (over: Partial<CreateVendorCommand> = {}): CreateVendorCommand => ({
  idempotencyKey: "key-vendor-0001",
  taxIdType: "NIT",
  taxId: "900123456",
  name: "Aseo Total SAS",
  category: "aseo",
  ...over,
});

let repo: MemoryProveedoresRepository;

beforeEach(() => {
  repo = new MemoryProveedoresRepository();
  repo.addCoproperty(CO_A, "CO");
  repo.addCoproperty(CO_B, "CO");
});

describe("createVendor", () => {
  test("creates an active vendor in the scope's coproperty with the country of the coproperty", async () => {
    const result = await createVendor(repo, scopeA, vendorCommand());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.created).toBe(true);
    expect(result.value.vendor.status).toBe("active");
    expect(result.value.vendor.countryCode).toBe("CO");
    expect(result.value.vendor.copropertyId).toBe(CO_A);
  });

  test("T-7: replays the same Idempotency-Key and body without a second row", async () => {
    const first = await createVendor(repo, scopeA, vendorCommand());
    const second = await createVendor(repo, scopeA, vendorCommand());
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.value.created).toBe(false);
    expect(second.value.vendor.id).toBe(first.value.vendor.id);
    expect((await listVendors(repo, scopeA, { limit: 50 })).length).toBe(1);
  });

  test("T-7: the same Idempotency-Key with a different body is a conflict", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const other = await createVendor(repo, scopeA, vendorCommand({ name: "Otra SAS", taxId: "800111222" }));
    expect(other).toEqual({ ok: false, code: "idempotency_key_reused" });
  });

  test("T-3: the same tax id twice in one coproperty is refused", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const dup = await createVendor(repo, scopeA, vendorCommand({ idempotencyKey: "key-vendor-0002" }));
    expect(dup).toEqual({ ok: false, code: "tax_identity_taken" });
  });

  test("T-3: the same tax id in another coproperty is allowed (one record per tenant, CFO premise)", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const other = await createVendor(repo, scopeB, vendorCommand());
    expect(other.ok).toBe(true);
  });

  test("T-4: a tax id type outside the country pack is refused", async () => {
    const result = await createVendor(repo, scopeA, vendorCommand({ taxIdType: "RUT" }));
    expect(result).toEqual({ ok: false, code: "tax_id_type_not_allowed" });
  });

  test("a coproperty with no visible row fails closed", async () => {
    const result = await createVendor(repo, { ...scopeA, copropertyId: "44444444-4444-4444-8444-444444444444" }, vendorCommand());
    expect(result).toEqual({ ok: false, code: "coproperty_not_found" });
  });

  test("a country without a pack fails closed", async () => {
    repo.addCoproperty("55555555-5555-4555-8555-555555555555", "XX");
    const result = await createVendor(repo, { ...scopeA, copropertyId: "55555555-5555-4555-8555-555555555555" }, vendorCommand());
    expect(result).toEqual({ ok: false, code: "country_pack_not_found" });
  });
});

describe("patchVendor and the status event (RN-9)", () => {
  test("T-12: suspending writes the status and one vendor.status.changed.v1 event with the reason", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    const result = await patchVendor(repo, scopeA, id, { status: "suspended", statusReason: "póliza vencida" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.status).toBe("suspended");
    expect(result.value.statusReason).toBe("póliza vencida");
    expect(repo.statusEvents).toEqual([
      {
        vendorId: id,
        from: "active",
        to: "suspended",
        reason: "póliza vencida",
        actorUserId: US_A,
        eventType: "vendor.status.changed.v1",
        idempotencyKey: null,
      },
    ]);
    expect(VENDOR_STATUS_CHANGED_EVENT).toBe("vendor.status.changed.v1");
  });

  test("T-12: reactivating clears the reason", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    await patchVendor(repo, scopeA, id, { status: "suspended", statusReason: "x" });
    const back = await patchVendor(repo, scopeA, id, { status: "active" });
    expect(back.ok && back.value.statusReason).toBe(null);
  });

  test("T-12: a suspension without a reason writes nothing", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const result = await patchVendor(repo, scopeA, created.value.vendor.id, { status: "suspended" });
    expect(result).toEqual({ ok: false, code: "status_reason_required" });
    expect(repo.statusEvents).toHaveLength(0);
  });

  test("T-14: a blocked vendor does not return to active", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    await patchVendor(repo, scopeA, id, { status: "blocked", statusReason: "fraude" });
    expect(await patchVendor(repo, scopeA, id, { status: "active" })).toEqual({ ok: false, code: "invalid_status_transition" });
  });

  test("T-2: another coproperty's vendor is not found", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const result = await patchVendor(repo, scopeB, created.value.vendor.id, { contactPhone: "300" });
    expect(result).toEqual({ ok: false, code: "vendor_not_found" });
  });
});

describe("contracts", () => {
  test("T-8: creates a vigente contract with the pack's default currency and stores bigint minor units", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const result = await createContract(repo, scopeA, vendor.value.vendor.id, {
      idempotencyKey: "key-contract-0001",
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      amountMinor: 120_000_000n,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.contract.currency).toBe("COP");
    expect(result.value.contract.amountMinor).toBe(120_000_000n);
    expect(result.value.contract.status).toBe("vigente");
  });

  test("T-2: a contract for another coproperty's vendor is refused (cross-tenant move)", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const result = await createContract(repo, scopeB, vendor.value.vendor.id, {
      idempotencyKey: "key-contract-0002",
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      amountMinor: 1n,
    });
    expect(result).toEqual({ ok: false, code: "vendor_not_found" });
  });

  test("an invalid date range (ends before starts) is refused before any write; same day is accepted", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const result = await createContract(repo, scopeA, vendor.value.vendor.id, {
      idempotencyKey: "key-contract-0003",
      startsOn: "2026-06-01",
      endsOn: "2026-05-31",
      amountMinor: 1n,
    });
    expect(result).toEqual({ ok: false, code: "invalid_input" });
    const sameDay = await createContract(repo, scopeA, vendor.value.vendor.id, {
      idempotencyKey: "key-contract-0004b",
      startsOn: "2026-06-01",
      endsOn: "2026-06-01",
      amountMinor: 1n,
    });
    expect(sameDay.ok).toBe(true);
  });

  test("T-7: a contract replays on the same key and conflicts on a different body", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const id = vendor.value.vendor.id;
    const input = { idempotencyKey: "key-contract-0004", startsOn: "2026-01-01", endsOn: "2026-12-31", amountMinor: 5n };
    const first = await createContract(repo, scopeA, id, input);
    const replay = await createContract(repo, scopeA, id, input);
    expect(first.ok && replay.ok && replay.value.created).toBe(false);
    const conflict = await createContract(repo, scopeA, id, { ...input, amountMinor: 6n });
    expect(conflict).toEqual({ ok: false, code: "idempotency_key_reused" });
  });

  test("T-2: contracts are listed only for a visible vendor", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    expect(await listContracts(repo, scopeB, vendor.value.vendor.id)).toEqual({ ok: false, code: "vendor_not_found" });
    const mine = await listContracts(repo, scopeA, vendor.value.vendor.id);
    expect(mine).toEqual({ ok: true, value: [] });
  });
});

describe("reads are tenant-scoped", () => {
  test("T-2: getVendor and listVendors never return another coproperty's rows", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    expect(await getVendor(repo, scopeB, vendor.value.vendor.id)).toEqual({ ok: false, code: "vendor_not_found" });
    expect(await listVendors(repo, scopeB, { limit: 50 })).toEqual([]);
  });
});

describe("fingerprint", () => {
  test("is stable across key order and distinguishes bigint values", () => {
    expect(fingerprintOf({ a: 1, b: 2n })).toBe(fingerprintOf({ b: 2n, a: 1 }));
    expect(fingerprintOf({ a: 1n })).not.toBe(fingerprintOf({ a: 2n }));
  });
});

describe("unblockVendor (blocked -> active, CEO 2026-12-11)", () => {
  const UNBLOCK_KEY = "key-unblock-0001";

  async function blockedVendorId(): Promise<string> {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    const blocked = await patchVendor(repo, scopeA, id, { status: "blocked", statusReason: "fraude" });
    if (!blocked.ok) throw new Error("fixture");
    return id;
  }

  test("T-15: a non-admin role is refused with forbidden_role and nothing changes", async () => {
    const id = await blockedVendorId();
    const eventsBefore = repo.statusEvents.length;
    for (const role of ["director", "accountant", "presidente_consejo", "staff"]) {
      const result = await unblockVendor(repo, scopeA, id, {
        idempotencyKey: UNBLOCK_KEY,
        actorRoles: [role],
        reason: "motivo válido",
      });
      expect(result).toEqual({ ok: false, code: "forbidden_role" });
    }
    expect(repo.statusEvents).toHaveLength(eventsBefore);
    expect((await getVendor(repo, scopeA, id))).toEqual({ ok: true, value: expect.objectContaining({ status: "blocked" }) });
  });

  test("T-15: an empty or blank reason is refused with reason_required", async () => {
    const id = await blockedVendorId();
    const eventsBefore = repo.statusEvents.length;
    for (const reason of ["", "   ", null, undefined]) {
      const result = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason });
      expect(result).toEqual({ ok: false, code: "reason_required" });
    }
    expect(repo.statusEvents).toHaveLength(eventsBefore);
  });

  test("T-15: admin_ph with a reason unblocks the vendor and writes vendor.status.unblocked.v1 with the reason", async () => {
    const id = await blockedVendorId();
    const result = await unblockVendor(repo, scopeA, id, {
      idempotencyKey: UNBLOCK_KEY,
      actorRoles: ["admin_ph"],
      reason: "  fraude descartado por auditoría  ",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.replayed).toBe(false);
    expect(result.value.vendor.status).toBe("active");
    expect(result.value.vendor.statusReason).toBe(null);
    expect(repo.statusEvents.at(-1)).toEqual({
      vendorId: id,
      from: "blocked",
      to: "active",
      reason: "fraude descartado por auditoría",
      actorUserId: US_A,
      eventType: VENDOR_STATUS_UNBLOCKED_EVENT,
      idempotencyKey: UNBLOCK_KEY,
    });
    expect(VENDOR_STATUS_UNBLOCKED_EVENT).toBe("vendor.status.unblocked.v1");
  });

  test("T-15: a replay with the same key and reason answers the vendor without a second event", async () => {
    const id = await blockedVendorId();
    await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    const eventsAfterFirst = repo.statusEvents.length;
    const replay = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    expect(replay.ok && replay.value.replayed).toBe(true);
    expect(repo.statusEvents).toHaveLength(eventsAfterFirst);
  });

  test("T-15: the same key with a different reason is idempotency_key_reused", async () => {
    const id = await blockedVendorId();
    await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    const other = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "otro" });
    expect(other).toEqual({ ok: false, code: "idempotency_key_reused" });
  });

  test("T-14: an active or suspended vendor cannot be unblocked (invalid_status_transition)", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const active = await unblockVendor(repo, scopeA, created.value.vendor.id, {
      idempotencyKey: UNBLOCK_KEY,
      actorRoles: ["admin_ph"],
      reason: "motivo",
    });
    expect(active).toEqual({ ok: false, code: "invalid_status_transition" });
    await patchVendor(repo, scopeA, created.value.vendor.id, { status: "suspended", statusReason: "póliza" });
    const suspended = await unblockVendor(repo, scopeA, created.value.vendor.id, {
      idempotencyKey: "key-unblock-0002",
      actorRoles: ["admin_ph"],
      reason: "motivo",
    });
    expect(suspended).toEqual({ ok: false, code: "invalid_status_transition" });
  });

  test("T-2: another coproperty's vendor is not found", async () => {
    const id = await blockedVendorId();
    const result = await unblockVendor(repo, scopeB, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    expect(result).toEqual({ ok: false, code: "vendor_not_found" });
  });
});

describe("lost races on the idempotency key (S2)", () => {
  /**
   * Arm `hideNextLookup` after the first create has stored its key. The next key lookup misses, so the insert hits the
   * stored key and loses the unique key race (idempotency_key_taken); the use case then re-reads by key. `lostRaces`
   * counts those losses so each test proves the race branch ran.
   */
  class RaceOnArmedLookup extends MemoryProveedoresRepository {
    hideNextLookup = false;
    lostRaces = 0;
    override async findVendorByIdempotencyKey(scope: TenantScope, key: string) {
      if (this.hideNextLookup) {
        this.hideNextLookup = false;
        return null;
      }
      return super.findVendorByIdempotencyKey(scope, key);
    }
    override async findContractByIdempotencyKey(scope: TenantScope, key: string) {
      if (this.hideNextLookup) {
        this.hideNextLookup = false;
        return null;
      }
      return super.findContractByIdempotencyKey(scope, key);
    }
    override async insertVendor(scope: TenantScope, row: NewVendorRow) {
      const outcome = await super.insertVendor(scope, row);
      if (!outcome.ok && outcome.reason === "idempotency_key_taken") this.lostRaces += 1;
      return outcome;
    }
    override async insertContract(scope: TenantScope, row: NewContractRow) {
      const outcome = await super.insertContract(scope, row);
      if (!outcome.ok && outcome.reason === "idempotency_key_taken") this.lostRaces += 1;
      return outcome;
    }
  }

  test("T-7: a vendor create that lost the key race with an identical body answers the stored vendor (created false)", async () => {
    const r = new RaceOnArmedLookup();
    r.addCoproperty(CO_A, "CO");
    const first = await createVendor(r, scopeA, vendorCommand());
    if (!first.ok) throw new Error("fixture");
    r.hideNextLookup = true;
    const second = await createVendor(r, scopeA, vendorCommand());
    expect(r.lostRaces).toBe(1);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.created).toBe(false);
    expect(second.value.vendor.id).toBe(first.value.vendor.id);
    expect(await listVendors(r, scopeA, { limit: 50 })).toHaveLength(1);
  });

  test("T-7: a vendor create that lost the key race with a different body is idempotency_key_reused", async () => {
    const r = new RaceOnArmedLookup();
    r.addCoproperty(CO_A, "CO");
    const first = await createVendor(r, scopeA, vendorCommand());
    if (!first.ok) throw new Error("fixture");
    r.hideNextLookup = true;
    expect(await createVendor(r, scopeA, vendorCommand({ name: "Otro nombre SAS" }))).toEqual({
      ok: false,
      code: "idempotency_key_reused",
    });
    expect(r.lostRaces).toBe(1);
  });

  test("T-7: a contract create that lost the key race: identical body replays, different body is idempotency_key_reused", async () => {
    const r = new RaceOnArmedLookup();
    r.addCoproperty(CO_A, "CO");
    const vendor = await createVendor(r, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const vendorId = vendor.value.vendor.id;
    const command = { idempotencyKey: "key-contract-race", startsOn: "2026-01-01", endsOn: "2026-12-31", amountMinor: 10n };
    const first = await createContract(r, scopeA, vendorId, command);
    if (!first.ok) throw new Error("fixture");
    r.hideNextLookup = true;
    const replay = await createContract(r, scopeA, vendorId, command);
    expect(r.lostRaces).toBe(1);
    expect(replay.ok && replay.value.created).toBe(false);
    expect(replay.ok && replay.value.contract.id).toBe(first.value.contract.id);
    r.hideNextLookup = true;
    expect(await createContract(r, scopeA, vendorId, { ...command, amountMinor: 11n })).toEqual({
      ok: false,
      code: "idempotency_key_reused",
    });
    expect(r.lostRaces).toBe(2);
  });
});

describe("contract currency (S3)", () => {
  test("T-8: a currency other than the country pack's is refused with invalid_input and nothing is written", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    const result = await createContract(repo, scopeA, vendor.value.vendor.id, {
      idempotencyKey: "key-contract-usd",
      startsOn: "2026-01-01",
      endsOn: "2026-12-31",
      amountMinor: 10n,
      currency: "USD",
    });
    expect(result).toEqual({ ok: false, code: "invalid_input" });
    expect((await listContracts(repo, scopeA, vendor.value.vendor.id))).toEqual({ ok: true, value: [] });
  });
});

/**
 * Makes the unblock replay race deterministic: the first `hideUnblockLookups` early replay lookups miss, so concurrent
 * calls both reach the conditional write. `staleWrites` counts the writes that matched nothing.
 */
class UnblockRaceRepository extends MemoryProveedoresRepository {
  hideUnblockLookups = 0;
  staleWrites = 0;
  override async findUnblockByIdempotencyKey(scope: TenantScope, vendorId: string, key: string) {
    if (this.hideUnblockLookups > 0) {
      this.hideUnblockLookups -= 1;
      return null;
    }
    return super.findUnblockByIdempotencyKey(scope, vendorId, key);
  }
  override async updateVendor(...args: Parameters<MemoryProveedoresRepository["updateVendor"]>) {
    const outcome = await super.updateVendor(...args);
    if (!outcome.ok && outcome.reason === "stale_status") this.staleWrites += 1;
    return outcome;
  }
}

describe("conditional status writes (B1)", () => {
  test("T-15: two concurrent unblocks of one blocked vendor write exactly one event; the loser is invalid_status_transition", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    const blocked = await patchVendor(repo, scopeA, id, { status: "blocked", statusReason: "fraude" });
    if (!blocked.ok) throw new Error("fixture");
    const results = await Promise.all([
      unblockVendor(repo, scopeA, id, { idempotencyKey: "key-race-a-0001", actorRoles: ["admin_ph"], reason: "a" }),
      unblockVendor(repo, scopeA, id, { idempotencyKey: "key-race-b-0001", actorRoles: ["admin_ph"], reason: "b" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.code === "invalid_status_transition")).toHaveLength(1);
    expect(repo.statusEvents.filter((e) => e.eventType === VENDOR_STATUS_UNBLOCKED_EVENT)).toHaveLength(1);
  });

  test("T-15: two concurrent unblocks with the same key and reason: the loser replays the stored vendor and no second event is written", async () => {
    const racing = new UnblockRaceRepository();
    racing.addCoproperty(CO_A, "CO");
    const created = await createVendor(racing, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    const blocked = await patchVendor(racing, scopeA, id, { status: "blocked", statusReason: "fraude" });
    if (!blocked.ok) throw new Error("fixture");
    // Both calls miss the early replay lookup (hidden here), so both plan a write. The second conditional write loses
    // (stale_status) and must take the replay branch (replayed: true), not invalid_status_transition.
    racing.hideUnblockLookups = 2;
    const [a, b] = await Promise.all([
      unblockVendor(racing, scopeA, id, { idempotencyKey: "key-race-replay-0001", actorRoles: ["admin_ph"], reason: "motivo" }),
      unblockVendor(racing, scopeA, id, { idempotencyKey: "key-race-replay-0001", actorRoles: ["admin_ph"], reason: "motivo" }),
    ]);
    expect(racing.staleWrites).toBe(1);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    expect([a.value.replayed, b.value.replayed].filter(Boolean)).toHaveLength(1);
    const winner = a.value.replayed ? b.value : a.value;
    const replayed = a.value.replayed ? a.value : b.value;
    expect(replayed.vendor).toEqual(winner.vendor);
    expect(replayed.vendor.id).toBe(id);
    expect(replayed.vendor.status).toBe("active");
    expect(racing.statusEvents.filter((e) => e.eventType === VENDOR_STATUS_UNBLOCKED_EVENT)).toHaveLength(1);
  });
});
