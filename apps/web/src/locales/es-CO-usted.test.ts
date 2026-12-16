import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// RN-1 e T-1 de docs/specs/apps-web.md (spec em #1103): es-CO.ts só em usted, sem tú, tu, te, ti, tuyo ou voseo.
// Fonte: docs/product/marca-gestiaph.md:24. Lista CMO: Shared/GestiaPH/copy-usted/es-CO-tu-para-usted.md.
// \b não serve com letras acentuadas em JS: usa-se lookaround com \p{L} (palavra inteira, com acento).
const palavra = (lista: string) => new RegExp(`(?<![\\p{L}])(${lista})(?![\\p{L}])`, "iu");

// Pronomes e posesivos de tú: tú, tu, tus, te, ti, contigo, vos, tuyo/tuya/tuyos/tuyas.
const PRONOMES_TU = palavra("tú|tu|tus|te|ti|contigo|vos|tuyo|tuya|tuyos|tuyas");

// Voseo: segunda pessoa do singular rioplatense (presente e imperativo).
const VOSEO = palavra(
  "podés|tenés|querés|sabés|necesitás|usás|hacés|ingresás|buscás|sos|ingresá|revisá|intentá|escribí|elegí|pedí|verificá|confirmá|contactá|recargá|volvé|conectate|probá|cargá|guardá|iniciá|cerrá|vení|andá",
);

// Tú sem acento: presente, imperativo e pretérito de segunda pessoa.
const TU_VERBOS = palavra(
  "tienes|puedes|eres|estás|buscas|crees|registraste|recibiste|acabas|quieres|sabes|necesitas|revisa|intenta|verifica|escribe|elige|pide|pídele|usa|recarga|vuelve|conéctate|confírmala|acéptala|contacta|inicia|confirma|ábrelo|ingresa|cierra|entra|sigue|guarda|carga|envía|escoge|llena",
);

const FORMAS_PROHIBIDAS = [PRONOMES_TU, VOSEO, TU_VERBOS];

describe("es-CO.ts (usted)", () => {
  test("ninguna línea usa formas de tú, tuyo, te, ti ni voseo", () => {
    const texto = readFileSync(new URL("./es-CO.ts", import.meta.url), "utf8");
    const ofensivas = texto
      .split("\n")
      .map((linea, i) => ({ linea: i + 1, texto: linea }))
      .filter(({ texto: l }) => FORMAS_PROHIBIDAS.some((re) => re.test(l)));
    expect(ofensivas).toEqual([]);
  });
});
