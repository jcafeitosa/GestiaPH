import { Gavel, Mail } from "lucide-react";
import type { FeatureRoute, Role } from "../types.ts";
import { proveedorStrings } from "./strings.ts";

const ADMIN_INVITAR: Role[] = ["admin_ph"];
const ADMIN_OFERTAS: Role[] = ["admin_ph", "presidente_consejo", "secretario_consejo", "revisor_fiscal"];

export const routes: FeatureRoute[] = [
  // The token is in the URL fragment (#<token>), never in the path (B3). The old /proveedor/:token and
  // /proveedor/invitacion/:token shapes are not routes any more and fall through to the app's not-found page.
  { path: "/proveedor/invitacion", load: () => import("./pages/InvitacionPage.tsx"), access: "public" },
  {
    path: "/admin/proveedores/invitaciones",
    load: () => import("./pages/AdminInvitacionesPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: proveedorStrings.nav.invitar, icon: Mail, roles: ADMIN_INVITAR, order: 5 },
  },
  {
    path: "/admin/proveedores/ofertas",
    load: () => import("./pages/AdminOfertasPage.tsx"),
    access: "app",
    nav: { group: "administracion", label: proveedorStrings.nav.ofertas, icon: Gavel, roles: ADMIN_OFERTAS, order: 6 },
  },
];
