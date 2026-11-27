// Minimal client-side router built on the History API (no extra library).

import { useSyncExternalStore } from "react";

export type Route = "/" | "/game1" | "/game2" | "/game3" | "/compare";

const ROUTES: Route[] = ["/", "/game1", "/game2", "/game3", "/compare"];

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
}

function currentPath(): string {
  return window.location.pathname;
}

export function navigate(to: Route): void {
  if (to === window.location.pathname) return;
  window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Returns the current route, or null for an unknown path. */
export function useRoute(): Route | null {
  const path = useSyncExternalStore(subscribe, currentPath);
  return (ROUTES as string[]).includes(path) ? (path as Route) : null;
}
