import { describe, expect, test } from "bun:test";
import { pollCapabilities, toggleSelection } from "./api.ts";

describe("toggleSelection", () => {
  test("single-choice kinds replace the selection", () => {
    expect(toggleSelection("sondeo", ["a"], "b")).toEqual(["b"]);
    expect(toggleSelection("likert", [], "3")).toEqual(["3"]);
  });
  test("multiple choice toggles membership", () => {
    expect(toggleSelection("votacion_multiple", ["a"], "b")).toEqual(["a", "b"]);
    expect(toggleSelection("votacion_multiple", ["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("pollCapabilities mirrors API poll-rules roles", () => {
  test("admin manages, closes and sees results but does not vote as admin", () => {
    expect(pollCapabilities(["admin_ph"])).toEqual({
      canManage: true,
      canClose: true,
      canSeeResults: true,
      canVote: false,
    });
  });
  test("consejero sees results only; residente votes only", () => {
    expect(pollCapabilities(["consejero"]).canSeeResults).toBe(true);
    expect(pollCapabilities(["consejero"]).canManage).toBe(false);
    expect(pollCapabilities(["residente"])).toEqual({
      canManage: false,
      canClose: false,
      canSeeResults: false,
      canVote: true,
    });
  });
  test("porteria has no poll capability", () => {
    expect(pollCapabilities(["porteria"])).toEqual({
      canManage: false,
      canClose: false,
      canSeeResults: false,
      canVote: false,
    });
  });
});
