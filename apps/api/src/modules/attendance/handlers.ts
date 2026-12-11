// M39 routes. Only the staff role marks its own time; every other role is refused by the role guard.
import { createTimeEntryBodySchema } from "@gestiaph/contracts/attendance";
import { requireTenantContext } from "../../tenant/guard.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { Role } from "../../auth/roles.ts";
import { AttendanceDomainError, listOwnTimeEntries, recordTimeEntry } from "./service.ts";

export async function handleCreateTimeEntry(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.STAFF)) return errorResponse("forbiddenRole");
  const body: unknown = await request.json().catch(() => undefined);
  const parsed = createTimeEntryBodySchema.safeParse(body);
  if (!parsed.success) return errorResponse("validationFailed");
  try {
    const entry = await recordTimeEntry(ctxOrErr, parsed.data);
    return Response.json({ time_entry: entry }, { status: 201 });
  } catch (err) {
    if (err instanceof AttendanceDomainError) return errorResponse(err.key);
    throw err;
  }
}

export async function handleListOwnTimeEntries(request: Request): Promise<Response> {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.includes(Role.STAFF)) return errorResponse("forbiddenRole");
  return Response.json({ time_entries: await listOwnTimeEntries(ctxOrErr) });
}
