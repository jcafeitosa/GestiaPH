// M11 demo seed: the work task history is seeded for the demo tasks that left "todo", and a rerun adds nothing.
// Needs TEST_DATABASE_URL (the seed writes through the owner connection); skipped otherwise.
import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { DEV_COPROPERTY_A } from "../../tenant/dev-store.ts";
import { ownerTx } from "../../tenant/owner-write.ts";
import { workTaskEvent } from "../../db/schema.ts";
import { resetOperationsFixtures, seedOperationsFixtures } from "./fixture-store.ts";

const DB_TESTS = Boolean(process.env.TEST_DATABASE_URL);

async function historyRows() {
  return ownerTx(DEV_COPROPERTY_A, (tx) =>
    tx
      .select({
        workTaskId: workTaskEvent.workTaskId,
        eventType: workTaskEvent.eventType,
        fromStatus: workTaskEvent.fromStatus,
        toStatus: workTaskEvent.toStatus,
      })
      .from(workTaskEvent)
      .where(eq(workTaskEvent.copropertyId, DEV_COPROPERTY_A))
      .orderBy(workTaskEvent.seq),
  );
}

describe.skipIf(!DB_TESTS)("demo seed: work task history", () => {
  test("seeds a created event and the forward path for each demo task that left todo", async () => {
    await resetOperationsFixtures();
    const rows = await historyRows();
    const byTask = (id: string) => rows.filter((r) => r.workTaskId === id).map((r) => `${r.eventType}:${r.fromStatus ?? "-"}>${r.toStatus}`);
    expect(byTask("task-001")).toEqual(["created:->todo", "status_changed:todo>in_progress"]);
    expect(byTask("task-002")).toEqual(["created:->todo"]);
    expect(byTask("task-004")).toEqual([
      "created:->todo",
      "status_changed:todo>in_progress",
      "status_changed:in_progress>in_review",
      "status_changed:in_review>done",
    ]);
    expect(byTask("task-005")).toEqual(["created:->todo", "status_changed:todo>blocked"]);
    expect(rows).toHaveLength(12);
  });

  test("rerunning the seed adds no history rows", async () => {
    await resetOperationsFixtures();
    const before = (await historyRows()).length;
    await ownerTx(DEV_COPROPERTY_A, (tx) => seedOperationsFixtures(tx, DEV_COPROPERTY_A));
    expect((await historyRows()).length).toBe(before);
  });
});
