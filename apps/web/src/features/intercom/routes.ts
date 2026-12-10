import type { FeatureRoute } from "../types.ts";

// Intercom page for the portería (caller) and the resident (callee). Same page, the server decides the grant.
export const routes: FeatureRoute[] = [
  {
    path: "/intercomunicador/:unitId",
    load: () => import("./pages/IntercomPage.tsx"),
    access: "app",
  },
];
