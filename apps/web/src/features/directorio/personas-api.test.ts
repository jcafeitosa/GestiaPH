// Unit import from the browser: file type, the workbook upload, the clean summary and the row report of a refused file.
// fetch is stubbed, so this runs without the API.
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client.ts";
import { importRowErrors, importUnitsFile, isXlsxFile, XLSX_MIME } from "./personas-api.ts";

const originalFetch = globalThis.fetch;

// Bun has no localStorage; the request helper reads the active coproperty from it. Restored after this file: the other
// files of the run install their own.
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
});

afterAll(() => {
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

type Sent = { contentType: string | null; body: unknown };

/** Answers every request with `status` and `body`, and records what was sent. */
function stubFetch(status: number, body: unknown, sent: Sent[]): void {
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ contentType: new Headers(init?.headers).get("content-type"), body: init?.body });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

const cleanImport = {
  inserted: 2,
  updated: 0,
  failed: [],
  persons: 1,
  memberships: 2,
  coefficient_version_id: null,
  coefficient_sum: null,
};

describe("isXlsxFile", () => {
  test("accepts a workbook by its name or its declared type, and not CSV", () => {
    expect(isXlsxFile(new File(["x"], "unidades.XLSX"))).toBe(true);
    expect(isXlsxFile(new File(["x"], "carga", { type: XLSX_MIME }))).toBe(true);
    expect(isXlsxFile(new File(["x"], "unidades.csv", { type: "text/csv" }))).toBe(false);
  });
});

describe("importUnitsFile", () => {
  test("uploads an .xlsx file as a workbook and maps the clean summary", async () => {
    const sent: Sent[] = [];
    stubFetch(201, cleanImport, sent);
    const summary = await importUnitsFile(new File(["PK"], "unidades.xlsx", { type: XLSX_MIME }));
    expect(sent[0]?.contentType).toBe(XLSX_MIME);
    expect(summary).toEqual({
      inserted: 2,
      updated: 0,
      persons: 1,
      memberships: 2,
      coefficientSum: null,
      coefficientVersionId: null,
    });
  });

  test("uploads a CSV file as text", async () => {
    const sent: Sent[] = [];
    stubFetch(201, cleanImport, sent);
    await importUnitsFile(new File(["unit_code,unit_type\n101,casa\n"], "unidades.csv", { type: "text/csv" }));
    expect(sent[0]?.contentType).toBe("text/csv");
    expect(sent[0]?.body).toBe("unit_code,unit_type\n101,casa\n");
  });

  test("a refused file rejects with its row report, which importRowErrors reads", async () => {
    const sent: Sent[] = [];
    stubFetch(
      422,
      {
        error: "import_rows_invalid",
        errors: [
          { row: 3, field: "unit_type", message: "Tipo de unidad debe ser apartamento, casa, local, parqueadero o deposito" },
          { row: 5, field: "area_m2", message: "Área debe ser un número positivo" },
        ],
      },
      sent,
    );
    const error = await importUnitsFile(new File(["x"], "unidades.xlsx", { type: XLSX_MIME })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(importRowErrors(error)).toEqual([
      { row: 3, field: "unit_type", message: "Tipo de unidad debe ser apartamento, casa, local, parqueadero o deposito" },
      { row: 5, field: "area_m2", message: "Área debe ser un número positivo" },
    ]);
  });

  test("a success body that does not match the contract is rejected, not shown as a count", async () => {
    stubFetch(201, { inserted: 2 }, []);
    await expect(importUnitsFile("unit_code,unit_type\n101,casa\n")).rejects.toThrow("malformed import response");
  });
});
