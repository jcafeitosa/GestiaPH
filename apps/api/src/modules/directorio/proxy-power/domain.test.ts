import { describe, expect, test } from "bun:test";
import {
  type ProxyPower,
  type ProxyPowerActor,
  type ProxyPowerInput,
  assertGranteeCapacity,
  assertNoOverlap,
  assertValidProxyPowerInput,
  DomainError,
  findActiveProxyPower,
  revokeProxyPower,
} from "./domain";

const COPROPERTY = "cop-1";
const OTHER_COPROPERTY = "cop-2";

// Midnight of the given calendar day in America/Bogota (UTC-5, no DST).
const day = (iso: string) => new Date(`${iso}T05:00:00.000Z`);

const GRANTOR: ProxyPowerActor = { personId: "grantor-1", role: "residente" };
const ADMIN: ProxyPowerActor = { personId: "admin-1", role: "admin_ph" };

function power(overrides: Partial<ProxyPower> = {}): ProxyPower {
  return {
    id: "pp-1",
    copropertyId: COPROPERTY,
    grantorPersonId: "grantor-1",
    granteePersonId: "grantee-1",
    unitId: "unit-101",
    validFrom: day("2026-03-01"),
    validUntil: day("2026-03-31"),
    status: "active",
    ...overrides,
  };
}

function input(overrides: Partial<ProxyPowerInput> = {}): ProxyPowerInput {
  return {
    copropertyId: COPROPERTY,
    grantorPersonId: "grantor-1",
    granteePersonId: "grantee-1",
    unitId: "unit-101",
    validFrom: day("2026-03-01"),
    validUntil: day("2026-03-31"),
    ...overrides,
  };
}

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(DomainError);
    expect((err as DomainError).code).toBe(code);
    return;
  }
  throw new Error(`expected DomainError ${code}`);
}

describe("assertValidProxyPowerInput", () => {
  test("accepts a valid input", () => {
    expect(() => assertValidProxyPowerInput(input())).not.toThrow();
  });

  test("accepts validUntil equal to validFrom (single day)", () => {
    expect(() => assertValidProxyPowerInput(input({ validUntil: day("2026-03-01") }))).not.toThrow();
  });

  test("rejects validUntil before validFrom", () => {
    expectCode(() => assertValidProxyPowerInput(input({ validUntil: day("2026-02-28") })), "invalid_proxy_power");
  });

  test("rejects grantor equal to grantee", () => {
    expectCode(
      () => assertValidProxyPowerInput(input({ granteePersonId: "grantor-1" })),
      "invalid_proxy_power",
    );
  });

  test.each(["copropertyId", "grantorPersonId", "granteePersonId", "unitId"] as const)(
    "rejects empty or blank %s",
    (field) => {
      expectCode(() => assertValidProxyPowerInput(input({ [field]: "   " })), "invalid_proxy_power");
    },
  );

  test("rejects invalid dates", () => {
    expectCode(() => assertValidProxyPowerInput(input({ validFrom: new Date("nope") })), "invalid_proxy_power");
  });
});

