import { describe, expect, test } from "bun:test";
import { formatMinor } from "./format.ts";
import {
  can,
  canMoveStatus,
  hasErrors,
  isDecommissionReasonValid,
  isIsoDate,
  minorToPesosInput,
  pesosToMinor,
  rolesFor,
  validateDraft,
  type AssetDraft,
  type Capability,
} from "./rules.ts";

describe("money units: *_minor is centavos of COP (COP x 100)", () => {
  test("the form's pesos become centavos when submitted", () => {
    expect(pesosToMinor("1500000")).toBe(150000000);
    expect(pesosToMinor("12,5")).toBe(1250);
    expect(pesosToMinor("12.50")).toBe(1250);
    expect(pesosToMinor("0.01")).toBe(1);
    expect(pesosToMinor("12.345")).toBeNull();
    expect(pesosToMinor("abc")).toBeNull();
  });

  test("stored centavos are shown as pesos when edited", () => {
    expect(minorToPesosInput(150000000)).toBe("1500000");
    expect(minorToPesosInput(125050)).toBe("1250.50");
    expect(minorToPesosInput(1)).toBe("0.01");
    expect(minorToPesosInput(0)).toBe("0");
  });

  test("the display divides by 100 and keeps 2 decimals", () => {
    expect(formatMinor(150000000)).toBe("1.500.000,00");
    expect(formatMinor(1250)).toBe("12,50");
  });
});

const ALL_ROLES = [
  "platform_operator",
  "director",
  "admin_ph",
  "accountant",
  "presidente_consejo",
  "consejero",
  "tesorero_consejo",
  "secretario_consejo",
  "revisor_fiscal",
  "porteria",
  "staff",
  "residente",
  "copropietario",
] as const;

const CAPABILITIES: Capability[] = [
  "view",
  "value",
  "create",
  "edit",
  "changeStatus",
  "decommission",
  "history",
  "linkWork",
  "linkDocument",
  "alerts",
  "report",
  "export",
];

// Expected matrix, written out cell by cell (spec section 3). Keep in step with the API rules.test.ts.
const EXPECTED: Record<Capability, readonly string[]> = {
  view: ["admin_ph", "staff", "accountant"],
  value: ["admin_ph", "accountant"],
  create: ["admin_ph"],
  edit: ["admin_ph"],
  changeStatus: ["admin_ph", "staff"],
  decommission: ["admin_ph"],
  history: ["admin_ph", "staff", "accountant"],
  linkWork: ["admin_ph", "staff"],
  linkDocument: ["admin_ph"],
  alerts: ["admin_ph", "staff"],
  report: ["admin_ph", "accountant", "presidente_consejo", "consejero"],
  export: ["admin_ph", "accountant"],
};

describe("role matrix", () => {
  for (const capability of CAPABILITIES) {
    test(`${capability} is granted only to the expected roles`, () => {
      for (const role of ALL_ROLES) {
        expect(can([role], capability)).toBe(EXPECTED[capability].includes(role));
      }
    });
  }

  test("rolesFor matches the expected lists", () => {
    for (const capability of CAPABILITIES) {
      expect([...rolesFor(capability)].sort()).toEqual([...EXPECTED[capability]].sort());
    }
  });

  test("porteria, residente and copropietario have no capability", () => {
    for (const role of ["porteria", "residente", "copropietario"]) {
      for (const capability of CAPABILITIES) expect(can([role], capability)).toBe(false);
    }
  });

  test("a user with several roles gets the union", () => {
    expect(can(["consejero", "staff"], "changeStatus")).toBe(true);
    expect(can(["consejero", "staff"], "value")).toBe(false);
  });
});

