export type JsonRpcRequest = {
  jsonrpc: string;
  id: string | number | null;
  method: string;
  params: unknown;
};

function readRpcId(raw: unknown): string | number | null {
  if (raw === null) return null;
  if (typeof raw === "string" || typeof raw === "number") return raw;
  return null;
}

export function parseJsonRpcBody(body: unknown): JsonRpcRequest | null {
  if (typeof body !== "object" || body === null) return null;
  if (!("method" in body)) return null;
  const method = body.method;
  if (typeof method !== "string") return null;
  const jsonrpc =
    "jsonrpc" in body && typeof body.jsonrpc === "string"
      ? body.jsonrpc
      : "2.0";
  const params = "params" in body ? body.params : undefined;
  const id = "id" in body ? readRpcId(body.id) : null;
  return { jsonrpc, id, method, params };
}

export function parseToolsCallParams(
  params: unknown,
): { name: string; arguments: unknown } | null {
  if (typeof params !== "object" || params === null) return null;
  if (!("name" in params)) return null;
  const name = params.name;
  if (typeof name !== "string" || name.length === 0) return null;
  const args = "arguments" in params ? params.arguments : {};
  return { name, arguments: args };
}