describe("findActiveProxyPower", () => {
  const powers = [power()];
  const lookup = { copropertyId: COPROPERTY, granteePersonId: "grantee-1", unitId: "unit-101" };

  test("matches on validFrom day (inclusive start)", () => {
    expect(findActiveProxyPower(powers, { ...lookup, at: day("2026-03-01") })?.id).toBe("pp-1");
  });

  test("matches on validUntil day (inclusive end), including late in the day", () => {
    expect(findActiveProxyPower(powers, { ...lookup, at: day("2026-03-31") })?.id).toBe("pp-1");
    expect(
      findActiveProxyPower(powers, { ...lookup, at: new Date("2026-03-31T23:59:59.999Z") })?.id,
    ).toBe("pp-1");
  });

  test("returns null the day before validFrom", () => {
    expect(findActiveProxyPower(powers, { ...lookup, at: new Date("2026-02-28T23:59:59.999Z") })).toBeNull();
  });

  test("returns null the day after validUntil", () => {
    expect(findActiveProxyPower(powers, { ...lookup, at: day("2026-04-01") })).toBeNull();
  });

  test("normalizes to the Bogota date, not UTC", () => {
    // 2026-04-01T03:00Z is 2026-03-31 22:00 in Bogota: still inside the window.
    expect(findActiveProxyPower(powers, { ...lookup, at: new Date("2026-04-01T03:00:00Z") })?.id).toBe("pp-1");
    // 2026-04-01T05:00Z is 2026-04-01 00:00 in Bogota: outside.
    expect(findActiveProxyPower(powers, { ...lookup, at: new Date("2026-04-01T05:00:00Z") })).toBeNull();
  });

  test("validUntil ending 2026-12-31 Bogota day: valid at 04:59Z on Jan 1 (still Dec 31 in Bogota), not at 06:00Z", () => {
    const yearEnd = [power({ validUntil: day("2026-12-31") })];
    expect(findActiveProxyPower(yearEnd, { ...lookup, at: new Date("2027-01-01T04:59:00Z") })?.id).toBe("pp-1");
    expect(findActiveProxyPower(yearEnd, { ...lookup, at: new Date("2027-01-01T05:00:00Z") })).toBeNull();
    expect(findActiveProxyPower(yearEnd, { ...lookup, at: new Date("2027-01-01T06:00:00Z") })).toBeNull();
  });

  test("ignores revoked powers", () => {
    const revoked = [power({ status: "revoked" })];
    expect(findActiveProxyPower(revoked, { ...lookup, at: day("2026-03-15") })).toBeNull();
  });

  test("ignores powers for another unit or grantee", () => {
    expect(
      findActiveProxyPower(powers, { ...lookup, unitId: "unit-999", at: day("2026-03-15") }),
    ).toBeNull();
    expect(
      findActiveProxyPower(powers, { ...lookup, granteePersonId: "someone-else", at: day("2026-03-15") }),
    ).toBeNull();
  });

  test("never returns a power from another tenant", () => {
    const foreign = [power({ id: "pp-foreign", copropertyId: OTHER_COPROPERTY })];
    expect(findActiveProxyPower(foreign, { ...lookup, at: day("2026-03-15") })).toBeNull();

    const mixed = [...foreign, power({ id: "pp-own" })];
    expect(findActiveProxyPower(mixed, { ...lookup, at: day("2026-03-15") })?.id).toBe("pp-own");
    expect(
      findActiveProxyPower(mixed, { ...lookup, copropertyId: OTHER_COPROPERTY, at: day("2026-03-15") })?.id,
    ).toBe("pp-foreign");
  });

  test("throws proxy_power_ambiguous when more than one active power matches", () => {
    const dup = [power({ id: "a" }), power({ id: "b", grantorPersonId: "grantor-2" })];
    expectCode(
      () => findActiveProxyPower(dup, { ...lookup, at: day("2026-03-15") }),
      "proxy_power_ambiguous",
    );
  });
});

describe("assertNoOverlap", () => {
  test("rejects an overlapping window for the same grantor and unit", () => {
    expectCode(
      () => assertNoOverlap([power()], input({ validFrom: day("2026-03-15"), validUntil: day("2026-04-15") })),
      "proxy_power_overlap",
    );
  });

  test("rejects a window touching the boundary day (inclusive ends)", () => {
    expectCode(
      () => assertNoOverlap([power()], input({ validFrom: day("2026-03-31"), validUntil: day("2026-04-30") })),
      "proxy_power_overlap",
    );
  });

  test("allows the next day after validUntil", () => {
    expect(() =>
      assertNoOverlap([power()], input({ validFrom: day("2026-04-01"), validUntil: day("2026-04-30") })),
    ).not.toThrow();
  });

  test("allows overlap when the existing power is revoked", () => {
    expect(() =>
      assertNoOverlap([power({ status: "revoked" })], input({ validFrom: day("2026-03-15"), validUntil: day("2026-04-15") })),
    ).not.toThrow();
  });

  test("allows overlap for a different grantor on the same unit", () => {
    expect(() =>
      assertNoOverlap([power()], input({ grantorPersonId: "grantor-2", validFrom: day("2026-03-15"), validUntil: day("2026-04-15") })),
    ).not.toThrow();
  });

  test("ignores overlapping powers from another tenant", () => {
    const foreign = [power({ copropertyId: OTHER_COPROPERTY })];
    expect(() =>
      assertNoOverlap(foreign, input({ validFrom: day("2026-03-15"), validUntil: day("2026-04-15") })),
    ).not.toThrow();
  });

  test("ignores the candidate itself when it is already stored", () => {
    expect(() =>
      assertNoOverlap([power()], { ...input(), id: "pp-1" }),
    ).not.toThrow();
  });
});

