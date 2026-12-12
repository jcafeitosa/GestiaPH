import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/entrar",
    layout: "split",
    load: () => import("./pages/LoginPage.tsx"),
    access: "public",
  },
  {
    path: "/registro",
    layout: "split",
    load: () => import("./pages/SignUpPage.tsx"),
    access: "public",
  },
  {
    path: "/recuperar",
    layout: "split",
    load: () => import("./pages/RecoverPage.tsx"),
    access: "public",
  },
  {
    path: "/restablecer",
    layout: "split",
    load: () => import("./pages/ResetPasswordPage.tsx"),
    access: "public",
  },
  {
    path: "/mfa",
    layout: "split",
    load: () => import("./pages/MfaPage.tsx"),
    access: "public",
  },
  {
    path: "/invitacion",
    load: () => import("./pages/InvitationPage.tsx"),
    access: "public",
  },
];
