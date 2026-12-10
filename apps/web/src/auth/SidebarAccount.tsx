import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronsUpDown, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { readDevUserId } from "@/api/dev-session";
import { esCO } from "@/locales/es-CO";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/ui/dropdown-menu";
import { SidebarMenuButton, SidebarMenuItem } from "@/ui/sidebar";
import { changeActiveCoproperty, endSessionCache } from "./active-coproperty";
import { authClient } from "./client";
import { DEV_AUTH_BYPASS } from "./dev-auth";

/** Session identity and account actions for the sidebar footer. Renders nothing without a session. Mount inside a SidebarMenu. */
export function SidebarAccount() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data } = authClient.useSession();
  const user = data?.user;
  if (!user) return null;
  const displayName = DEV_AUTH_BYPASS ? esCO.consejo.devTitle : user.name;
  const displayEmail = DEV_AUTH_BYPASS ? `#${readDevUserId().slice(-4)}` : user.email;

  const signOut = () => {
    authClient.signOut().finally(() => {
      void endSessionCache(qc).then(() => navigate("/entrar", { replace: true }));
    });
  };

  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton size="lg">
            <span
              aria-hidden
              className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-semibold text-primary-foreground"
            >
              {initialsOf(displayName)}
            </span>
            <div className="grid min-w-0 flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{displayName}</span>
              <span className="truncate text-xs text-muted-foreground">{displayEmail}</span>
            </div>
            <ChevronsUpDown aria-hidden className="ml-auto size-4 shrink-0" />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-56" aria-label={esCO.shell.account}>
          <DropdownMenuItem onSelect={() => changeActiveCoproperty(qc, null)}>
            <ArrowLeftRight aria-hidden />
            {esCO.auth.changeCoproperty}
          </DropdownMenuItem>
          {!DEV_AUTH_BYPASS && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={signOut}>
                <LogOut aria-hidden />
                {esCO.auth.signOut}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

/** First letters of the first two words, e.g. "Ana Gómez" → "AG". */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}
