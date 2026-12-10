import type { LucideIcon } from "lucide-react";
import { matchPath } from "react-router-dom";
import { featureRoutes } from "@/features/registry.ts";
import type { FeatureNav, FeatureRoute, NavGroupId, Role } from "@/features/types.ts";
import { esCO } from "@/locales/es-CO.ts";

export type NavItem = { to: string; label: string; icon: LucideIcon; roles?: readonly Role[] };
export type NavGroup = { id: NavGroupId; label?: string; items: NavItem[] };
export type Crumb = { label: string; to?: string };

// Fixed sidebar order. A group is shown only when at least one route declares nav in it.
const GROUP_ORDER: readonly NavGroupId[] = [
  "inicio",
  "consejo",
  "administracion",
  "directorio",
  "porteria",
  "residente",
  "plataforma",
];

// Every group has a label. The group title and its breadcrumb crumb show only when the group
// has two or more items: a single-item group would read "X › X".
const GROUP_LABEL: Record<NavGroupId, string> = {
  inicio: esCO.nav.home,
  consejo: esCO.nav.consejo,
  administracion: esCO.nav.admin,
  directorio: esCO.nav.directorio,
  porteria: esCO.nav.porteria,
  residente: esCO.nav.residente,
  plataforma: esCO.nav.plataforma,
};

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
  return items.length === 0
    ? []
    : [{ id, label: items.length >= 2 ? GROUP_LABEL[id] : undefined, items }];
});

/** Keeps the items the signed-in user may see; a group with no visible item is dropped. */
export function visibleGroups(roles: readonly Role[], operator: boolean): NavGroup[] {
  const granted = new Set<Role>(roles);
  if (operator) granted.add("platform_operator");
  return navGroups
    .map((group) => {
      const items = group.items.filter((item) => !item.roles || item.roles.some((role) => granted.has(role)));
      return { ...group, items, label: items.length >= 2 ? group.label : undefined };
    })
    .filter((group) => group.items.length > 0);
}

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
  if (group?.label) crumbs.push({ label: group.label });
  crumbs.push({ label: route.nav.label, to: route.path });
  return crumbs;
}

/**
 * Whether the signed-in user may open `pathname`. The governing route is the page's own nav entry,
 * or else its nearest nav parent (the same rule as breadcrumbs). A path with no registered route,
 * or whose governing route declares no roles, stays open. `group` lets the shell pick its denial copy.
 */
export function routeAccess(
  pathname: string,
  roles: readonly Role[],
  operator: boolean,
): { allowed: true } | { allowed: false; group: NavGroupId } {
  const current = featureRoutes.find((candidate) => matchPath(candidate.path, pathname) !== null);
  if (!current) return { allowed: true };
  const route = isNavRoute(current) ? current : nestingParent(current.path);
  if (!route?.nav.roles) return { allowed: true };
  const granted = new Set<Role>(roles);
  if (operator) granted.add("platform_operator");
  return route.nav.roles.some((role) => granted.has(role))
    ? { allowed: true }
    : { allowed: false, group: route.nav.group };
}

/** Longest nav route whose pattern is a path prefix of `path` (segment-aware). */
function nestingParent(path: string): NavRoute | undefined {
  return navRoutes
    .filter((route) => path.startsWith(`${route.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
}
