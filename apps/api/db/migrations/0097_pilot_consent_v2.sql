-- Consent text v2 for the public pilot form: states the purpose and the policy (Ley 1581 de 2012, art. 12;
-- Decreto 1377 de 2013, art. 5). [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] G-LEGAL-MKT.
-- The site must send consent_version 'pilot-provisional-2' with this exact text (test: pilot-consent-copy.test.ts).
INSERT INTO "platform_consent_version" ("version", "consent_text") VALUES (
  'pilot-provisional-2',
  'Autorizo a GestiaPH a tratar mis datos personales con la finalidad de contactarme y evaluar mi solicitud de piloto. Conozco la Política de Tratamiento de Datos Personales de GestiaPH, disponible en la página /privacidad de gestiaph.co, y puedo ejercer mis derechos como titular conforme a la Ley 1581 de 2012 y el Decreto 1377 de 2013. Texto provisional hasta publicar la política de tratamiento.'
);
