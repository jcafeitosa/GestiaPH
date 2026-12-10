import type { QueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

const KEY = "gestiaph_coproperty_id";
// Dev-only default so GESTIAPH_E0_DEV_AUTH works without picking a coproperty first.
const DEV_DEFAULT_COPROPERTY = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const listeners = new Set<() => void>();

export function isCopropertyId(value: string): boolean {
  return UUID_V4.test(value);
}

export function getActiveCopropertyId(): string | null {
  const stored = localStorage.getItem(KEY);
  if (stored) return stored;
  return import.meta.env.DEV ? DEV_DEFAULT_COPROPERTY : null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useActiveCopropertyId(): string | null {
  return useSyncExternalStore(subscribe, getActiveCopropertyId);
}

/**
 * Switches the coproperty (or clears it with null). Cached data belongs to the previous
 * coproperty, so every query is reset before subscribers re-render.
 */
export function changeActiveCoproperty(
  qc: QueryClient,
  copropertyId: string | null,
): void {
  void qc.resetQueries();
  const next = copropertyId?.trim() ?? "";
  if (next) localStorage.setItem(KEY, next);
  else localStorage.removeItem(KEY);
  for (const listener of listeners) listener();
}
