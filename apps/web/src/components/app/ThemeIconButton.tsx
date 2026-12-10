import { Monitor, Moon, Sun } from "lucide-react";
import { type ThemeChoice, useTheme } from "@/lib/theme.ts";
import { authStrings } from "@/features/auth/strings.ts";

const NEXT: Record<ThemeChoice, ThemeChoice> = { light: "dark", dark: "system", system: "light" };

/** One icon button that cycles light, dark, system. The icon shows the current mode, the label names it. */
export function ThemeIconButton() {
  const t = authStrings.theme;
  const { choice, setChoice } = useTheme();
  const labels: Record<ThemeChoice, string> = { light: t.light, dark: t.dark, system: t.system };
  const Icon = choice === "light" ? Sun : choice === "dark" ? Moon : Monitor;

  return (
    <button
      type="button"
      onClick={() => setChoice(NEXT[choice])}
      title={`${t.label}: ${labels[choice]}`}
      aria-label={`${t.label}: ${labels[choice]}. ${t.cycle} ${labels[NEXT[choice]]}`}
      className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-border text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  );
}
