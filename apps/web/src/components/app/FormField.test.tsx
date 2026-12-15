// RF-103 (#375): hint and error text must be wired to the control with aria-describedby
// (and aria-invalid), so assistive tech reads them with the field instead of hunting the page.
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FormField } from "./FormField.tsx";

describe("FormField", () => {
  test("describes the control by its hint and error and marks it invalid", () => {
    const html = renderToStaticMarkup(
      <FormField id="correo" label="Correo" hint="Recibes el código aquí." error="Requerido">
        {(control) => <input {...control} />}
      </FormField>,
    );

    expect(html).toContain('for="correo"');
    expect(html).toContain('id="correo"');
    expect(html).toContain('aria-describedby="correo-hint correo-error"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('id="correo-hint"');
    expect(html).toContain('id="correo-error"');
    expect(html).toContain('role="alert"');
  });

  test("without hint or error the control carries no describedby and is not invalid", () => {
    const html = renderToStaticMarkup(
      <FormField id="nombre" label="Nombre">
        {(control) => <input {...control} />}
      </FormField>,
    );

    expect(html).not.toContain("aria-describedby");
    expect(html).toContain('aria-invalid="false"');
  });
});
