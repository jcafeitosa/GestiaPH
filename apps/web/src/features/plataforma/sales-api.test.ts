import { describe, expect, test } from "bun:test";
import { SALES_ROUTES } from "./sales-api.ts";

// Contract with apps/api/src/app.ts: POST leads, PATCH stage, POST won, GET pipeline.
describe("SALES_ROUTES contract", () => {
  test("pipeline is a GET on the pipeline route", () => {
    expect(SALES_ROUTES.pipeline).toEqual({ method: "GET", path: "/v1/platform/sales/pipeline" });
  });

  test("create lead is a POST on the leads collection", () => {
    expect(SALES_ROUTES.createLead).toEqual({ method: "POST", path: "/v1/platform/sales/leads" });
  });

  test("move stage is a PATCH on /leads/:id/stage with the id encoded", () => {
    expect(SALES_ROUTES.moveLead.method).toBe("PATCH");
    expect(SALES_ROUTES.moveLead.path("abc/1")).toBe("/v1/platform/sales/leads/abc%2F1/stage");
  });

  test("win lead is a POST on /leads/:id/won with the id encoded", () => {
    expect(SALES_ROUTES.winLead.method).toBe("POST");
    expect(SALES_ROUTES.winLead.path("abc/1")).toBe("/v1/platform/sales/leads/abc%2F1/won");
  });
});
