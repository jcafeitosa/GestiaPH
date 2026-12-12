import { useEffect, useSyncExternalStore } from "react";

export const themeChoices = ["light", "dark", "system"] as const;
export type ThemeChoice = (typeof themeChoices)[number];

export function isThemeChoice(value: string): value is ThemeChoice {
  return (themeChoices as readonly string[]).includes(value);
}

const STORAGE_KEY = "gestiaph-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

// Keep in sync with the inline script in index.html, which applies the theme before paint.
function readChoice(): ThemeChoice {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored && isThemeChoice(stored) ? stored : "system";
}

function applyTheme(choice: ThemeChoice): void {
  const dark = choice === "dark" || (choice === "system" && matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle("dark", dark);
}

const subscribers = new Set<() => void>();

function subscribe(onChange: () => void): () => void {
  subscribers.add(onChange);
  return () => {
    subscribers.delete(onChange);
  };
}

export function setTheme(choice: ThemeChoice): void {
  // "system" is the default, so it is stored as an absent key, the same as the marketing site.
  if (choice === "system") localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, choice);
  applyTheme(choice);
  subscribers.forEach((notify) => notify());
}

/** Current theme choice, persisted in localStorage and following the OS when set to "system". */
export function useTheme(): { choice: ThemeChoice; setChoice: (choice: ThemeChoice) => void } {
  const choice = useSyncExternalStore(subscribe, readChoice, (): ThemeChoice => "system");

  useEffect(() => {
    applyTheme(choice);
    if (choice !== "system") return;
    const media = matchMedia(DARK_QUERY);
    const onSystemChange = () => applyTheme("system");
    media.addEventListener("change", onSystemChange);
    return () => media.removeEventListener("change", onSystemChange);
  }, [choice]);

  return { choice, setChoice: setTheme };
}
