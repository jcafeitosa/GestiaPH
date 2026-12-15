import { describe, expect, test } from "bun:test";
import {
  escribirPreferencias,
  leerPreferencias,
  PREFERENCIAS_POR_DEFECTO,
} from "./preferencias.ts";

describe("preferencias de cuenta", () => {
  test("sin dato guardado usa los valores por defecto", () => {
    expect(leerPreferencias(null)).toEqual(PREFERENCIAS_POR_DEFECTO);
    expect(PREFERENCIAS_POR_DEFECTO.idioma).toBe("es-CO");
  });

  test("dato corrupto nunca lanza, cai nos padrões", () => {
    expect(leerPreferencias("{no-json")).toEqual(PREFERENCIAS_POR_DEFECTO);
    expect(leerPreferencias("null")).toEqual(PREFERENCIAS_POR_DEFECTO);
  });

  test("valor fora do conjunto aceito volta ao padrão", () => {
    expect(leerPreferencias(JSON.stringify({ idioma: "fr" }))).toEqual(PREFERENCIAS_POR_DEFECTO);
    expect(leerPreferencias(JSON.stringify({ atajoEnvio: "tab" }))).toEqual(PREFERENCIAS_POR_DEFECTO);
  });

  test("campos ausentes recebem padrão e campos válidos são mantidos", () => {
    const lido = leerPreferencias(JSON.stringify({ sonido: false }));
    expect(lido.sonido).toBe(false);
    expect(lido.notificaciones).toBe(true);
    expect(lido.idioma).toBe("es-CO");
  });

  test("gravar e ler devolve o mesmo valor", () => {
    const valor = { idioma: "pt-BR" as const, atajoEnvio: "ctrl-enter" as const, sonido: false, notificaciones: false };
    expect(leerPreferencias(escribirPreferencias(valor))).toEqual(valor);
  });

  test("gravar valor inválido lança, para nunca salvar lixo", () => {
    expect(() => escribirPreferencias({ idioma: "xx" } as never)).toThrow();
  });
});
