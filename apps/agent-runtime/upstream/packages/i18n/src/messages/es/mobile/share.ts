import type { PartialTranslation } from "../../../message";
import type { messages as source } from "../../en/mobile/share";

export const messages = {
  "mobile.share.signInTitle": "Inicia sesión para compartir",
  "mobile.share.signInDescription":
    "Escanea el código QR en GestiaPH en tu equipo. Después podrás elegir el agente o canal que recibe lo que compartiste.",
  "mobile.share.reading": "Leyendo lo que compartiste…",
  "mobile.share.readFailedTitle": "No se pudo leer lo compartido",
  "mobile.share.readFailed": "GestiaPH no pudo leer lo que compartiste. Vuelve a compartirlo.",
  "mobile.share.content": "Para compartir",
  "mobile.share.footer": "El chat se abre con esto en el campo de mensaje. No se envía nada hasta que lo envíes.",
  "mobile.share.sendFooter": "GestiaPH envía esto y después abre el chat.",
  "mobile.share.lastUsed": "Usado por última vez",
  "mobile.share.noAgents": "No hay agentes ni canales",
  "mobile.share.chooseAgent": "Elige un chat",
  "mobile.share.action": "Compartir con {name}",
  "mobile.share.extension.send": "Enviar",
  "mobile.share.extension.footer": "GestiaPH envía esto ahora. La app no se abre.",
  "mobile.share.extension.message": "Añade un mensaje",
  "mobile.share.extension.sending": "Enviando a {name}…",
  "mobile.share.extension.sent": "Enviado a {name}",
  "mobile.share.extension.failed": "GestiaPH no pudo enviar esto. Abre la app para enviarlo desde allí.",
  "mobile.share.extension.unconfirmed":
    "El servidor no confirmó el mensaje. Revisa el chat antes de enviarlo de nuevo.",
  "mobile.share.extension.openApp": "Abrir GestiaPH",
} as const satisfies PartialTranslation<typeof source>;
