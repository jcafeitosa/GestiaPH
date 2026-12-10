import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/proveedor/:token",
    load: () => import("./pages/ProveedorBidPage.tsx"),
    access: "public",
  },
];
