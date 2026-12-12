// Regresion: la API devuelve montos en centavos (plan basic = 290.000 COP = 29000000 centavos).
// Si la division por 100 se pierde, la pagina muestra 29.000.000 en lugar de 290.000.
import { expect, test } from "bun:test";
import { formatCopCents } from "./billing-money.ts";

test("formatCopCents shows 29000000 centavos as 290.000 COP", () => {
  expect(formatCopCents(29000000).replace(/\s/g, " ")).toBe("$ 290.000");
});

test("formatCopCents accepts the string form that bigint columns produce", () => {
  expect(formatCopCents("29000000").replace(/\s/g, " ")).toBe("$ 290.000");
});

test("formatCopCents divides exactly once: 59000000 centavos is not 59.000.000 pesos", () => {
  expect(formatCopCents(59000000).replace(/\s/g, " ")).toBe("$ 590.000");
});
