import { z } from "zod";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/api/client";

// M52-14: contactos de plantón por copropiedad. Escrituras solo para admin_ph; lectura también para consejo y portería.
export const oncallContactSchema = z.object({
  id: z.string(),
  copropertyId: z.string(),
  fullName: z.string(),
  phone: z.string(),
  schedule: z.string(),
  escalationOrder: z.number(),
  updatedAt: z.string(),
});

const oncallListSchema = z.object({ contacts: z.array(oncallContactSchema) });

export type OncallContact = z.infer<typeof oncallContactSchema>;

export type OncallInput = {
  fullName: string;
  phone: string;
  schedule: string;
  escalationOrder: number;
};

export async function fetchOncallContacts(): Promise<OncallContact[]> {
  const body = oncallListSchema.parse(await apiGet("/v1/oncall-contacts"));
  return body.contacts;
}

export async function createOncallContact(input: OncallInput): Promise<void> {
  await apiPost("/v1/oncall-contacts", input);
}

export async function updateOncallContact(id: string, input: OncallInput): Promise<void> {
  await apiPatch(`/v1/oncall-contacts/${id}`, input);
}

export async function deleteOncallContact(id: string): Promise<void> {
  await apiDelete(`/v1/oncall-contacts/${id}`);
}
