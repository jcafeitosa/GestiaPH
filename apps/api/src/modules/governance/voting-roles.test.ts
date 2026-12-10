// M36 matriz de papéis: quem vota como consejo. secretario_consejo não vota (spec M36 linha 51, ✖).
// Pure check, no database: the vote handler calls canVoteOnApproval before any read.
import { describe, expect, test } from "bun:test";
import { Role } from "../../auth/roles.ts";
import { canVoteOnApproval } from "./handlers.ts";

describe("M36: who votes as consejo", () => {
  test.each([Role.PRESIDENTE_CONSEJO, Role.CONSEJERO, Role.TESORERO_CONSEJO])("%s can vote", (role) => {
    expect(canVoteOnApproval([role])).toBe(true);
  });

  test("secretario_consejo cannot vote, even though it reads the council shell", () => {
    expect(canVoteOnApproval([Role.SECRETARIO_CONSEJO])).toBe(false);
  });

  test.each([Role.ADMIN_PH, Role.REVISOR_FISCAL, Role.RESIDENTE, Role.PORTERIA, Role.DIRECTOR])(
    "%s cannot vote",
    (role) => {
      expect(canVoteOnApproval([role])).toBe(false);
    },
  );

  test("a user with a voting role and the secretario role still votes", () => {
    expect(canVoteOnApproval([Role.SECRETARIO_CONSEJO, Role.CONSEJERO])).toBe(true);
  });
});
