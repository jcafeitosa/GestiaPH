// RF-103 (#375): pointer targets are at least 40 px (h-10 / size-10) on desktop too; the
// compact sm:h-9 / sm:size-9 heights dropped interactive targets to 36 px.
import { describe, expect, test } from "bun:test";
import { buttonVariants } from "./button.tsx";

describe("button target size (RF-103)", () => {
  test("the default button is 40 px tall on desktop", () => {
    const classes = buttonVariants({ size: "default" });
    expect(classes).toContain("sm:h-10");
    expect(classes).not.toContain("sm:h-9");
  });

  test("the icon button is 40 px square on desktop", () => {
    const classes = buttonVariants({ size: "icon" });
    expect(classes).toContain("sm:size-10");
    expect(classes).not.toContain("sm:size-9");
  });
});
