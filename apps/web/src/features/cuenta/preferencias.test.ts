import { describe, expect, test } from "bun:test";
import { PREFERENCIAS_POR_DEFECTO, preferenciasSchema } from "@gestiaph/contracts/preferences";

describe("contrato de preferencias de cuenta", () => {
  test("sin datos usa los valores por defecto", () => {
    expect(preferenciasSchema.parse({})).toEqual(PREFERENCIAS_POR_DEFECTO);
    expect(PREFERENCIAS_POR_DEFECTO).toEqual({
      idioma: "es-CO",
      atajoEnvio: "enter",
      sonido: true,
      notificaciones: true,
    });
  });

  test("idioma fuera de es-CO es rechazado", () => {
    expect(preferenciasSchema.safeParse({ idioma: "pt-BR" }).success).toBe(false);
    expect(preferenciasSchema.safeParse({ idioma: "fr" }).success).toBe(false);
  });

  test("clave desconocida es rechazada (strict)", () => {
    expect(preferenciasSchema.safeParse({ tema: "oscuro" }).success).toBe(false);
  });

  test("atajoEnvio inválido es rechazado", () => {
    expect(preferenciasSchema.safeParse({ atajoEnvio: "tab" }).success).toBe(false);
  });

  test("valor válido es aceptado", () => {
    const valor = { idioma: "es-CO", atajoEnvio: "ctrl-enter", sonido: false, notificaciones: false };
    expect(preferenciasSchema.parse(valor)).toEqual(valor);
  });
});
