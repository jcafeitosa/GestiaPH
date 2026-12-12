// M69 agenda routes. Readers: the same roles that read posts. Writers: admin_ph. RSVP: residents and owners.
import { COUNCIL_SHELL_ROLES, Role } from "../../auth/roles.ts";
import { errorResponse } from "../../tenant/errors.ts";
import { requireTenantContext } from "../../tenant/guard.ts";
import { parseLimit, UUID_RE } from "./cursor.ts";
import { renderIcs } from "./ics.ts";
import {
  createEvent,
  EventInvalidTimesError,
  EventLockedError,
  getEventForReader,
  InvalidCursorError,
  listEventsForReader,
  updateEvent,
  upsertRsvp,
} from "./events-service.ts";
import { parseEventInput, parseEventPatch, parseRsvpBody } from "./events-validate.ts";
import { POST_READ_ROLES } from "./posts-handlers.ts";

const OWNER_AUDIENCE_ROLES: readonly string[] = [Role.COPROPIETARIO, Role.ADMIN_PH, ...COUNCIL_SHELL_ROLES];
const RSVP_ROLES: readonly string[] = [Role.RESIDENTE, Role.COPROPIETARIO, Role.ADMIN_PH, ...COUNCIL_SHELL_ROLES];

async function context(request: Request, allowed: readonly string[]) {
  const ctxOrErr = await requireTenantContext(request);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!ctxOrErr.roles.some((r) => allowed.includes(r))) return errorResponse("forbiddenRole");
  return ctxOrErr;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const body: unknown = await request.json().catch(() => undefined);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

export async function handleListEvents(request: Request): Promise<Response> {
  const ctxOrErr = await context(request, POST_READ_ROLES);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));
  if (limit === null) return errorResponse("validationFailed");
  try {
    const page = await listEventsForReader(ctxOrErr, {
      limit,
      cursor: url.searchParams.get("cursor") ?? undefined,
      includeOwnersOnly: ctxOrErr.roles.some((r) => OWNER_AUDIENCE_ROLES.includes(r)),
    });
    return Response.json(page);
  } catch (err) {
    if (err instanceof InvalidCursorError) return errorResponse("validationFailed");
    throw err;
  }
}

/** RFC 5545 download so a resident can add the event to any calendar app. */
export async function handleEventIcs(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await context(request, POST_READ_ROLES);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("intranetEventNotFound");
  const row = await getEventForReader(ctxOrErr, id, ctxOrErr.roles.some((r) => OWNER_AUDIENCE_ROLES.includes(r)));
  if (!row) return errorResponse("intranetEventNotFound");
  const ics = renderIcs({
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    status: row.status as "scheduled" | "cancelled",
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    updatedAt: row.updatedAt,
    sequence: row.sequence,
  });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="evento-${row.id}.ics"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function handleCreateEvent(request: Request): Promise<Response> {
  const ctxOrErr = await context(request, [Role.ADMIN_PH]);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  const body = await readJson(request);
  const input = body ? parseEventInput(body) : null;
  if (!input) return errorResponse("validationFailed");
  return Response.json({ event: await createEvent(ctxOrErr, input) }, { status: 201 });
}

export async function handleUpdateEvent(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await context(request, [Role.ADMIN_PH]);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("intranetEventNotFound");
  const body = await readJson(request);
  const patch = body ? parseEventPatch(body) : null;
  if (!patch) return errorResponse("validationFailed");
  try {
    const event = await updateEvent(ctxOrErr, id, patch);
    if (!event) return errorResponse("intranetEventNotFound");
    return Response.json({ event });
  } catch (err) {
    if (err instanceof EventLockedError) return errorResponse("intranetEventLocked");
    if (err instanceof EventInvalidTimesError) return errorResponse("validationFailed");
    throw err;
  }
}

export async function handleRsvp(request: Request, id: string): Promise<Response> {
  const ctxOrErr = await context(request, RSVP_ROLES);
  if (ctxOrErr instanceof Response) return ctxOrErr;
  if (!UUID_RE.test(id)) return errorResponse("intranetEventNotFound");
  const body = await readJson(request);
  const response = body ? parseRsvpBody(body) : null;
  if (!response) return errorResponse("validationFailed");
  try {
    const rsvp = await upsertRsvp(ctxOrErr, id, response, ctxOrErr.roles.some((r) => OWNER_AUDIENCE_ROLES.includes(r)));
    if (!rsvp) return errorResponse("intranetEventNotFound");
    return Response.json({ rsvp });
  } catch (err) {
    if (err instanceof EventLockedError) return errorResponse("intranetEventLocked");
    throw err;
  }
}
