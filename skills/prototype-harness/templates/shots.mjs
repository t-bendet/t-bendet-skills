/* global process, URL, console */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { planShots } from "./matrix.mjs";

// repo: fill this block from the repo's harness guide, "Screenshot run".
const repoSettings = {
  origin: "http://localhost:5173",
  // A package.json, relative to the repo root, whose dependencies include @playwright/test.
  playwrightFrom: "package.json",
  // { path, data } for a JSON sign-in request with a seeded test user, or null for no sign-in.
  signIn: null,
  output: ".scratch/prototype-shots",
};

// cases: add routes and interactions here; capture() records the current state,
// and capture("settled") records a second frame after a case's readiness assertion.
const cases = [
  {
    name: "home",
    path: "/",
    async run({ page, capture }) {
      await page.getByRole("main").waitFor();
      await capture();
    },
  },
];

const folder = dirname(fileURLToPath(import.meta.url));
const topic = basename(folder);
const [filter = "", origin = repoSettings.origin] = process.argv.slice(2);
const { groups, switcherAttribute, writeChoices } = await loadConfig();
const switcher = `[${switcherAttribute}]`;
const jobs = planShots({ topic, groups, cases, filter });
const repo = repositoryRoot(folder);
const output = join(repo, repoSettings.output, topic);
const { chromium, request } = loadPlaywright(repo);
await mkdir(output, { recursive: true });

const storageState = await signIn(request, repoSettings.signIn);
const browser = await chromium.launch();
try {
  for (const job of jobs) await runCase(browser, job);
} finally {
  await browser.close();
}

async function runCase(browser, { params, scenario, viewport, name }) {
  const context = await browser.newContext({ viewport, storageState });
  try {
    const page = await context.newPage();
    const url = new URL(scenario.path, origin);
    writeChoices(url.searchParams, params);
    await page.goto(url.href);
    await page.locator(switcher).waitFor();

    async function capture(phase = "") {
      if (phase !== "" && phase !== "settled") {
        throw new Error('Capture phase must be empty or "settled"');
      }
      const path = join(output, `${name}${phase ? `-${phase}` : ""}.png`);
      const style = `${switcher},[class*=tsqd]{display:none!important}`;
      await page.screenshot({ path, fullPage: true, style });
      console.log(path);
    }
    await scenario.run({ page, capture, params });
  } finally {
    await context.close();
  }
}

// Retrying failed logins can rate-limit the seeded user.
async function signIn(request, credentials) {
  if (!credentials) return;
  const api = await request.newContext({ baseURL: origin });
  try {
    const login = await api.post(credentials.path, { data: credentials.data });
    if (!login.ok()) throw new Error(`Sign-in failed: ${login.status()}`);
    return await api.storageState();
  } finally {
    await api.dispose();
  }
}

function repositoryRoot(dir) {
  while (!existsSync(join(dir, ".git"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Cannot find the repository root");
    dir = parent;
  }
  return dir;
}

async function loadConfig() {
  try {
    return await import("./config.ts");
  } catch (cause) {
    if (cause.code !== "ERR_UNKNOWN_FILE_EXTENSION") throw cause;
    throw new Error(
      "Cannot load config.ts: this script needs a Node that runs TypeScript files directly (22.18 or newer)",
      { cause },
    );
  }
}

function loadPlaywright(repo) {
  const require = createRequire(join(repo, repoSettings.playwrightFrom));
  try {
    return require("@playwright/test");
  } catch (cause) {
    throw new Error(
      `Cannot load @playwright/test from ${repoSettings.playwrightFrom}: point repoSettings.playwrightFrom at a package.json that depends on it`,
      { cause },
    );
  }
}
