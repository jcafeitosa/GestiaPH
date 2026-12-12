import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/entrar",
    load: () => import("./pages/LoginPage.tsx"),
    access: "public",
  },
  {
    path: "/registro",
    load: () => import("./pages/SignUpPage.tsx"),
    access: "public",
  },
  {
    path: "/recuperar",
    load: () => import("./pages/RecoverPage.tsx"),
    access: "public",
  },
  {
    path: "/restablecer",
    load: () => import("./pages/ResetPasswordPage.tsx"),
    access: "public",
  },
  {
    path: "/invitacion",
    load: () => import("./pages/InvitationPage.tsx"),
    access: "public",
  },
];
