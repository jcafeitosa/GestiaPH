import { apiGet, apiSend } from "./client.ts";

export type OncallContact = {
  id: string;
  copropertyId: string;
  fullName: string;
  phone: string;
  schedule: string;
  escalationOrder: number;
  updatedAt: string;
};

export type OncallInput = {
  fullName: string;
  phone: string;
  schedule: string;
  escalationOrder: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isContact(value: unknown): value is OncallContact {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.fullName === "string" &&
    typeof value.phone === "string" &&
    typeof value.schedule === "string" &&
    typeof value.escalationOrder === "number"
  );
}

export async function fetchOncallContacts(): Promise<OncallContact[]> {
  const body = await apiGet("/v1/oncall-contacts");
  if (!isRecord(body) || !Array.isArray(body.contacts) || !body.contacts.every(isContact)) {
    throw new Error("invalid oncall contacts payload");
  }
  return body.contacts;
}

export async function createOncallContact(input: OncallInput): Promise<void> {
  await apiSend("POST", "/v1/oncall-contacts", input);
}

export async function updateOncallContact(id: string, input: Partial<OncallInput>): Promise<void> {
  await apiSend("PATCH", `/v1/oncall-contacts/${id}`, input);
}

export async function deleteOncallContact(id: string): Promise<void> {
  await apiSend("DELETE", `/v1/oncall-contacts/${id}`);
}
