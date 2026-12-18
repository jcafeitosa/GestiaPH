import { Briefcase, Building2, DoorOpen, Home, Landmark, LayoutGrid, Server, Settings2, Wallet, type LucideIcon } from "lucide-react";
import { matchPath } from "react-router-dom";
import { featureRoutes } from "@/features/registry.ts";
import type { FeatureNav, FeatureRoute, NavGroupId, Role } from "@/features/types.ts";
import { esCO } from "@/locales/es-CO.ts";

export type NavItem = { to: string; label: string; icon: LucideIcon; roles?: readonly Role[] };
export type NavGroup = { id: NavGroupId; label: string; icon: LucideIcon; items: NavItem[] };
export type Crumb = { label: string; to?: string };

// Fixed sidebar order. A group is shown only when at least one route declares nav in it.
// "ajustes" is the secondary group (dashboard-01 pattern): rendered in the sidebar footer, never a landing page.
const GROUP_ORDER: readonly NavGroupId[] = [
  "general",
  "administracion",
  "consejo",
  "finanzas",
  "porteria",
  "directorio",
  "residente",
  "plataforma",
  "ajustes",
];

// Each department has its own title and icon in the sidebar.
const GROUP_META: Record<NavGroupId, { label: string; icon: LucideIcon }> = {
  general: { label: esCO.nav.groups.general, icon: LayoutGrid },
  administracion: { label: esCO.nav.groups.administracion, icon: Briefcase },
  consejo: { label: esCO.nav.groups.consejo, icon: Landmark },
  finanzas: { label: esCO.nav.groups.finanzas, icon: Wallet },
  porteria: { label: esCO.nav.groups.porteria, icon: DoorOpen },
  directorio: { label: esCO.nav.groups.directorio, icon: Building2 },
  residente: { label: esCO.nav.groups.residente, icon: Home },
  plataforma: { label: esCO.nav.groups.plataforma, icon: Server },
  ajustes: { label: esCO.nav.groups.ajustes, icon: Settings2 },
};

/** Groups that never serve as a landing page: general (home) and ajustes (secondary, footer). */
export const NON_LANDING_GROUPS: readonly NavGroupId[] = ["general", "ajustes"];

type NavRoute = FeatureRoute & { nav: FeatureNav };

function isNavRoute(route: FeatureRoute): route is NavRoute {
  return route.nav !== undefined;
}

const navRoutes: NavRoute[] = featureRoutes.filter(isNavRoute);

/** Sidebar groups, derived from the feature registry. The shell filters items by role. */
export const navGroups: NavGroup[] = GROUP_ORDER.flatMap((id) => {
  const items: NavItem[] = navRoutes
    .filter((route) => route.nav.group === id)
    .sort((a, b) => a.nav.order - b.nav.order)
    .map((route) => ({
      to: route.path,
      label: route.nav.label,
      icon: route.nav.icon,
      roles: route.nav.roles,
    }));
  return items.length === 0 ? [] : [{ id, ...GROUP_META[id], items }];
});

/** Keeps the items the signed-in user may see; a group with no visible item is dropped. */
export function visibleGroups(roles: readonly Role[], operator: boolean): NavGroup[] {
  const granted = new Set<Role>(roles);
  if (operator) granted.add("platform_operator");
  return navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.roles || item.roles.some((role) => granted.has(role))),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Where a signed-in user lands: the first visible item outside the general group, so the home
 * route never redirects to itself. "/" when the user sees no dashboard.
 */
export function dashboardFor(roles: readonly Role[], operator: boolean): string {
  // CEO decision 2026-12-10: a platform operator lands on plataforma, whatever copropiedad roles it holds.
  if (operator) return "/plataforma";
  const groups = visibleGroups(roles, operator).filter((group) => !NON_LANDING_GROUPS.includes(group.id));
  // A user whose every role has its own dashboard lands there, even when a shared page (e.g. plantón)
  // makes an earlier group visible. Anyone else lands on the first visible group in sidebar order.
  const homes = roles.map((role) => HOME_GROUP[role]);
  const homeGroups = homes.every((home) => home !== undefined)
    ? groups.filter((group) => homes.includes(group.id))
    : [];
  const first = homeGroups[0] ?? groups[0];
  return first?.items[0]?.to ?? "/";
}

/** Roles whose dashboard is a dedicated group of their own. */
const HOME_GROUP: Partial<Record<Role, NavGroupId>> = {
  porteria: "porteria",
  residente: "residente",
  copropietario: "residente",
  // CEO decision 2026-12-11 (#612): the accountant enters the consejo area until the finance panel exists; then it
  // moves to its own panel. Without this entry, the administracion group (which now holds /documentos) won the landing.
  // #385 adds the accountant's own /contador nav entry in the consejo group; its landing stays /consejo until the
  // home decision (#378) moves it — dashboardFor is intentionally unchanged here.
  accountant: "consejo",
};

/**
 * Breadcrumb for the current path. A page with its own nav entry (e.g. `/admin/pqrs/:id`) uses
 * that label; a page without one inherits the label of the longest nav route it nests under.
 * Returns [] when no registered route matches.
 */
export function breadcrumbFor(pathname: string): Crumb[] {
  const current = featureRoutes.find((candidate) => matchPath(candidate.path, pathname) !== null);
  if (!current) return [];
  const route = isNavRoute(current) ? current : nestingParent(current.path);
  if (!route) return [];
  const group = navGroups.find((candidate) => candidate.id === route.nav.group);
  const crumbs: Crumb[] = [];
  // A single-item group, or one whose title repeats the page label, would read "X › X", so its title is left out.
  if (group && group.items.length >= 2 && group.label !== route.nav.label) crumbs.push({ label: group.label });
  crumbs.push({ label: route.nav.label, to: route.path });
  return crumbs;
}

/**
 * Whether the signed-in user may open `pathname`. The governing roles come from the page's own nav
 * entry, else its route-level `roles` (deep-link pages with no nav entry), else its nearest nav
 * parent (the same rule as breadcrumbs). A path with no registered route, or whose governing route
 * declares no roles, stays open. `group` lets the shell pick its denial copy.
 */
export function routeAccess(
  pathname: string,
  roles: readonly Role[],
  operator: boolean,
): { allowed: true } | { allowed: false; group: NavGroupId } {
  const current = featureRoutes.find((candidate) => matchPath(candidate.path, pathname) !== null);
  if (!current) return { allowed: true };
  const parent = isNavRoute(current) ? current : nestingParent(current.path);
  const governing = isNavRoute(current) ? current.nav.roles : (current.roles ?? parent?.nav.roles);
  if (!governing) return { allowed: true };
  const granted = new Set<Role>(roles);
  if (operator) granted.add("platform_operator");
  if (governing.some((role) => granted.has(role))) return { allowed: true };
  return { allowed: false, group: parent?.nav.group ?? "general" };
}

/** Page label for `pathname` (last breadcrumb crumb), or null when the route has none. */
export function pageTitleFor(pathname: string): string | null {
  const crumbs = breadcrumbFor(pathname);
  return crumbs[crumbs.length - 1]?.label ?? null;
}

/** Longest nav route whose pattern is a path prefix of `path` (segment-aware). */
function nestingParent(path: string): NavRoute | undefined {
  return navRoutes
    .filter((route) => path.startsWith(`${route.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
