// Cliente y validación de la senha diária del convidado Wi-Fi (M70 §5.2). Sin persistencia en el cliente.
import { apiGetParsed } from "@/api/client.ts";
import { guestPasswordSchema } from "@gestiaph/contracts/directorio";
import type { z } from "zod";

export type GuestWifiPassword = z.infer<typeof guestPasswordSchema>["guest"];

export async function fetchGuestWifiPassword(): Promise<GuestWifiPassword> {
  const raw = await apiGetParsed("/v1/wifi/guest-password", guestPasswordSchema);
  return raw.guest;
}

/** Milisegundos hasta el próximo cambio (medianoche de la zona de la copropiedad), con 1 s de margen. */
export function msUntilRotation(validUntil: string, now: number = Date.now()): number {
  return Math.max(1000, new Date(validUntil).getTime() - now + 1000);
}
