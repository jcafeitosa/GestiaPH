import { Headset, Receipt, Users } from "lucide-react";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import type { FeatureRoute } from "../types.ts";

export const routes: FeatureRoute[] = [
  {
    path: "/plataforma",
    load: () => import("./pages/PlataformaPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.nav,
      icon: Headset,
      roles: ["platform_operator"],
      order: 1,
    },
  },
  {
    path: "/plataforma/clientes",
    load: () => import("./pages/ClientsPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.clients.title,
      icon: Users,
      roles: ["platform_operator", "platform_support", "platform_finance", "platform_compliance"],
      order: 2,
    },
  },
  {
    path: "/plataforma/facturacion",
    load: () => import("./pages/BillingPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.billing.title,
      icon: Receipt,
      roles: ["platform_finance", "platform_operator", "platform_compliance"],
      order: 3,
    },
  },
];
