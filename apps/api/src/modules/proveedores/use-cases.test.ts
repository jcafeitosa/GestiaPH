// M24 use cases over the in-memory repository (no database). The double enforces the same rules as migration 0098,
// so these tests cover idempotency, uniqueness, status events and tenant isolation at the port level.
import { beforeEach, describe, expect, test } from "bun:test";
import { MemoryProveedoresRepository } from "./memory-repository.ts";
import type { TenantScope } from "./repository.ts";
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

  test("replays the same Idempotency-Key and body without a second row", async () => {
    const first = await createVendor(repo, scopeA, vendorCommand());
    const second = await createVendor(repo, scopeA, vendorCommand());
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.value.created).toBe(false);
    expect(second.value.vendor.id).toBe(first.value.vendor.id);
    expect((await listVendors(repo, scopeA, { limit: 50 })).length).toBe(1);
  });

  test("the same Idempotency-Key with a different body is a conflict", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const other = await createVendor(repo, scopeA, vendorCommand({ name: "Otra SAS", taxId: "800111222" }));
    expect(other).toEqual({ ok: false, code: "idempotency_key_reused" });
  });

  test("the same tax id twice in one coproperty is refused", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const dup = await createVendor(repo, scopeA, vendorCommand({ idempotencyKey: "key-vendor-0002" }));
    expect(dup).toEqual({ ok: false, code: "tax_identity_taken" });
  });

  test("the same tax id in another coproperty is allowed (one record per tenant, CFO premise)", async () => {
    await createVendor(repo, scopeA, vendorCommand());
    const other = await createVendor(repo, scopeB, vendorCommand());
    expect(other.ok).toBe(true);
  });

  test("a tax id type outside the country pack is refused", async () => {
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
  test("suspending writes the status and one vendor.status_changed event with the reason", async () => {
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

  test("reactivating clears the reason", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    await patchVendor(repo, scopeA, id, { status: "suspended", statusReason: "x" });
    const back = await patchVendor(repo, scopeA, id, { status: "active" });
    expect(back.ok && back.value.statusReason).toBe(null);
  });

  test("a suspension without a reason writes nothing", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const result = await patchVendor(repo, scopeA, created.value.vendor.id, { status: "suspended" });
    expect(result).toEqual({ ok: false, code: "status_reason_required" });
    expect(repo.statusEvents).toHaveLength(0);
  });

  test("a blocked vendor does not return to active", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const id = created.value.vendor.id;
    await patchVendor(repo, scopeA, id, { status: "blocked", statusReason: "fraude" });
    expect(await patchVendor(repo, scopeA, id, { status: "active" })).toEqual({ ok: false, code: "invalid_status_transition" });
  });

  test("another coproperty's vendor is not found", async () => {
    const created = await createVendor(repo, scopeA, vendorCommand());
    if (!created.ok) throw new Error("fixture");
    const result = await patchVendor(repo, scopeB, created.value.vendor.id, { contactPhone: "300" });
    expect(result).toEqual({ ok: false, code: "vendor_not_found" });
  });
});

describe("contracts", () => {
  test("creates a vigente contract with the pack's default currency and stores bigint minor units", async () => {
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

  test("a contract for another coproperty's vendor is refused (cross-tenant move)", async () => {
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

  test("a contract replays on the same key and conflicts on a different body", async () => {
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

  test("contracts are listed only for a visible vendor", async () => {
    const vendor = await createVendor(repo, scopeA, vendorCommand());
    if (!vendor.ok) throw new Error("fixture");
    expect(await listContracts(repo, scopeB, vendor.value.vendor.id)).toEqual({ ok: false, code: "vendor_not_found" });
    const mine = await listContracts(repo, scopeA, vendor.value.vendor.id);
    expect(mine).toEqual({ ok: true, value: [] });
  });
});

describe("reads are tenant-scoped", () => {
  test("getVendor and listVendors never return another coproperty's rows", async () => {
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

  test("a non-admin role is refused with forbidden_role and nothing changes", async () => {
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

  test("an empty or blank reason is refused with reason_required", async () => {
    const id = await blockedVendorId();
    const eventsBefore = repo.statusEvents.length;
    for (const reason of ["", "   ", null, undefined]) {
      const result = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason });
      expect(result).toEqual({ ok: false, code: "reason_required" });
    }
    expect(repo.statusEvents).toHaveLength(eventsBefore);
  });

  test("admin_ph with a reason unblocks the vendor and writes vendor.status.unblocked.v1 with the reason", async () => {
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

  test("a replay with the same key and reason answers the vendor without a second event", async () => {
    const id = await blockedVendorId();
    await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    const eventsAfterFirst = repo.statusEvents.length;
    const replay = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    expect(replay.ok && replay.value.replayed).toBe(true);
    expect(repo.statusEvents).toHaveLength(eventsAfterFirst);
  });

  test("the same key with a different reason is idempotency_key_reused", async () => {
    const id = await blockedVendorId();
    await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    const other = await unblockVendor(repo, scopeA, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "otro" });
    expect(other).toEqual({ ok: false, code: "idempotency_key_reused" });
  });

  test("an active or suspended vendor cannot be unblocked (invalid_status_transition)", async () => {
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

  test("another coproperty's vendor is not found", async () => {
    const id = await blockedVendorId();
    const result = await unblockVendor(repo, scopeB, id, { idempotencyKey: UNBLOCK_KEY, actorRoles: ["admin_ph"], reason: "motivo" });
    expect(result).toEqual({ ok: false, code: "vendor_not_found" });
  });
});
