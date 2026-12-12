import { withTransaction } from "../database/sqlite-transaction";
import type { GestiaPHDatabase } from "../gestiaph-database";

export function workflowTransaction<T>(database: GestiaPHDatabase, work: () => T): T {
  return withTransaction(database.connection, work);
}
