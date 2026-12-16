import { apiGetParsed, apiPut } from "@/api/client.ts";
import { type Preferencias, preferenciasSchema } from "@gestiaph/contracts/preferences";

export { PREFERENCIAS_POR_DEFECTO, type Preferencias, preferenciasSchema } from "@gestiaph/contracts/preferences";

/** Preferências pessoais da conta na API (sessão, sem X-Coproperty-Id). GET sempre devolve um objeto completo. */
export const preferenciasApi = {
  obtener: () => apiGetParsed("/v1/me/preferences", preferenciasSchema),
  /** PUT é substituição completa: envia o objeto inteiro e valida a resposta com o mesmo contrato. */
  guardar: async (p: Preferencias): Promise<Preferencias> =>
    preferenciasSchema.parse(await apiPut("/v1/me/preferences", p)),
};
