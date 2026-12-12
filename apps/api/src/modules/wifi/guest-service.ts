// Serviço do convidado `gest` (M70 §5). Não toca a base: a senha é derivada no momento da leitura e nunca persistida.
import { guestPasswordWindow, type GuestPasswordWindow, GUEST_USERNAME } from "./guest-password.ts";

export type GuestPasswordView = Omit<GuestPasswordWindow, "previousPassword"> & { username: string };

/** Senha do dia para a portaria. `masterKey` vem de WIFI_GUEST_MASTER_KEY; null significa configuração ausente. */
export function currentGuestPassword(input: {
  masterKey: string | null;
  copropertyId: string;
  now: Date;
  timeZone?: string;
}): GuestPasswordView | null {
  if (!input.masterKey) return null;
  const window = guestPasswordWindow({ ...input, masterKey: input.masterKey });
  return {
    username: GUEST_USERNAME,
    password: window.password,
    dateKey: window.dateKey,
    validUntil: window.validUntil,
    timeZone: window.timeZone,
  };
}
