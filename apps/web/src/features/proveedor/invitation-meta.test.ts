// RF-108 (#380): the invitation document carries noindex/nofollow and a no-referrer policy
// as meta directives (nginx sends the same pair as headers for /proveedor/).
import { describe, expect, test } from "bun:test";
import { applyInvitationMetaTags } from "./invitation-meta.ts";

type FakeMeta = { name: string; content: string; removed: boolean; remove: () => void };

function fakeDocument(existing: FakeMeta[] = []) {
  const appended: FakeMeta[] = [];
  const doc = {
    head: {
      querySelector: (selector: string) => {
        const name = /name="([^"]+)"/.exec(selector)?.[1] ?? "";
        return [...appended, ...existing].find((meta) => meta.name === name) ?? null;
      },
      appendChild: (meta: FakeMeta) => {
        appended.push(meta);
      },
    },
    createElement: () => {
      const meta: FakeMeta = { name: "", content: "", removed: false, remove: () => void (meta.removed = true) };
      return meta;
    },
  };
  return { doc: doc as unknown as Document, appended, existing };
}

describe("applyInvitationMetaTags (RF-108)", () => {
  test("adds robots noindex/nofollow and referrer no-referrer, removed on cleanup", () => {
    const { doc, appended } = fakeDocument();
    const cleanup = applyInvitationMetaTags(doc);

    expect(appended.map((meta) => [meta.name, meta.content])).toEqual([
      ["robots", "noindex, nofollow"],
      ["referrer", "no-referrer"],
    ]);

    cleanup();
    expect(appended.every((meta) => meta.removed)).toBe(true);
  });

  test("updates an existing meta instead of duplicating it", () => {
    const robots: FakeMeta = { name: "robots", content: "index, follow", removed: false, remove: () => void (robots.removed = true) };
    const { doc, appended } = fakeDocument([robots]);
    const cleanup = applyInvitationMetaTags(doc);

    expect(robots.content).toBe("noindex, nofollow");
    expect(appended.map((meta) => meta.name)).toEqual(["referrer"]);

    cleanup();
    expect(robots.removed).toBe(false);
  });
});
