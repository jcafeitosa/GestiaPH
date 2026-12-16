// Conteúdo mínimo de push (RF-178 / #450): validação pura, sem banco.
import { describe, expect, test } from "bun:test";
import { PushContentNotMinimalError, checkPushContent, ensurePushContentMinimal } from "./push-content.ts";

const minimal = { title: "Nuevo aviso en tu conjunto", body: "Ábrelo en la aplicación para ver el detalle." };

describe("push conteúdo mínimo", () => {
  test("mensagem sem dado sensível é aceita", () => {
    expect(checkPushContent(minimal)).toEqual({ ok: true });
    expect(() => ensurePushContentMinimal(minimal)).not.toThrow();
  });

  test("nome exposto é rejeitado", () => {
    const check = checkPushContent({ ...minimal, title: "Aviso de Juan Perez" });
    expect(check).toEqual({ ok: false, kind: "nome", match: "Juan Perez" });
    expect(() => ensurePushContentMinimal({ ...minimal, title: "Aviso de Juan Perez" })).toThrow(
      PushContentNotMinimalError,
    );
  });

  test("unidade exposta é rejeitada", () => {
    const check = checkPushContent({ ...minimal, body: "Pago del apto 101 pendiente" });
    expect(check).toEqual({ ok: false, kind: "unidade", match: "apto 101" });
    expect(() => ensurePushContentMinimal({ ...minimal, body: "Pago del apto 101 pendiente" })).toThrow(
      PushContentNotMinimalError,
    );
  });

  test("valor exposto é rejeitado", () => {
    const check = checkPushContent({ ...minimal, body: "Saldo de $ 150.000 pendente" });
    expect(check).toEqual({ ok: false, kind: "valor", match: "$ 150.000" });
    expect(() => ensurePushContentMinimal({ ...minimal, body: "Saldo de $ 150.000 pendente" })).toThrow(
      PushContentNotMinimalError,
    );
  });

  test("placa exposta é rejeitada", () => {
    const check = checkPushContent({ ...minimal, body: "Vehículo ABC-123 en la portería" });
    expect(check).toEqual({ ok: false, kind: "placa", match: "ABC-123" });
    expect(() => ensurePushContentMinimal({ ...minimal, body: "Vehículo ABC-123 en la portería" })).toThrow(
      PushContentNotMinimalError,
    );
  });

  test("url também é inspecionada", () => {
    const check = checkPushContent({ ...minimal, url: "https://app.example.co/unidad202" });
    expect(check).toEqual({ ok: false, kind: "unidade", match: "unidad202" });
  });
});
