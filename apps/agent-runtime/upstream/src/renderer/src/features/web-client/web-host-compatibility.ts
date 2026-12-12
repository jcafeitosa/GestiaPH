import { readTeamHostCompatibility, TEAM_WEB_CLIENT_PROTOCOL } from "@gestiaph/contracts/team-protocol/current";

export function readWebHostCompatibility(read: () => Promise<unknown>) {
  return readTeamHostCompatibility(read, TEAM_WEB_CLIENT_PROTOCOL);
}
