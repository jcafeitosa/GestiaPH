import { useEffect, useState } from "react";
import { esCO } from "../locales/es-CO.ts";

export type ThemeChoice = "system" | "light" | "dark";

// Same storage key as the public site (apps/marketing), so a visitor keeps one choice across both.
const KEY = "gestiaph-theme";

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

/** Three-way theme switch: system (default), light or dark. Keyboard reachable, labelled, persisted. */
export function ThemeToggle() {
  const t = esCO.auth;
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    setChoice(readChoice());
  }, []);

  const options: { value: ThemeChoice; label: string }[] = [
    { value: "system", label: t.themeSystem },
    { value: "light", label: t.themeLight },
    { value: "dark", label: t.themeDark },
  ];

  return (
    <div role="group" aria-label={t.themeLabel} className="auth-theme">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={choice === o.value}
          onClick={() => {
            applyChoice(o.value);
            setChoice(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