describe("status moves", () => {
  test("operational and maintenance and out of service move between each other", () => {
    expect(canMoveStatus("operational", "in_maintenance")).toBe(true);
    expect(canMoveStatus("operational", "out_of_service")).toBe(true);
    expect(canMoveStatus("in_maintenance", "operational")).toBe(true);
    expect(canMoveStatus("in_maintenance", "out_of_service")).toBe(true);
    expect(canMoveStatus("out_of_service", "operational")).toBe(true);
    expect(canMoveStatus("out_of_service", "in_maintenance")).toBe(true);
  });

  test("no same-state move and decommissioned is terminal", () => {
    expect(canMoveStatus("operational", "operational")).toBe(false);
    for (const to of ["operational", "in_maintenance", "out_of_service", "decommissioned"] as const) {
      expect(canMoveStatus("decommissioned", to)).toBe(false);
    }
  });

  test("nothing moves to decommissioned except through the baja dialog", () => {
    expect(canMoveStatus("operational", "decommissioned")).toBe(false);
    expect(canMoveStatus("in_maintenance", "decommissioned")).toBe(false);
  });
});

const VALID: AssetDraft = {
  asset_code: "ASC-T1-01",
  name: "Ascensor torre 1",
  category: "vertical_transport",
  location_zone: "Torre 1",
  install_date: "2020-03-01",
  warranty_until: "2026-06-01",
  acquisition_value_minor: "150000000",
  useful_life_months: "240",
  value_ref_minor: "",
  responsible_staff_id: "",
  vendor_id: "",
};

describe("draft validation", () => {
  test("a complete draft has no errors", () => {
    expect(hasErrors(validateDraft(VALID, { requireCode: true }))).toBe(false);
  });

  test("code, category and name are checked on create", () => {
    expect(validateDraft({ ...VALID, asset_code: "a" }, { requireCode: true }).asset_code).toBe("code");
    expect(validateDraft({ ...VALID, category: "" }, { requireCode: true }).category).toBe("category");
    expect(validateDraft({ ...VALID, name: "  " }, { requireCode: true }).name).toBe("name");
  });

  test("code is not required on edit", () => {
    expect(validateDraft({ ...VALID, asset_code: "" }, { requireCode: false }).asset_code).toBeUndefined();
  });

  test("warranty cannot end before installation", () => {
    expect(validateDraft({ ...VALID, warranty_until: "2019-01-01" }, { requireCode: true }).warranty_until).toBe("warranty");
  });

  test("values are pesos with at most 2 decimals, non-negative; life is 1 to 1200 months", () => {
    expect(validateDraft({ ...VALID, acquisition_value_minor: "12.5" }, { requireCode: true }).acquisition_value_minor).toBeUndefined();
    expect(validateDraft({ ...VALID, acquisition_value_minor: "12.345" }, { requireCode: true }).acquisition_value_minor).toBe("minor");
    expect(validateDraft({ ...VALID, value_ref_minor: "-1" }, { requireCode: true }).value_ref_minor).toBe("minor");
    expect(validateDraft({ ...VALID, value_ref_minor: "1.500.000" }, { requireCode: true }).value_ref_minor).toBe("minor");
    expect(validateDraft({ ...VALID, useful_life_months: "0" }, { requireCode: true }).useful_life_months).toBe("life");
    expect(validateDraft({ ...VALID, useful_life_months: "1201" }, { requireCode: true }).useful_life_months).toBe("life");
  });

  test("identifiers must be UUIDs when given", () => {
    expect(validateDraft({ ...VALID, vendor_id: "nope" }, { requireCode: true }).vendor_id).toBe("uuid");
    expect(
      hasErrors(validateDraft({ ...VALID, vendor_id: "5f0c2b1e-8a7d-4c3b-9e21-0a1b2c3d4e5f" }, { requireCode: true })),
    ).toBe(false);
  });
});

describe("helpers", () => {
  test("ISO dates must exist on the calendar", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("26-02-28")).toBe(false);
  });

  test("decommission reason is 3 to 500 characters", () => {
    expect(isDecommissionReasonValid("ab")).toBe(false);
    expect(isDecommissionReasonValid("abc")).toBe(true);
    expect(isDecommissionReasonValid("a".repeat(501))).toBe(false);
  });
});
