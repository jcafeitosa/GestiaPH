// Consent shown on the pilot form. The API stores the text server-side under the version key
// (platform_consent_version, migration 0090). The label MUST equal the stored text for the version
// the form sends. Changing the text requires a new version in the database.
// [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] G-LEGAL-MKT: the text is provisional.
export const PILOT_CONSENT_VERSION = "pilot-provisional-1";
export const PILOT_CONSENT_TEXT =
  "Autorizo el tratamiento de mis datos personales para contactarme sobre el piloto de GestiaPH, conforme a la Ley 1581 de 2012. Texto provisional hasta publicar la política de tratamiento.";
