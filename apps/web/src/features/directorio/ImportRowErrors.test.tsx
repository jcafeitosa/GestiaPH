// The operator sees every refused line of an import, not a count. Static render (no DOM).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { ImportRowErrors } from "./ImportRowErrors.tsx";

describe("ImportRowErrors", () => {
  test("renders one table row per error, with file row, column and message", () => {
    const html = renderToStaticMarkup(
      <ImportRowErrors
        errors={[
          { row: 3, field: "unit_type", message: "Tipo no permitido" },
          { row: 3, field: "floor", message: "Piso no permitido" },
          { row: 5, field: "area_m2", message: "Área no permitida" },
        ]}
      />,
    );
    const body = html.slice(html.indexOf("<tbody"));
    const cells = [...body.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
    expect(cells).toEqual(["3", "unit_type", "Tipo no permitido", "3", "floor", "Piso no permitido", "5", "area_m2", "Área no permitida"]);
  });

  test("renders nothing when there is no row error", () => {
    expect(renderToStaticMarkup(<ImportRowErrors errors={[]} />)).toBe("");
  });

  test("ImportarPage feeds it the rows of the failed request", () => {
    const page = readFileSync(fileURLToPath(new URL("./pages/ImportarPage.tsx", import.meta.url)), "utf8");
    expect(page).toContain("const rowErrors = importRowErrors(mutation.error);");
    expect(page).toContain("<ImportRowErrors errors={rowErrors} />");
  });
});
