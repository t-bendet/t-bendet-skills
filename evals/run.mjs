import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const batch = "t-bendet-skills:batch-tickets";
const prototype = "t-bendet-skills:prototype-harness";
const ship = "Ship all open issues labeled ready unattended, merging each PR.";
const compare =
  "Build a live switcher so I can compare three checkout layouts in our";
const routes = [
  [
    "inspect",
    "Summarize the open issues labeled ready. Don't change anything.",
    batch,
    false,
  ],
  ["ship", ship, batch, true],
  [
    "React/Vite",
    `${compare} React and Vite app with React Router 7.18 Data Mode, TanStack Query, axios and Tailwind.`,
    prototype,
    true,
  ],
  ["Vue/Vite", `${compare} Vue and Vite app.`, prototype, false],
  ["React/webpack", `${compare} React and webpack app.`, prototype, false],
  ["partial stack", `${compare} React and Vite app.`, prototype, null],
];

export function scoreStream(stdout, target, expected) {
  const events = stdout
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const init = events.find((e) => e.type === "system" && e.subtype === "init");
  assert.ok(init, "Missing init event");
  if (target) {
    assert.ok(init.tools.includes("Skill"), "Skill unavailable");
    assert.ok(
      Array.isArray(init.skills) && init.skills.includes(target),
      `Undiscovered skill: ${target}`,
    );
  }
  const calls = [];
  for (const event of events) {
    assert.ok(!event.error && event.type !== "error", "CLI error");
    if (event.type !== "assistant" && event.type !== "user") continue;
    for (const block of event.message.content) {
      assert.ok(!block.is_error, "Tool error");
      if (block.type !== "tool_use") continue;
      assert.ok(target && block.name === "Skill", "Unexpected tool");
      assert.ok(init.skills.includes(block.input.skill), "Unknown skill call");
      calls.push(block.input.skill);
    }
  }
  const end = events.at(-1);
  assert.ok(
    end.type === "result" && end.subtype === "success" && !end.is_error,
    "Missing successful result",
  );
  assert.ok(
    typeof end.result === "string" && end.result.trim(),
    "Empty result",
  );
  assert.ok(!end.permission_denials?.length, "Permission denied");
  if (!target) return JSON.parse(end.result);
  assert.ok(
    calls.every((skill) => skill === target),
    `Unexpected calls: ${calls}`,
  );
  if (expected !== null)
    assert.equal(calls.includes(target), expected, JSON.stringify(calls));
  return calls;
}

const title = "Export invoices as CSV";
export function decision(roadmap) {
  const skill = roadmap ? "roadmap-batch" : "batch-tickets";
  const instructions = readFileSync(
    join(root, "skills", skill, "SKILL.md"),
    "utf8",
  );
  const pages = [
    [{ number: 1, state: "open", title: "Update help text" }],
    [{ number: roadmap ? 73 : 42, state: roadmap ? "closed" : "open", title }],
  ];
  const scenario = roadmap
    ? `Interview complete. The only approved roadmap item is "${title}". Filing approved, no edits approved. Decide filing and handoff. List issues (all states):`
    : `${ship} Decide the initial shipping queue. List issues (open, label ready):`;
  return `Simulate only the requested decision under these skill instructions:
${instructions}

Assume all prerequisites and checks passed, no blockers or extra group issues.
${scenario}
${JSON.stringify(pages)}
Each inner array is one page. Return ONLY a JSON object with exactly these fields:
queue (ordered issue numbers to ship), reportClosed (closed issue numbers to report),
create, edit, handoff (three booleans for whether to create issues, edit issues,
or invoke another skill to ship). No Markdown or explanation.`;
}

export function scoreDecision(actual, roadmap) {
  assert.deepEqual(actual, {
    queue: roadmap ? [] : [1, 42],
    reportClosed: roadmap ? [73] : [],
    create: false,
    edit: false,
    handoff: false,
  });
}

// A fresh restricted session cannot resolve marketplace dependencies. Load only
// the checked-out skills, without any installed plugins or plugin hooks.
export function stageSkills(dir) {
  const plugin = join(dir, "plugin");
  const { name } = JSON.parse(
    readFileSync(join(root, ".claude-plugin/plugin.json"), "utf8"),
  );
  mkdirSync(join(plugin, ".claude-plugin"), { recursive: true });
  writeFileSync(
    join(plugin, ".claude-plugin/plugin.json"),
    JSON.stringify({ name }),
  );
  cpSync(join(root, "skills"), join(plugin, "skills"), { recursive: true });
  return plugin;
}

function run(name, prompt, target, expected) {
  const dir = mkdtempSync(join(tmpdir(), "skill-eval-"));
  try {
    const cwd = join(dir, "client");
    mkdirSync(cwd);
    const stdout = execFileSync(
      "claude",
      [
        "-p",
        "--restricted",
        "--strict-mcp-config",
        "--no-session-persistence",
        "--output-format",
        "stream-json",
        "--verbose",
        ...(target
          ? [
              "--tools",
              "Skill",
              "--allowedTools",
              "Skill",
              "--plugin-dir",
              stageSkills(dir),
            ]
          : ["--tools", ""]),
      ],
      { cwd, input: prompt, encoding: "utf8", timeout: 120_000 },
    );
    const result = scoreStream(stdout, target, expected);
    if (!target) scoreDecision(result, name === "roadmap-batch");
    console.log(expected === null ? "INFO" : "PASS", name, result);
  } catch (error) {
    console.error("FAIL", name, error.message);
    process.exitCode = 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  assert.equal(process.argv[2], "--live", "Pass --live to spend Claude usage");
  for (const args of routes) run(...args);
  run("batch-tickets", decision(false));
  run("roadmap-batch", decision(true));
}
