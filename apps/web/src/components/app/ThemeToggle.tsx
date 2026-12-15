import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { type ThemeChoice, useTheme } from "@/lib/theme";
import { esCO } from "@/locales/es-CO";
import { Button } from "@/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/ui/tooltip";

const themeIcon: Record<ThemeChoice, LucideIcon> = { light: Sun, dark: Moon, system: Monitor };
const nextTheme: Record<ThemeChoice, ThemeChoice> = { light: "dark", dark: "system", system: "light" };

/**
 * Single icon button: shows the current mode and cycles light, dark, system on each click. Used in the app shell and
 * on login. RF-103: a visually hidden live region announces the new theme after each click, since the tooltip text
 * alone is not announced and the button label only names the next choice.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { choice, setChoice } = useTheme();
  const CurrentIcon = themeIcon[choice];
  const next = nextTheme[choice];
  const tooltip = `${esCO.theme.label}: ${esCO.theme[choice]}`;

  return (
    <>
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`${esCO.theme.cycle} ${esCO.theme[next]}`}
              onClick={() => setChoice(next)}
              className={cn("size-11 shrink-0 md:size-10", className)}
            >
              <CurrentIcon aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{tooltip}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <span role="status" aria-live="polite" className="sr-only">
        {tooltip}
      </span>
    </>
  );
}
