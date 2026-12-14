import { useSyncExternalStore } from "react";
import {
  defaults,
  initialChoices,
  readChoices,
  storageKey,
  writeChoices,
  type Choices,
} from "./config";

type Timings = { wait?: number | undefined; total?: number | undefined };
type State = Choices & { timings: Timings };
const active = import.meta.env.DEV && typeof window !== "undefined";

function readSession(): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
  } catch {
    // Browsers can block storage, and an earlier prototype may have left invalid JSON.
    return null;
  }
}

const server: State = { ...defaults, timings: {} };
let choices = active
  ? initialChoices(new URLSearchParams(window.location.search), readSession())
  : defaults;
let state: State = { ...choices, timings: {} };
const listeners = new Set<() => void>();

function persist() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(choices));
  } catch {
    // URL choices still work when browser storage is unavailable.
  }
}

if (active) persist();

export const proto = () => state;

export function syncUrl() {
  if (!active) return;
  const url = new URL(window.location.href);
  writeChoices(url.searchParams, choices);
  if (url.href !== window.location.href) {
    // Keep React Router's location key and history index without rerunning loaders.
    window.history.replaceState(window.history.state, "", url);
  }
}

export function setProto(patch: Partial<Choices>) {
  if (!active) return;
  choices = readChoices((key) => patch[key], choices);
  persist();
  syncUrl();
  publish({ ...choices, timings: state.timings });
}

export function setTimings(timings: Timings) {
  if (!active) return;
  publish({ ...choices, timings });
}

function publish(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useChoices = () =>
  useSyncExternalStore(
    subscribe,
    () => choices,
    () => defaults,
  );
export const useProto = () =>
  useSyncExternalStore(subscribe, proto, () => server);
