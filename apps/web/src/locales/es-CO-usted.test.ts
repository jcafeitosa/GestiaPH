import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Marca GestiaPH (docs/product/marca-gestiaph.md:24): tratamento usted em es-CO.ts.
// Lista CMO: /Users/jcafeitosa/OpenBot/Shared/GestiaPH/copy-usted/es-CO-tu-para-usted.md
const TU_FORMS =
  /\b(tú|tu|tus|te|ti|contigo|tienes|puedes|eres|estás|buscas|crees|registraste|recibiste|acabas|quieres|sabes|necesitas|revisa|intenta|verifica|escribe|elige|pide|pídele|usa|recarga|vuelve|conéctate|confírmala|acéptala|contacta|inicia|confirma|ábrelo)\b/iu;

describe("es-CO.ts (usted)", () => {
  test("ninguna línea usa formas de tú", () => {
    const texto = readFileSync(new URL("./es-CO.ts", import.meta.url), "utf8");
    const ofensivas = texto
      .split("\n")
      .map((linea, i) => ({ linea: i + 1, texto: linea }))
      .filter(({ texto: l }) => TU_FORMS.test(l));
    expect(ofensivas).toEqual([]);
  });
});
