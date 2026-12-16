---
name: prototype-harness
description: "Use for a UI or loading prototype comparing several variants live in a React and Vite client: a copyable switcher, loading probes and screenshot matrix."
---

Use this harness when a UI or loading question needs several variants compared live in the
client. It can run independently of `mattpocock-skills:prototype`.

The templates assume **React, Vite, React Router middleware, TanStack Query, an axios client and
Tailwind**. Resolve bundled links from `${CLAUDE_SKILL_DIR}`. Check the consuming repo against the
[guide contract](../../CONTRACT.md) with
`"${CLAUDE_SKILL_DIR}/../../scripts/check-contract.sh" <repo> prototype-harness`.
Direct the user to `setup-t-bendet-skills` for missing names. The paths, lessons and names
in `<angle brackets>` below come from the repo's `docs/agents/prototype-harness.md`.

## Router compatibility

React Router [stabilized](https://reactrouter.com/changelog#v790) `createContext` and
`MiddlewareFunction` in 7.9.0. Prefer **Data Mode on 7.9.3 or later within v7**.
[7.9.3](https://reactrouter.com/changelog#v793) fixed an initial-load 404 with middleware
and no loaders. In a 7.9.2 trial the probes reported timings despite a 404.

- In [v7 Data Mode](https://reactrouter.com/7.18.7/how-to/middleware#quick-start-data-mode),
  root route `middleware` runs without a runtime flag. For typed `context` on
  [7.9.1 or later](https://reactrouter.com/changelog#v791) within v7, augment
  `react-router` with `interface Future { v8_middleware: true }` in a declaration file
  that imports `"react-router"`.
- In v7 Framework Mode, enable `future.v8_middleware: true` in `react-router.config.ts`
  and adapt the example to the root route module's `clientMiddleware` export.
- Declarative Mode has no route middleware. [v8](https://reactrouter.com/changelog#v800)
  removed the flag and no longer needs the augmentation. It is outside the tested path.

## Copy and configure

Read the guide's **Lessons** and ask whether the whole variant family is acceptable before
building it. Copy [templates/](templates/) from `${CLAUDE_SKILL_DIR}/templates/` into
`<prototype folder>/<topic>/`. In `config.ts` set the issue number,
named axes of `{ key, name }` options, and named toggle value lists. Each list is nonempty; its
first option is the default. Use distinct axis/toggle names, reserving `timings` for measurements
and avoiding any app-owned query parameters. Values within a row must be distinct as URL strings.
Keep `config.ts` import-free and use erasable TypeScript so Node can load it in `shots.mjs`.
For issue 42, the sessionStorage key is `PROTOTYPE-42` and `commentMarker` is `PROTOTYPE (#42)`.
Update the copied README's one-line plan and bar-row table. Wire the compared views with
`useChoices()`. Loaders and middleware read `proto()`. Changing a choice does not rerun loaders.

## Install checklist

Mark every touch point outside the copied folder, including imports and every compared view
that reads the store, with the value of `commentMarker`. Substitute the actual issue number
for `n` throughout. For issue 42, `git grep -F 'PROTOTYPE (#42)'` must list the cleanup sites.
Use the guide's **Install sites**. Dependency, lockfile and ignore-file additions cannot carry the marker: list
them in the copied README and revert them by hand at cleanup.

In production and during server rendering the store supplies defaults without touching the URL
or browser storage. Vitest runs with `import.meta.env.DEV` enabled.

- [ ] In the `<root layout>`, import `PrototypeSwitcher` from the copied folder and mount
      `{import.meta.env.DEV && <PrototypeSwitcher />}` beside `<Outlet />`. The switcher also
      returns `null` outside development.
- [ ] For latency, import `installPrototypeLatency` in the `<API client>`. Where the axios
      instance is created, call `installPrototypeLatency(instance)` under
      `if (import.meta.env.DEV)` once the instance exists.
- [ ] For navigation measurements, import both probes in the `<router>`. In Data Mode,
      use the current root list as `existingMiddleware` (use `[]` inline if absent).
      Put `probeStart` first and `probeAfterUser` after the middleware to measure.
      Keep the production list unchanged. This example measures the entire root list.

```tsx
const rootRoute = {
  // PROTOTYPE (#n)
  middleware: import.meta.env.DEV && typeof window !== "undefined"
    ? [probeStart, ...existingMiddleware, probeAfterUser(queryClient)]
    : existingMiddleware,
};
```

Where the query client is out of scope in the `<router>`, pass it into the router factory and mark
that call site too.

For a purely visual prototype, keep the switcher and omit the two loading install sites.

## Loading toolbox

Take `latency.ts` when requests must stay pending long enough to compare: define a numeric
`delay` toggle in milliseconds. It delays only requests through the axios instance.

`navigation-probe.ts` measures elapsed milliseconds from `probeStart`. `wait` ends on entry
to `probeAfterUser`. `total` ends when `probeStart`’s `await next()` settles, including
downstream work awaited on the way back. Neither measures React commit or paint.

Save `const before = proto().timings`. Run one client-side navigation without overlapping
fetchers, revalidations or other navigations. Confirm the intended view renders successfully.
Require `proto().timings !== before` and numeric values with `0 ≤ wait ≤ total`.
Discard failed, stale or incomplete runs and check root middleware placement before retrying.

Define `cache: ["cold", "warm"]` for query removal. Without it the probes only measure.

Fill `routeKeys` from the guide's **Query keys** before claiming a cold-cache comparison: it
maps route patterns to the feature-owned query keys. It ships empty so it cannot evict unrelated
data. Removal runs only when the destination pathname changes.

For components that also need measurement updates, `useProto().timings` exposes `wait` and
`total` in milliseconds without persisting them.
Use the switcher's marked `extras` slot for one-offs, such as a last-navigation readout or a button
shown on one route. Add the session's local state alongside that control.

## Screenshot matrix

Fill the `repoSettings` block at the top of the copied `shots.mjs` from the guide's **Screenshot run**.
Use a Node that runs TypeScript files directly (22.18 or newer), since the script imports
`config.ts`; start the local API and the Vite dev client (a production preview
hides the bar), then run:

```sh
node <prototype folder>/<topic>/shots.mjs [filter] [origin]
```

The optional first argument is a substring of the full filename stem. The second is the client
origin, defaulting to the `repoSettings` block's; pass `""` as the filter to capture everything on a
custom origin. Pass the origin as Vite prints it: a client on `localhost` refuses `127.0.0.1`.
The script signs in once when the `repoSettings` block has a sign-in request, reuses the
storageState, and visits every axis/toggle combination at phone 390×844 and desktop 1440×900.

Edit only the marked `cases` section for the scenario paths, interactions and readiness checks.
Call `capture()` at the comparison point and optionally `capture("settled")` after its readiness
assertion. Every capture hides the bar and query devtools. Files land in `<output folder>/<topic>/`
as `<topic>-{variant}-{case}-{viewport}[-settled].png`; `variant` includes every axis/toggle name
and value. A zero-delay capture shows the settled page; filter on a nonzero `delay` for a pending
one. A failed sign-in stops the run instead of retrying against a login rate limit.

## Rules

- Start loading comparisons cold. A stale time plus hover or focus prefetches can resolve a
  revisited route in milliseconds, hiding the loading state.
- Measure the middleware wait before trusting a streaming variant. A root middleware that awaits
  a request before calling `next()` delays downstream loaders.
- Hide development chrome in every screenshot, including the collapsed switcher and query tools.

## Cleanup

Record lessons and the issue number in the guide. Use the marker search to remove the temporary
imports, controls and wiring, keeping any chosen design. Restore the original middleware and
remove only prototype-specific dependencies and ignore entries listed in the copied README.
Delete the copied folder, repeat the marker search and run the client's checks.
