import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { esCO } from "../locales/es-CO.ts";

export type ThemeChoice = "system" | "light" | "dark";

// Same storage key as the public site (apps/marketing), so a visitor keeps one choice across both.
const KEY = "gestiaph-theme";
const NEXT: Record<ThemeChoice, ThemeChoice> = { light: "dark", dark: "system", system: "light" };

function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function applyChoice(choice: ThemeChoice) {
  const root = document.documentElement;
  root.classList.toggle("light", choice === "light");
  root.classList.toggle("dark", choice === "dark");
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Storage blocked: the choice still applies for this page view.
  }
}

/** One icon button that cycles light, dark, system. The icon shows the current mode; the label names it. */
export function ThemeToggle() {
  const t = esCO.auth;
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    setChoice(readChoice());
  }, []);

  const labels: Record<ThemeChoice, string> = { light: t.themeLight, dark: t.themeDark, system: t.themeSystem };
  const Icon = choice === "light" ? Sun : choice === "dark" ? Moon : Monitor;
  const nextLabel = labels[NEXT[choice]];

  return (
    <button
      type="button"
      className="auth-theme"
      title={`${t.themeLabel}: ${labels[choice]}`}
      aria-label={`${t.themeLabel}: ${labels[choice]}. ${t.themeCycle} ${nextLabel}`}
      onClick={() => {
        const next = NEXT[choice];
        applyChoice(next);
        setChoice(next);
      }}
    >
      <Icon aria-hidden="true" width={18} height={18} />
    </button>
  );
}
