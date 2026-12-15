import type { FeatureRoute } from "../types.ts";

// Intercom page for the portería (caller) and the resident (callee). Same page, the server decides the grant.
// `roles` mirrors the server-side intercom grant (apps/api/src/livekit/rooms.ts GRANTS.intercom):
// the client gate only keeps wrong-role users out of a page whose token request would 403 anyway.
export const routes: FeatureRoute[] = [
  {
    path: "/intercomunicador/:unitId",
    load: () => import("./pages/IntercomPage.tsx"),
    access: "app",
    roles: ["porteria", "staff", "admin_ph", "residente", "copropietario"],
  },
];
