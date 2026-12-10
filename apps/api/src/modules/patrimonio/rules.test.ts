// M23 pure rules: role matrix (spec §3, cell by cell), state machine (RN-3), input validation, CSV and date helpers.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import {
  addDaysIso,
  bogotaIsoDate,
  can,
  type Capability,
  csvCell,
  datesInOrder,
  hasAnyPatrimonioRole,
  isAssignable,
  isIsoDate,
  nextAssetStatus,
  parseAssetPatch,
  parseDecommission,
  parseDocumentLink,
  parseNewAsset,
  parseWorkLink,
  rolesFor,
  STATUS_LABEL_ES_CO,
  WARRANTY_ALERT_DAYS,
} from "./rules.ts";

const CAPABILITIES: Capability[] = ["view", "value", "create", "edit", "changeStatus", "decommission", "history", "linkWork", "linkDocument", "alerts", "report", "export"];

/** Expected grant per role (spec §3, D-9, D-12). Columns in CAPABILITIES order. */
const MATRIX: Record<string, Capability[]> = {
  [Role.ADMIN_PH]: [...CAPABILITIES],
  [Role.STAFF]: ["view", "changeStatus", "history", "linkWork", "alerts"],
  [Role.ACCOUNTANT]: ["view", "value", "history", "report", "export"],
  [Role.PRESIDENTE_CONSEJO]: ["report"],
  [Role.CONSEJERO]: ["report"],
  // No access: porteria, residente, copropietario, and the roles the spec matrix does not list.
  [Role.PORTERIA]: [],
  [Role.RESIDENTE]: [],
  [Role.COPROPIETARIO]: [],
  [Role.DIRECTOR]: [],
  [Role.TESORERO_CONSEJO]: [],
  [Role.SECRETARIO_CONSEJO]: [],
  [Role.REVISOR_FISCAL]: [],
  [Role.PLATFORM_OPERATOR]: [],
};

describe("M23 role matrix, cell by cell", () => {
  for (const [role, granted] of Object.entries(MATRIX)) {
    for (const cap of CAPABILITIES) {
      test(`${role} -> ${cap} is ${granted.includes(cap)}`, () => {
        expect(can([role], cap)).toBe(granted.includes(cap));
      });
    }
  }

  test("a role with no capability at all is refused before any row is read", () => {
    expect(hasAnyPatrimonioRole([Role.PORTERIA])).toBe(false);
    expect(hasAnyPatrimonioRole([Role.RESIDENTE, Role.COPROPIETARIO])).toBe(false);
    expect(hasAnyPatrimonioRole([])).toBe(false);
    expect(hasAnyPatrimonioRole([Role.STAFF])).toBe(true);
  });

  test("capabilities are the union of their roles: a multi-role member gets the union", () => {
    expect(can([Role.PRESIDENTE_CONSEJO, Role.ACCOUNTANT], "value")).toBe(true);
    expect(can([Role.CONSEJERO, Role.STAFF], "changeStatus")).toBe(true);
    expect(can([Role.CONSEJERO, Role.STAFF], "decommission")).toBe(false);
  });

  test("the staff member (jefe de mantenimiento) never reads values or decommissions (§3)", () => {
    expect(can([Role.STAFF], "value")).toBe(false);
    expect(can([Role.STAFF], "decommission")).toBe(false);
    expect(can([Role.STAFF], "edit")).toBe(false);
    expect(rolesFor("decommission")).toEqual([Role.ADMIN_PH]);
  });
});

