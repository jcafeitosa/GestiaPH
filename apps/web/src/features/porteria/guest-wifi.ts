// Cliente y validación de la senha diária del convidado Wi-Fi (M70 §5.2). Sin persistencia en el cliente.
import { apiGet } from "@/api/client.ts";

export type GuestWifiPassword = {
  username: string;
  password: string;
  dateKey: string;
  validUntil: string;
  timeZone: string;
};

function isGuestWifiPassword(value: unknown): value is GuestWifiPassword {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return ["username", "password", "dateKey", "validUntil", "timeZone"].every((k) => typeof v[k] === "string");
}

export async function fetchGuestWifiPassword(): Promise<GuestWifiPassword> {
  const raw = await apiGet<{ guest?: unknown }>("/v1/wifi/guest-password");
  if (!isGuestWifiPassword(raw.guest)) throw new Error("Respuesta con forma inesperada");
  return raw.guest;
}

/** Milisegundos hasta el próximo cambio (medianoche de la zona de la copropiedad), con 1 s de margen. */
export function msUntilRotation(validUntil: string, now: number = Date.now()): number {
  return Math.max(1000, new Date(validUntil).getTime() - now + 1000);
}
