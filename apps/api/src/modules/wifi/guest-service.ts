// Serviço do convidado `gest` (M70 §5). Não toca a base: a senha é derivada no momento da leitura e nunca persistida.
import {
  guestPasswordWindow,
  isUsableGuestMasterKey,
  type GuestPasswordWindow,
  GUEST_USERNAME,
} from "./guest-password.ts";

/** Visão da portaria: só a senha vigente sob a chave atual. Senhas de graça/rotação nunca saem nesta vista. */
export type GuestPasswordView = {
  username: string;
  password: string;
  dateKey: string;
  validUntil: string;
  timeZone: string;
};

/**
 * Senha do dia para a portaria. `masterKey` vem de WIFI_GUEST_MASTER_KEY; null, ausente ou fraca
 * (< 32 caracteres, RF-180) significa configuração ausente e a vista é null (a rota responde 503).
 * A chave anterior entra só na janela de verificação do RADIUS, nunca nesta vista.
 */
export function currentGuestPassword(input: {
  masterKey: string | null;
  keyVersion?: number;
  copropertyId: string;
  now: Date;
  timeZone?: string;
}): GuestPasswordView | null {
  if (!isUsableGuestMasterKey(input.masterKey)) return null;
  const window: GuestPasswordWindow = guestPasswordWindow({
    masterKey: input.masterKey,
    keyVersion: input.keyVersion,
    copropertyId: input.copropertyId,
    now: input.now,
    timeZone: input.timeZone,
  });
  return {
    username: GUEST_USERNAME,
    password: window.password,
    dateKey: window.dateKey,
    validUntil: window.validUntil,
    timeZone: window.timeZone,
  };
}
