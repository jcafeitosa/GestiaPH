import { Activity, Headset, LifeBuoy, Receipt, Rocket, ShieldCheck, TrendingUp, Users } from "lucide-react";
import { plataformaEs } from "@/locales/es-CO/plataforma.ts";
import type { FeatureRoute } from "../types.ts";
import { PLATAFORMA_AREAS } from "./areas.ts";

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
  {
    path: "/plataforma/ventas",
    load: () => import("./pages/SalesPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.sales.title,
      icon: TrendingUp,
      roles: ["platform_sales", "platform_operator", "platform_finance"],
      order: 4,
    },
  },
  {
    path: "/plataforma/provisionamiento",
    load: () => import("./pages/OnboardingPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.onboarding.title,
      icon: Rocket,
      roles: ["platform_operator", "platform_support"],
      order: 5,
    },
  },
  {
    path: "/plataforma/operaciones",
    load: () => import("./pages/OpsPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.ops.title,
      icon: Activity,
      roles: ["platform_operator", "platform_support", "platform_compliance"],
      order: 6,
    },
  },
  {
    path: "/plataforma/soporte",
    load: () => import("./pages/SoportePage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.soporte.title,
      icon: LifeBuoy,
      roles: ["platform_operator", "platform_support"],
      order: 7,
    },
  },
  {
    path: "/plataforma/cumplimiento",
    load: () => import("./pages/CumplimientoPage.tsx"),
    access: "app",
    nav: {
      group: "plataforma",
      label: plataformaEs.cumplimiento.title,
      icon: ShieldCheck,
      roles: ["platform_compliance"],
      order: 8,
    },
  },
  // Remaining platform areas: shells until their module is connected. Areas with a
  // real page above (clientes, facturacion, ventas, provisionamiento, operaciones,
  // soporte, cumplimiento) are not duplicated here.
  ...PLATAFORMA_AREAS.map((area, index) => ({
    path: area.path,
    load: () => import("./pages/PlataformaAreaPage.tsx"),
    access: "app" as const,
    nav: {
      group: "plataforma" as const,
      label: area.label,
      icon: area.icon,
      roles: area.roles,
      order: index + 9,
    },
  })),
];
