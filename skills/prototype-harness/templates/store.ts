import { useSyncExternalStore } from "react";
import { groups, storageKey, type Choices } from "./config";

export { groups, type Choices };

type Timings = { wait?: number | undefined; total?: number | undefined };
type State = Choices & { timings: Timings };
const active = import.meta.env.DEV && typeof window !== "undefined";

const defaults = Object.fromEntries(
  groups.map(({ key, options }) => [key, options[0].value]),
) as Choices;

function parseChoices(read: (key: keyof Choices) => unknown): Partial<Choices> {
  return Object.fromEntries(
    groups.flatMap(({ key, options }) => {
      const value = read(key);
      if (value == null) return [];
      const option = options.find(
        (option) => String(option.value) === String(value),
      );
      return option ? [[key, option.value]] : [];
    }),
  );
}

function sessionChoices(): Partial<Choices> {
  try {
    const saved: unknown = JSON.parse(
      sessionStorage.getItem(storageKey) ?? "{}",
    );
    if (saved && typeof saved === "object") {
      const record: Record<string, unknown> = { ...saved };
      return parseChoices((key) => record[key]);
    }
  } catch {
    // A stale or unavailable session must not prevent the prototype from opening.
  }
  return {};
}

function initialChoices() {
  if (!active) return defaults;
  const params = new URLSearchParams(window.location.search);
  return {
    ...defaults,
    ...sessionChoices(),
    ...parseChoices((key) => params.get(key)),
  };
}

const server: State = { ...defaults, timings: {} };
let choices = initialChoices();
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
  for (const { key } of groups) url.searchParams.set(key, String(choices[key]));
  if (url.href !== window.location.href) {
    // Keep React Router's location key and history index without rerunning loaders.
    window.history.replaceState(window.history.state, "", url);
  }
}

export function setProto(patch: Partial<Choices>) {
  if (!active) return;
  choices = { ...choices, ...parseChoices((key) => patch[key]) };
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