describe("revokeProxyPower", () => {
  test("sets status to revoked without mutating the original", () => {
    const original = power();
    const revoked = revokeProxyPower(original, COPROPERTY, GRANTOR);
    expect(revoked.status).toBe("revoked");
    expect(revoked.id).toBe(original.id);
    expect(original.status).toBe("active");
  });

  test("allows admin_ph to revoke a power they did not grant", () => {
    expect(revokeProxyPower(power(), COPROPERTY, ADMIN).status).toBe("revoked");
  });

  test("rejects a non-grantor, non-admin actor with forbidden_role", () => {
    const grantee = { personId: "grantee-1", role: "residente" };
    expectCode(() => revokeProxyPower(power(), COPROPERTY, grantee), "forbidden_role");
    const otherAdminLike = { personId: "someone", role: "consejo" };
    expectCode(() => revokeProxyPower(power(), COPROPERTY, otherAdminLike), "forbidden_role");
  });

  test("is idempotent for an already revoked power", () => {
    const revoked = power({ status: "revoked" });
    expect(revokeProxyPower(revoked, COPROPERTY, GRANTOR)).toBe(revoked);
  });

  test("rejects revoking a power from another tenant as not found", () => {
    expectCode(
      () => revokeProxyPower(power({ copropertyId: OTHER_COPROPERTY }), COPROPERTY, ADMIN),
      "proxy_power_not_found",
    );
  });
});

describe("assertGranteeCapacity", () => {
  // Candidate window is a single day unless a test says otherwise.
  const base = {
    copropertyId: COPROPERTY,
    granteePersonId: "grantee-1",
    validFrom: day("2026-03-15"),
    validUntil: day("2026-03-15"),
  };

  test("no limit when maxPowersPerGrantee is undefined", () => {
    const many = ["u1", "u2", "u3"].map((unitId, i) => power({ id: `p${i}`, unitId }));
    expect(() => assertGranteeCapacity(many, { ...base, unitId: "u4" })).not.toThrow();
  });

  test("rejects a new unit when the grantee already represents the maximum", () => {
    const two = ["u1", "u2"].map((unitId, i) => power({ id: `p${i}`, unitId }));
    expectCode(
      () => assertGranteeCapacity(two, { ...base, unitId: "u3", maxPowersPerGrantee: 2 }),
      "proxy_power_limit_exceeded",
    );
  });

  test("allows a unit already represented even at the maximum", () => {
    const two = ["u1", "u2"].map((unitId, i) => power({ id: `p${i}`, unitId }));
    expect(() => assertGranteeCapacity(two, { ...base, unitId: "u1", maxPowersPerGrantee: 2 })).not.toThrow();
  });

  test("counts distinct units valid in the candidate window, ignoring other tenants and revoked powers", () => {
    const mixed = [
      power({ id: "a", unitId: "u1" }),
      power({ id: "b", unitId: "u2", copropertyId: OTHER_COPROPERTY }),
      power({ id: "c", unitId: "u3", status: "revoked" }),
      power({ id: "d", unitId: "u4", validFrom: day("2026-04-01"), validUntil: day("2026-04-30") }),
    ];
    expect(() => assertGranteeCapacity(mixed, { ...base, unitId: "u5", maxPowersPerGrantee: 2 })).not.toThrow();
  });

  test("rejects a future-dated power that exceeds the cap inside the candidate window", () => {
    // Nothing is active on Mar 15, but u1 and u2 both start Apr 10. A candidate for u3
    // covering Mar 15 to Apr 15 would make three units simultaneously on Apr 10.
    const future = [
      power({ id: "f1", unitId: "u1", validFrom: day("2026-04-01"), validUntil: day("2026-04-30") }),
      power({ id: "f2", unitId: "u2", validFrom: day("2026-04-10"), validUntil: day("2026-04-30") }),
    ];
    expectCode(
      () =>
        assertGranteeCapacity(future, {
          ...base,
          unitId: "u3",
          validFrom: day("2026-03-15"),
          validUntil: day("2026-04-15"),
          maxPowersPerGrantee: 2,
        }),
      "proxy_power_limit_exceeded",
    );
  });

  test("allows a future-dated power when the cap holds on every day of the candidate window", () => {
    const future = [power({ id: "f1", unitId: "u1", validFrom: day("2026-04-10"), validUntil: day("2026-04-30") })];
    expect(() =>
      assertGranteeCapacity(future, {
        ...base,
        unitId: "u3",
        validFrom: day("2026-03-15"),
        validUntil: day("2026-04-15"),
        maxPowersPerGrantee: 2,
      }),
    ).not.toThrow();
  });

  test("rejects a non-positive or non-integer limit", () => {
    expectCode(() => assertGranteeCapacity([], { ...base, unitId: "u1", maxPowersPerGrantee: 0 }), "invalid_proxy_power");
    expectCode(() => assertGranteeCapacity([], { ...base, unitId: "u1", maxPowersPerGrantee: 1.5 }), "invalid_proxy_power");
  });
});
