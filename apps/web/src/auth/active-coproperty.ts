import type { QueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

const KEY = "gestiaph_coproperty_id";

const listeners = new Set<() => void>();

export function getActiveCopropertyId(): string | null {
  return localStorage.getItem(KEY);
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
 * coproperty, so in-flight queries are cancelled and every query is reset once the new id is stored.
 */
export function changeActiveCoproperty(
  qc: QueryClient,
  copropertyId: string | null,
): void {
  const next = copropertyId?.trim() ?? "";
  if (next) localStorage.setItem(KEY, next);
  else localStorage.removeItem(KEY);
  for (const listener of listeners) listener();
  void qc.cancelQueries().then(() => qc.resetQueries());
}

/**
 * Ends the session's cached state without refetching it (a refetch after sign-out or expiry
 * would 401 and re-enter the unauthorized handler), then drops the stored coproperty.
 */
export async function endSessionCache(qc: QueryClient): Promise<void> {
  await qc.cancelQueries();
  qc.clear();
  localStorage.removeItem(KEY);
  for (const listener of listeners) listener();
}
