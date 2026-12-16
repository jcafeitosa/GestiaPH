import type { ComponentType } from "react";
import type { LucideIcon } from "lucide-react";

// Mirrors the role ids in the API contract (COPROPERTY_ROLE_IDS in @gestiaph/contracts/session).
export type Role =
  | "platform_operator"
  | "platform_support"
  | "platform_finance"
  | "platform_compliance"
  | "platform_sales"
  | "support_break_glass"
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
  | "ajustes"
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
  /** "split" renders the page inside AuthSplitLayout instead of AuthLayout. */
  layout?: "split";
  nav?: FeatureNav;
  /**
   * Roles that may open the page, for pages with no nav entry (deep links such as the
   * intercomunicador). Mirrors the server grant: the shell gate is UX only, the API enforces.
   */
  roles?: readonly Role[];
};
