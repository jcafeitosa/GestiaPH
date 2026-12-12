import { apiPost } from "@/api/client.ts";

export type CallTokenResponse = {
  url: string;
  room: string;
  token: string;
  expiresInSeconds: number;
};

/** POST /v1/calls/token (ADR-028). The server derives the room; the client sends only the kind and the unit id. */
export function requestCallToken(unitId: string): Promise<CallTokenResponse> {
  return apiPost<CallTokenResponse>("/v1/calls/token", { kind: "intercom", resourceId: unitId });
}
