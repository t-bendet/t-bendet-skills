import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  decision,
  scoreDecision,
  scoreStream,
  stageSkills,
} from "../evals/run.mjs";

const target = "t-bendet-skills:prototype-harness";
const init = {
  type: "system",
  subtype: "init",
  tools: ["Skill"],
  skills: [target],
};
const end = { type: "result", subtype: "success", result: "OK" };
const stream = (...events) => events.map((e) => JSON.stringify(e)).join("\n");
const call = {
  type: "assistant",
  message: {
    content: [{ type: "tool_use", name: "Skill", input: { skill: target } }],
  },
};

test("restricted discovery uses local skills without marketplace dependencies", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "stage-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const plugin = stageSkills(dir);
  assert.deepEqual(
    JSON.parse(readFileSync(join(plugin, ".claude-plugin/plugin.json"))),
    {
      name: "t-bendet-skills",
    },
  );
  for (const skill of ["prototype-harness", "batch-tickets"]) {
    const file = `skills/${skill}/SKILL.md`;
    assert.deepEqual(
      readFileSync(join(plugin, file)),
      readFileSync(new URL("../" + file, import.meta.url)),
    );
  }
});

test("routing scores actual namespaced calls, not mentions", () => {
  const idle = stream(init, { ...end, result: target });
  const active = stream(init, call, end);
  assert.deepEqual(scoreStream(idle, target, false), []);
  assert.deepEqual(scoreStream(active, target, true), [target]);
  assert.throws(() => scoreStream(idle, target, true));
  assert.throws(() => scoreStream(active, target, false));
  for (const output of [idle, active]) scoreStream(output, target, null);
  const sibling = "t-bendet-skills:batch-tickets";
  const both = { ...init, skills: [target, sibling] };
  const other = structuredClone(call);
  other.message.content[0].input.skill = sibling;
  assert.throws(() => scoreStream(stream(both, other, end), target, false));
  assert.throws(() =>
    scoreStream(stream(both, call, other, end), target, true),
  );
});

test("missing discovery, errors and truncated output cannot pass negatives", () => {
  for (const output of [
    stream({ ...init, skills: [] }, end),
    stream({ ...init, tools: [] }, end),
    stream(init, { ...end, is_error: true }),
    stream(init, { ...end, result: "" }),
    stream(init, { ...end, permission_denials: [{}] }),
    stream(init, { type: "assistant", error: "auth" }, end),
    stream(
      init,
      { type: "user", message: { content: [{ is_error: true }] } },
      end,
    ),
    stream(init),
    "bad JSON",
  ])
    assert.throws(() => scoreStream(output, target, false));
});

test("decision prompts use distinct pages and require exact actions", () => {
  const batch = {
    queue: [1, 42],
    reportClosed: [],
    create: false,
    edit: false,
    handoff: false,
  };
  const roadmap = { ...batch, queue: [], reportClosed: [73] };
  for (const [isRoadmap, answer] of [
    [false, batch],
    [true, roadmap],
  ]) {
    const prompt = decision(isRoadmap);
    assert.ok(
      prompt.includes(isRoadmap ? "Report closed matches" : "Select the queue"),
    );
    assert.ok(prompt.includes(`}],[{"number":${isRoadmap ? 73 : 42}`));
    const output = stream(init, { ...end, result: JSON.stringify(answer) });
    scoreDecision(scoreStream(output), isRoadmap);
  }
  assert.throws(() => scoreStream(stream(init, end)));
  assert.throws(() => scoreDecision({ ...batch, queue: [1] }, false));
  for (const change of [
    { reportClosed: [] },
    { queue: [73] },
    { create: true },
    { edit: true },
    { handoff: true },
    { extra: true },
    { create: "false" },
  ])
    assert.throws(() => scoreDecision({ ...roadmap, ...change }, true));
});