describe("M23 state machine (RN-3)", () => {
  const states = ["operational", "in_maintenance", "out_of_service", "decommissioned"] as const;
  // Expected target per (from, to): an edge or null. Same-status is a no-op handled by the service, not an edge.
  const EDGES: Record<string, string[]> = {
    operational: ["in_maintenance", "out_of_service"],
    in_maintenance: ["operational", "out_of_service"],
    out_of_service: ["operational", "in_maintenance"],
    decommissioned: [],
  };
  for (const from of states) {
    for (const to of states) {
      test(`${from} -> ${to}`, () => {
        const expected = EDGES[from]!.includes(to) ? to : null;
        expect(nextAssetStatus(from, to)).toBe(expected as never);
      });
    }
  }

  test("decommissioned is terminal and takes no new work", () => {
    expect(isAssignable("decommissioned")).toBe(false);
    expect(isAssignable("out_of_service")).toBe(true);
  });

  test("labels follow D-8: the state is in_maintenance, shown as En mantenimiento", () => {
    expect(STATUS_LABEL_ES_CO.in_maintenance).toBe("En mantenimiento");
    expect(STATUS_LABEL_ES_CO.decommissioned).toBe("Baja");
  });
});

describe("M23 input validation", () => {
  const base = {
    asset_code: "asc-t1-01",
    name: "  Ascensor   torre 1 ",
    category: "vertical_transport",
    location_zone: "Torre 1",
    install_date: "2020-01-15",
    warranty_until: "2025-01-15",
    value_ref_minor: 150000000,
  };

  test("a valid create normalizes the code to upper case and collapses the name", () => {
    const r = parseNewAsset(base);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.assetCode).toBe("ASC-T1-01");
      expect(r.value.name).toBe("Ascensor torre 1");
      expect(r.value.valueRefMinor).toBe(150000000);
      expect(r.value.responsibleStaffId).toBeNull();
    }
  });

  test("*_minor is stored as received: centavos of COP, so one centavo is valid and a fractional centavo is not", () => {
    expect(parseNewAsset({ ...base, value_ref_minor: 1 })).toMatchObject({ ok: true, value: { valueRefMinor: 1 } });
    expect(parseNewAsset({ ...base, value_ref_minor: 0.5 })).toEqual({ ok: false, field: "value_ref_minor" });
  });

  test("a bad code, an unknown category, a negative value and a warranty before install are refused by field", () => {
    expect(parseNewAsset({ ...base, asset_code: "x" })).toEqual({ ok: false, field: "asset_code" });
    expect(parseNewAsset({ ...base, category: "bogus" })).toEqual({ ok: false, field: "category" });
    expect(parseNewAsset({ ...base, value_ref_minor: -1 })).toEqual({ ok: false, field: "value_ref_minor" });
    expect(parseNewAsset({ ...base, value_ref_minor: 1.5 })).toEqual({ ok: false, field: "value_ref_minor" });
    expect(parseNewAsset({ ...base, warranty_until: "2019-12-31" })).toEqual({ ok: false, field: "warranty_until" });
    expect(parseNewAsset({ ...base, install_date: "2026-02-30" })).toEqual({ ok: false, field: "install_date" });
  });

  test("a patch needs at least one key, only known keys, and never decommissioned (baja has its own route)", () => {
    expect(parseAssetPatch({})).toEqual({ ok: false, field: "body" });
    expect(parseAssetPatch({ unknown: 1 })).toEqual({ ok: false, field: "unknown" });
    expect(parseAssetPatch({ status: "decommissioned" })).toEqual({ ok: false, field: "status" });
    expect(parseAssetPatch({ status: "bogus" })).toEqual({ ok: false, field: "status" });
    const ok = parseAssetPatch({ status: "in_maintenance", vendor_id: null });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.keys).toEqual(["status", "vendor_id"]);
      expect(ok.value.patch.vendorId).toBeNull();
      expect(ok.value.patch.status).toBe("in_maintenance");
    }
  });

  test("a null on an optional value clears it; an absent key means unchanged", () => {
    const r = parseAssetPatch({ value_ref_minor: null });
    expect(r.ok && r.value.patch.valueRefMinor).toBeNull();
    const absent = parseAssetPatch({ name: "Nuevo" });
    expect(absent.ok && "valueRefMinor" in absent.value.patch).toBe(false);
  });

  test("decommission needs a reason of 3 to 500 characters; the council approval is optional", () => {
    expect(parseDecommission({ reason: "ab" })).toEqual({ ok: false, field: "reason" });
    const none = parseDecommission({ reason: "Fin de vida útil" });
    expect(none.ok && none.value.councilApprovalId).toBeNull();
    const withCouncil = parseDecommission({ reason: "Fin de vida útil", council_approval_id: "apr-1" });
    expect(withCouncil.ok && withCouncil.value.councilApprovalId).toBe("apr-1");
  });

  test("links take a task id and a document uuid", () => {
    expect(parseWorkLink({})).toEqual({ ok: false, field: "work_task_id" });
    expect(parseWorkLink({ work_task_id: " wt-1 " })).toEqual({ ok: true, value: { workTaskId: "wt-1" } });
    expect(parseDocumentLink({ document_asset_id: "not-a-uuid" })).toEqual({ ok: false, field: "document_asset_id" });
    expect(parseDocumentLink({ document_asset_id: "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA" })).toEqual({
      ok: true,
      value: { documentAssetId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa" },
    });
  });
});

