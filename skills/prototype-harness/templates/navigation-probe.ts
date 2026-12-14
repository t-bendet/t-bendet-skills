import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { createContext, type MiddlewareFunction } from "react-router";
import { proto, setTimings } from "./store";

type Navigation = { start: number; wait?: number };
const timingContext = createContext<Navigation>();

export const probeStart: MiddlewareFunction = async (
  { context, request },
  next,
) => {
  const timing: Navigation = { start: performance.now() };
  context.set(timingContext, timing);
  setTimings({});
  try {
    return await next();
  } finally {
    if (!request.signal.aborted) {
      setTimings({
        wait: timing.wait,
        total: Math.round(performance.now() - timing.start),
      });
    }
  }
};

// Map each route pattern to the app's query keys before comparing cold navigations.
const routeKeys: [pattern: RegExp, keys: QueryKey[]][] = [];

function destinationKeys(pathname: string): QueryKey[] {
  return routeKeys.flatMap(([pattern, keys]) =>
    pattern.test(pathname) ? keys : [],
  );
}

export const probeAfterUser =
  (queryClient: QueryClient): MiddlewareFunction =>
  async ({ context, request }, next) => {
    if (request.signal.aborted) return next();
    const timing = context.get(timingContext);
    timing.wait = Math.round(performance.now() - timing.start);
    setTimings({ wait: timing.wait });
    const { pathname } = new URL(request.url);
    const state = proto();
    if (
      "cache" in state &&
      state.cache === "cold" &&
      typeof window !== "undefined" &&
      pathname !== window.location.pathname
    ) {
      for (const queryKey of destinationKeys(pathname)) {
        queryClient.removeQueries({ queryKey });
      }
    }
    return next();
  };
