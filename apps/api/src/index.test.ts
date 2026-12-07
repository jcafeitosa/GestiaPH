import { describe, expect, test } from "bun:test";
import { createHealthBody } from "./health.ts";

describe("createHealthBody", () => {
  test("returns stable service identity", () => {
    expect(createHealthBody()).toMatchObject({
      status: "ok",
      service: "gestiaph-api",
    });
  });
});