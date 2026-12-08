export type ApiClientConfig = {
  baseUrl: string;
  bearerToken: string;
  copropertyId?: string;
};

export async function apiGet(
  config: ApiClientConfig,
  path: string,
): Promise<unknown> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.bearerToken}`,
    Accept: "application/json",
  };
  if (config.copropertyId) {
    headers["X-Coproperty-Id"] = config.copropertyId;
  }
  const res = await fetch(`${config.baseUrl.replace(/\/$/, "")}${path}`, {
    headers,
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GestiaPH API ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}