// Unit import: a refused .xlsx whose archive expands past the ceiling reaches the user in es-CO, with the reason and the
// way out. fetch is stubbed, so this runs without the API.
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ApiError } from "@/api/client.ts";
import { directorioUnidadesEs } from "@/locales/es-CO/directorio-unidades.ts";
import { IMPORT_ERROR_OVERRIDES } from "./import-errors.ts";
import { importUnitsFile, personasErrorMessage, XLSX_MIME } from "./personas-api.ts";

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

const ARCHIVE_TOO_LARGE_ES =
  "El archivo de Excel supera el tamaño permitido. Elimine las filas y columnas vacías con formato después de los datos, o guárdelo como .csv.";

/** Uploads a workbook and returns the error the server's 422 import_archive_too_large produces. */
async function archiveRefusal(): Promise<unknown> {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ error: "import_archive_too_large", message: "server text" }), {
      status: 422,
      headers: { "content-type": "application/json" },
    })) as typeof fetch;
  const file = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04])], "unidades.xlsx", { type: XLSX_MIME });
  try {
    await importUnitsFile(file);
  } catch (err) {
    return err;
  }
  throw new Error("the import was expected to be refused");
}

describe("import_archive_too_large in the unit import (es-CO)", () => {
  test("the locale catalogue carries the reason and the way out", () => {
    expect(directorioUnidadesEs.errors.codes.import_archive_too_large).toBe(ARCHIVE_TOO_LARGE_ES);
  });

  test("the import page maps the server code to that message, not to the server text", async () => {
    const err = await archiveRefusal();
    expect(personasErrorMessage(err, IMPORT_ERROR_OVERRIDES)).toBe(ARCHIVE_TOO_LARGE_ES);
  });
});

describe("coefficient_sum_invalid in the unit import (es-CO)", () => {
  test("the operator reads why the file was refused, not the generic error", () => {
    const err = new ApiError(422, "coefficient_sum_invalid", "server text");
    expect(personasErrorMessage(err, IMPORT_ERROR_OVERRIDES)).toBe("Los coeficientes deben sumar exactamente 100 %.");
  });
});

describe("ImportarPage reads the shared error map", () => {
  // The page is not rendered here: its error state comes from a mutation that renderToStaticMarkup never runs, and
  // stubbing react-query would leak into the other test files of the run. So the wiring is read from the page source.
  const page = readFileSync(fileURLToPath(new URL("./pages/ImportarPage.tsx", import.meta.url)), "utf8");

  test("imports IMPORT_ERROR_OVERRIDES from import-errors.ts and passes it to personasErrorMessage", () => {
    expect(page).toMatch(/import \{[^}]*\bIMPORT_ERROR_OVERRIDES\b[^}]*\} from "\.\.\/import-errors\.ts";/);
    expect(page).toContain("personasErrorMessage(mutation.error, IMPORT_ERROR_OVERRIDES)");
  });

  test("declares no copy of the map of its own", () => {
    expect(page).not.toMatch(/\b(const|let|var)\s+IMPORT_ERROR_OVERRIDES\b/);
  });
});
