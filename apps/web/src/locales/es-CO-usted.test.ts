import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

// Regra: es-CO.ts só em usted, sem tú, tu, te, ti, tuyo ou voseo.
// Fonte: docs/product/marca-gestiaph.md:24 ("Tratamiento: usted"). Não há RN-/T- em docs/specs/apps-web.md no main; a regra vem da fonte de marca.
// Lista de troca do CMO fora do repo (copy-usted/es-CO-tu-para-usted.md).
// \b não serve com letras acentuadas em JS: usa-se lookaround com \p{L} (palavra inteira, com acento).
// Lista fechada: cobre as formas de tú, voseo e vosotros listadas abaixo. Não é análise morfológica completa;
// forma nova que não estiver na lista precisa ser acrescentada aqui antes do merge.
const palavra = (lista: string) => new RegExp(`(?<![\\p{L}])(${lista})(?![\\p{L}])`, "iu");

// Pronomes e posesivos de tú e vosotros: tú, tu, tus, te, ti, contigo, vos, os, vosotros/as, tuyo/tuya/tuyos/tuyas.
const PRONOMES_TU = palavra("tú|tu|tus|te|ti|contigo|vos|os|vosotros|vosotras|tuyo|tuya|tuyos|tuyas");

// Voseo: segunda pessoa do singular rioplatense (presente e imperativo).
const VOSEO = palavra(
  "podés|tenés|querés|sabés|necesitás|usás|hacés|ingresás|buscás|sos|ingresá|revisá|intentá|escribí|elegí|pedí|verificá|confirmá|contactá|recargá|volvé|conectate|probá|cargá|guardá|iniciá|cerrá|vení|andá",
);

// Tú sem acento: presente, imperativo e pretérito de segunda pessoa.
const TU_VERBOS = palavra(
  "tienes|puedes|eres|estás|buscas|crees|registraste|recibiste|acabas|quieres|sabes|necesitas|revisa|intenta|verifica|escribe|elige|pide|pídele|usa|recarga|vuelve|conéctate|confírmala|acéptala|contacta|inicia|confirma|ábrelo|ingresa|cierra|entra|sigue|guarda|carga|envía|escoge|llena|" +
    "regístrate|regístrese|contáctanos|llámame|llámanos|ponte|selecciona|selecciónalo|dices|haces|vas|debes|necesites|puedas|tengas|quieras|hagas|digas|vayas|sigas|mira|observa|lee|escoge|pon|ten|ve|di|haz|" +
    "verifícalo|verifícala|llámalo|llámala|dime|dile|dímelo|dinos|cuéntanos|avísanos|escríbenos|completa|pulsa|toca|descarga|crea|abre|marca|agrega|comprueba|espera|continúa|sube|" +
    "reintenta|reinicia|actualiza|elimina|borra|quita|pega|copia|edita|desactiva|configura|habilita|deja|cambia|toma|sal|ven|mantén|recuerda|olvida|ayúdame|ayúdanos|reenvía|" +
    "ingresa|entra|sigue|guarda|cierra|inicia|envía|carga|escoge|llena|vuelve|usa|confirma|contacta|revisa|intenta|escribe|elige|pide|verifica",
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
