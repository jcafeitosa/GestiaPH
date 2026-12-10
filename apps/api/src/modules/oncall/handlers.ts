// Rutas de plantão (M52-14). Solo admin_ph lee y escribe: el teléfono de plantão es dato de contacto del conjunto.
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import {
  createOncallContact,
  deleteOncallContact,
  listOncallContacts,
  OncallOrderTakenError,
  updateOncallContact,
} from "./service.ts";
import { parseOncallInput, parseOncallPatch } from "./validate.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function adminContext(request: Request) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.ADMIN_PH)) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export async function handleListOncallContacts(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  return Response.json({ contacts: await listOncallContacts(ctxOrErr) });
}

export async function handleCreateOncallContact(request: Request): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const input = body ? parseOncallInput(body) : null;
  if (!input) return errorResponse("validationFailed");
  try {
    const contact = await createOncallContact(ctxOrErr, input);
    return Response.json({ contact }, { status: 201 });
  } catch (err) {
    if (err instanceof OncallOrderTakenError) return errorResponse("oncallOrderTaken");
    throw err;
  }
}

export async function handleUpdateOncallContact(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("oncallContactNotFound");
  const body = await readJson(request);
  const patch = body ? parseOncallPatch(body) : null;
  if (!patch) return errorResponse("validationFailed");
  try {
    const contact = await updateOncallContact(ctxOrErr, id, patch);
    if (!contact) return errorResponse("oncallContactNotFound");
    return Response.json({ contact });
  } catch (err) {
    if (err instanceof OncallOrderTakenError) return errorResponse("oncallOrderTaken");
    throw err;
  }
}

export async function handleDeleteOncallContact(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await adminContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("oncallContactNotFound");
  const removed = await deleteOncallContact(ctxOrErr, id);
  if (!removed) return errorResponse("oncallContactNotFound");
  return new Response(null, { status: 204 });
}