describe("M23 dates and export helpers", () => {
  test("ISO dates are checked for real calendar days", () => {
    expect(isIsoDate("2026-12-10")).toBe(true);
    expect(isIsoDate("2026-02-29")).toBe(false);
    expect(isIsoDate("10/12/2026")).toBe(false);
  });

  test("the warranty window is 60 days (D-10) and addDaysIso crosses month and year boundaries", () => {
    expect(WARRANTY_ALERT_DAYS).toBe(60);
    expect(addDaysIso("2026-12-10", WARRANTY_ALERT_DAYS)).toBe("2027-02-08");
    expect(addDaysIso("2027-12-31", 1)).toBe("2028-01-01");
  });

  test("warranty may not end before installation; a missing date never breaks the order", () => {
    expect(datesInOrder("2020-01-01", "2019-12-31")).toBe(false);
    expect(datesInOrder("2020-01-01", "2020-01-01")).toBe(true);
    expect(datesInOrder(null, "2019-01-01")).toBe(true);
  });

  test("CSV cells quote commas and quotes, and neutralise spreadsheet formulas", () => {
    expect(csvCell("Ascensor, torre 1")).toBe('"Ascensor, torre 1"');
    expect(csvCell('Él dijo "sí"')).toBe('"Él dijo ""sí"""');
    expect(csvCell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell(null)).toBe("");
    expect(csvCell(150)).toBe("150");
  });
});

describe("M23 M5 and M4 input rules", () => {
  test("M5: the alert day is the Bogota calendar day, so 20:00 Bogota is still today there and the next day in UTC", () => {
    expect(bogotaIsoDate(new Date("2026-12-11T01:00:00Z"))).toBe("2026-12-10");
    expect(bogotaIsoDate(new Date("2026-12-11T04:59:59Z"))).toBe("2026-12-10");
    expect(bogotaIsoDate(new Date("2026-12-11T05:00:00Z"))).toBe("2026-12-11");
  });

  test("M4: vendor_id is accepted only as a uuid (no suppliers table yet; the FK to M24 is a spec §16 follow-up)", () => {
    const base = { asset_code: "AS-1", name: "Bomba", category: "pumping", location_zone: "Sótano" };
    expect(parseNewAsset({ ...base, vendor_id: "proveedor-m24" })).toEqual({ ok: false, field: "vendor_id" });
    expect(parseNewAsset({ ...base, vendor_id: 42 })).toEqual({ ok: false, field: "vendor_id" });
    const uuid = "7f1d2c3a-4b5e-4f60-8a71-92b3c4d5e6f7";
    const ok = parseNewAsset({ ...base, vendor_id: uuid });
    expect(ok.ok && ok.value.vendorId).toBe(uuid);
    expect(parseAssetPatch({ vendor_id: "no-es-uuid" })).toEqual({ ok: false, field: "vendor_id" });
  });
});
