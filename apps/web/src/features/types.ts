import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";

// Mirrors the 14 role ids in apps/api/src/auth/roles.ts.
export type Role =
  | "platform_operator"
  | "director"
  | "admin_ph"
  | "accountant"
  | "presidente_consejo"
  | "consejero"
  | "tesorero_consejo"
  | "secretario_consejo"
  | "revisor_fiscal"
  | "porteria"
  | "supervisor_seguridad"
  | "staff"
  | "residente"
  | "copropietario";

export type NavGroupId =
  | "general"
  | "administracion"
  | "consejo"
  | "finanzas"
  | "porteria"
  | "directorio"
  | "residente"
  | "plataforma";

export type FeatureNav = {
  group: NavGroupId;
  label: string;
  icon: LucideIcon;
  roles?: readonly Role[];
  end?: boolean;
  order: number;
};

export type FeatureRoute = {
  path: string;
  load: () => Promise<{ default: ComponentType }>;
  access: "public" | "app";
  nav?: FeatureNav;
};
