import { describe, expect, test } from "bun:test";
import { ApiError } from "@/api/client";
import { adminOperacionEs } from "@/locales/es-CO/admin-operacion";
import {
  canChangeWorkTask,
  getWorkTaskStatusOptions,
  workTaskUpdateErrorMessage,
} from "./work-task-ui";

describe("work task UI policy", () => {
  test("offers only transitions from the shared forward-only matrix", () => {
    const cases = [
      ["todo", ["todo", "in_progress", "blocked"]],
      ["in_progress", ["in_progress", "in_review", "done", "blocked"]],
      ["in_review", ["in_review", "done", "blocked"]],
      ["blocked", ["blocked", "in_progress"]],
      ["done", ["done"]],
    ] as const;

    for (const [from, expected] of cases) {
      expect(getWorkTaskStatusOptions(from).map((option) => option.status)).toEqual(expected);
      expect(getWorkTaskStatusOptions(from)[0]?.disabled).toBe(true);
      expect(getWorkTaskStatusOptions(from).slice(1).every((option) => !option.disabled)).toBe(true);
    }
  });

  test("allows status changes for roles accepted by the API", () => {
    expect(["admin_ph", "director", "staff"].every(canChangeWorkTask)).toBe(true);
    expect(canChangeWorkTask("porteria")).toBe(false);
  });

  test("explains an invalid transition separately from other update errors", () => {
    expect(
      workTaskUpdateErrorMessage(new ApiError(409, "invalid_transition"), {
        invalidTransition: adminOperacionEs.tareas.invalidTransition,
        updateError: adminOperacionEs.tareas.updateError,
      }),
    ).toBe(adminOperacionEs.tareas.invalidTransition);
    expect(
      workTaskUpdateErrorMessage(new ApiError(409, "conflict"), {
        invalidTransition: adminOperacionEs.tareas.invalidTransition,
        updateError: adminOperacionEs.tareas.updateError,
      }),
    ).toBe(adminOperacionEs.tareas.updateError);
  });
});
