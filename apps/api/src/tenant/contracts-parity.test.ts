// INVITABLE_ROLES (packages/contracts) is a copy of the canonical roles minus platform_operator. A drift here would
// let an invitation grant a role the server does not know, or refuse one it does. Pure check, no database.
import { expect, test } from "bun:test";
import { INVITABLE_ROLES } from "@gestiaph/contracts/tenant";
import { Role } from "../auth/roles.ts";

test("INVITABLE_ROLES equals the canonical roles minus the platform_* roles", () => {
  const expected: string[] = (Object.values(Role) as string[])
    .filter((role) => !role.startsWith("platform_"))
    .sort();
  expect<string[]>([...INVITABLE_ROLES].sort()).toEqual(expected);
});
