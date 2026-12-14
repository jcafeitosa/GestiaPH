// INVITABLE_ROLES (packages/contracts) is a copy of the canonical roles minus the platform roles. A drift here would
// let an invitation grant a role the server does not know, or refuse one it does. Pure check, no database.
import { expect, test } from "bun:test";
import { PLATFORM_ROLE_IDS } from "@gestiaph/contracts/session";
import { INVITABLE_ROLES } from "@gestiaph/contracts/tenant";
import { Role } from "../auth/roles.ts";

test("INVITABLE_ROLES equals the canonical roles minus the platform roles", () => {
  const expected: string[] = (Object.values(Role) as string[])
    .filter((role) => !(PLATFORM_ROLE_IDS as readonly string[]).includes(role))
    .sort();
  expect<string[]>([...INVITABLE_ROLES].sort()).toEqual(expected);
});
