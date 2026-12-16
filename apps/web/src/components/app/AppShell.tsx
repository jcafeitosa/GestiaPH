import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, ChevronRight, ChevronsUpDown } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef } from "react";
import { Link, Navigate, NavLink, useLocation } from "react-router-dom";
import { SidebarAccount } from "@/auth/SidebarAccount";
import { copropertyLabel, useActiveMembership, usePlatformOperator, usePlatformTwoFactor } from "@/auth/session";
import { switchCoproperty } from "@/auth/switch-coproperty";
import { DevSessionPanel } from "@/components/DevSessionPanel";
import { breadcrumbFor, dashboardFor, pageTitleFor, routeAccess, visibleGroups } from "@/components/app/nav";
import { PageHeader } from "@/components/app/PageHeader";
import { StateMessage } from "@/components/app/StateMessage";
import { ThemeToggle } from "@/components/app/ThemeToggle";
import { Button } from "@/ui/button";
import { cn } from "@/lib/utils";
import { esCO } from "@/locales/es-CO";
import { porteriaEs } from "@/locales/es-CO/porteria";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ui/collapsible";
import { Skeleton } from "@/ui/skeleton";

const PORTERIA_ENTRY_PATH = "/porteria/entrada";

/** Application frame: navigation sidebar, topbar with breadcrumb and theme, and the routed content. */
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const firstNavigation = useRef(true);

  // RF-103: on every client-side navigation the document title names the new page and focus
  // moves to the content landmark, so keyboard and screen-reader users land on the page
  // instead of staying on the sidebar link they activated. The initial mount keeps focus put.
  useEffect(() => {
    const title = pageTitleFor(pathname);
    document.title = title ? `${title} · ${esCO.brand}` : esCO.brand;
    if (firstNavigation.current) {
      firstNavigation.current = false;
      return;
    }
    const main = document.getElementById("main-content");
    main?.focus({ preventScroll: true });
    main?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <SidebarProvider>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
      >
        {esCO.shell.skipToContent}
      </a>
      <AppSidebar />
      <SidebarInset id="main-content" tabIndex={-1} className="min-w-0 outline-none">
        <Topbar />
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="mx-auto w-full min-w-0 max-w-7xl flex-1 p-4 md:p-6"
        >
          <RouteGate>{children}</RouteGate>
        </motion.div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Renders the routed page only when the signed-in user's roles grant its route (see routeAccess). */
function RouteGate({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const membership = useActiveMembership();
  const operator = usePlatformOperator();
  const twoFactor = usePlatformTwoFactor();
  const failed = membership.isError ? membership : operator.isError ? operator : null;
  if (failed) {
    return (
      <StateMessage
        variant="error"
        error={failed.error}
        retryLabel={esCO.table.retry}
        onRetry={() => void failed.refetch()}
      />
    );
  }
  if (membership.isPending || operator.isPending || twoFactor.isPending) return <Skeleton className="h-40 w-full" />;
  // CEO decision 2026-12-10 (M2 D-2): plataforma stays closed to an operator until two-factor auth is on.
  if (pathname.startsWith("/plataforma") && operator.data === true && twoFactor.data !== true) {
    return <Navigate to="/cuenta/seguridad" replace />;
  }
  const access = routeAccess(pathname, membership.active?.roles ?? [], operator.data === true);
  if (access.allowed) return <>{children}</>;
  const home = dashboardFor(membership.active?.roles ?? [], operator.data === true);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={esCO.shell.noAccessTitle}
        description={access.group === "porteria" ? porteriaEs.noAccess : esCO.shell.noAccessMessage}
      />
      {home === "/" ? null : (
        <div>
          <Button asChild>
            <Link to={home}>{esCO.shell.goToMyHome}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function AppSidebar() {
  const { pathname } = useLocation();
  const { active } = useActiveMembership();
  const operator = usePlatformOperator().data === true;
  const roles = active?.roles;
  const allGroups = useMemo(() => visibleGroups(roles ?? [], operator), [roles, operator]);
  const groups = allGroups.filter((group) => group.id !== "ajustes");
  const ajustes = allGroups.filter((group) => group.id === "ajustes").flatMap((group) => group.items);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <WorkspaceSwitcher />
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => {
          const GroupIcon = group.icon;
          return (
            <Collapsible key={group.id} defaultOpen className="group/collapsible">
              <SidebarGroup>
                <SidebarGroupLabel asChild>
                  <CollapsibleTrigger>
                    <GroupIcon aria-hidden="true" />
                    <span>{group.label}</span>
                    <ChevronRight
                      aria-hidden="true"
                      className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90"
                    />
                  </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                  <SidebarGroupContent>
                    <SidebarMenu>
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <SidebarMenuItem key={item.to}>
                            <SidebarMenuButton
                              asChild
                              isActive={pathname === item.to}
                              tooltip={item.label}
                              className="min-h-11 md:min-h-10"
                            >
                              {/* The portería entry screen is reached by full document navigation (reloadDocument renders
                                  a plain anchor): nginx gives /porteria its own CSP, with 'wasm-unsafe-eval' for the
                                  on-device MRZ OCR and camera permission, and a client-side route change would keep the
                                  page under the global CSP. See apps/web/nginx.conf. */}
                              <NavLink to={item.to} end reloadDocument={item.to === PORTERIA_ENTRY_PATH}>
                                <Icon aria-hidden="true" />
                                <span>{item.label}</span>
                              </NavLink>
                            </SidebarMenuButton>
                          </SidebarMenuItem>
                        );
                      })}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </CollapsibleContent>
              </SidebarGroup>
            </Collapsible>
          );
        })}
      </SidebarContent>
      <SidebarFooter>
        {ajustes.length > 0 && (
          <SidebarMenu>
            {ajustes.map((item) => {
              const Icon = item.icon;
              return (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={pathname === item.to} tooltip={item.label} className="min-h-11 md:min-h-10">
                    <NavLink to={item.to} end>
                      <Icon aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        )}
        <SidebarMenu>
          <SidebarAccount />
        </SidebarMenu>
        <div className="px-2 pb-2 group-data-[collapsible=icon]:hidden">
          <DevSessionPanel />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

/** Header identity: the active coproperty, with a menu to switch to another membership. */
function WorkspaceSwitcher() {
  const qc = useQueryClient();
  const { active, memberships } = useActiveMembership();
  const others = memberships.filter((m) => m.coproperty_id !== active?.coproperty_id);
  const name = active ? copropertyLabel(active) : esCO.shell.copropertyFallback;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              <span className="sr-only">{esCO.shell.workspace}</span>
              <span className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Building2 aria-hidden="true" className="size-4" />
              </span>
              <span className="grid min-w-0 flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate font-semibold">{esCO.brand}</span>
                <span className="truncate text-xs text-muted-foreground">{name}</span>
              </span>
              <ChevronsUpDown aria-hidden="true" className="ml-auto size-4 shrink-0 group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="bottom" align="start" className="min-w-56">
            <p className="px-2 py-1.5 text-xs text-muted-foreground">{esCO.shell.workspaceSwitch}</p>
            {others.map((m) => (
              <DropdownMenuItem key={m.coproperty_id} onSelect={() => void switchCoproperty(qc, m.coproperty_id)}>
                {copropertyLabel(m)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function Topbar() {
  const { pathname } = useLocation();
  const { active } = useActiveMembership();
  const operator = usePlatformOperator().data === true;
  const crumbs = routeAccess(pathname, active?.roles ?? [], operator).allowed ? breadcrumbFor(pathname) : [];

  return (
    <header className="sticky top-0 z-10 flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-3 md:px-4">
      <SidebarTrigger aria-label={esCO.shell.toggleNavigation} className="size-11 md:size-10" />
      {crumbs.length > 0 && (
        <nav aria-label={esCO.shell.breadcrumb} className="min-w-0 flex-1">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {crumbs.map((crumb, index) => {
              const isLast = index === crumbs.length - 1;
              return (
                <li key={`${index}-${crumb.label}`} className={cn("flex min-w-0 items-center gap-1.5", isLast && "flex-1")}>
                  {index > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />}
                  {crumb.to && !isLast ? (
                    <Link
                      to={crumb.to}
                      className="shrink-0 rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span aria-current={isLast ? "page" : undefined} className="truncate font-medium text-foreground">
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <ThemeToggle />
    </header>
  );
}
