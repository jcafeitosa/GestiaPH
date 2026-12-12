// Consent shown on the pilot form. The API stores the text server-side under the version key
// (platform_consent_version, migration 0090). The label MUST equal the stored text for the version
// the form sends. Changing the text requires a new version in the database.
// [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] G-LEGAL-MKT: the text is provisional.
export const PILOT_CONSENT_VERSION = "pilot-provisional-2";
export const PILOT_CONSENT_TEXT =
  "Autorizo a GestiaPH a tratar mis datos personales con la finalidad de contactarme y evaluar mi solicitud de piloto. Conozco la Política de Tratamiento de Datos Personales de GestiaPH, disponible en la página /privacidad de gestiaph.co, y puedo ejercer mis derechos como titular conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Texto provisional hasta publicar la política de tratamiento.";
