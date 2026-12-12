import { sql } from "drizzle-orm";
import { db } from "../../client.ts";
import { CO_A } from "../context.ts";
import type { DemoUsers } from "./users.ts";

// B1.2 Soporte demo fixture: one support session for the platform owner on copropiedad A,
// so /plataforma/soporte shows an active session on a fresh demo database.
// The table is append-only with a 4h TTL CHECK (0022): the row uses a stable id and
// on-conflict-do-nothing, so reseeding never duplicates it — and never revives it either.
// On a database seeded more than 4 hours ago the session is honestly expired; start a new
// one from the Soporte page. No owner configured means no session (the grant would not exist).
const DEMO_SUPPORT_SESSION_ID = "77777777-7777-4777-8777-777777777777";

export async function seedPlataforma(users: DemoUsers): Promise<void> {
  if (!users.owner) return;
  await db.execute(sql`
    insert into platform_support_session (id, operator_user_id, coproperty_id, reason, started_at, expires_at)
    values (
      ${DEMO_SUPPORT_SESSION_ID},
      ${users.owner},
      ${CO_A},
      ${"Sesión de demostración: revisión de la copropiedad con el equipo de soporte."},
      now(),
      now() + interval '4 hours'
    )
    on conflict (id) do nothing
  `);
}
