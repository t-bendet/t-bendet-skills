import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const checker = resolve(import.meta.dirname, "../scripts/check-contract.sh");
const templates = resolve(
  import.meta.dirname,
  "../skills/setup-t-bendet-skills/templates",
);

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "guide repo "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "docs/agents"), { recursive: true });
  const write = (file, text) => writeFileSync(join(root, file), text);
  const template = (name) =>
    readFileSync(join(templates, name + ".md"), "utf8")
      .replace(/<FILL: path to the roadmap.*?>/, "Road Plan.md")
      .replace(/<FILL:(?:[^<>]|<[^>]*>)*>/g, "example");
  const guides = {
    "docs/agents/issue-tracker.md": [
      "- **Read an issue**",
      "- **Create an issue**",
      "- **List issues**",
      "- **Comment on an issue**",
      "- **Make an issue a sub-issue of a parent**",
      template("issue-tracker-additions"),
    ].join("\n"),
    "docs/agents/triage-labels.md": "ready-for-agent\nready-for-human",
    "docs/agents/verification.md": template("verification"),
    "docs/agents/roadmap-group.md": template("roadmap-group"),
    "docs/agents/prototype-harness.md": template("prototype-harness"),
    "Road Plan.md": template("roadmap"),
  };
  const links = Object.keys(guides)
    .map((path) => "[guide](<" + path + ">)")
    .join("\n");
  write("AGENTS.md", links);
  for (const [path, text] of Object.entries(guides)) write(path, text);

  function check(status, ...skills) {
    const result = spawnSync(checker, [root, ...skills], {
      cwd: root,
      encoding: "utf8",
    });
    assert.equal(result.status, status, result.stderr + result.stdout);
    return result.stdout;
  }
  return { root, write, guides, links, check };
}

test("the scaffolded guides work together and each skill can run alone", (t) => {
  const { check } = fixture(t);
  check(0);
  for (const skill of ["batch-tickets", "roadmap-batch", "prototype-harness"])
    check(0, skill);
  check(2, "batch-tickets unknown");
});

test("roadmap handoff requires shipping guides once and leaves harness-only repos independent", (t) => {
  const { root, check } = fixture(t);
  rmSync(join(root, "docs/agents/verification.md"));
  check(0, "prototype-harness");
  assert.match(check(1, "roadmap-batch"), /verification\.md/);
  assert.equal(
    check(1, "batch-tickets", "roadmap-batch").match(/MISSING/g)?.length,
    1,
  );
});

test("AGENTS takes precedence and links must match the entire guide path", (t) => {
  const { root, write, links, check } = fixture(t);
  write("CLAUDE.md", links.replaceAll(/\[guide\]\(<(.*?)>\)/g, "@$1"));
  write("AGENTS.md", links.replace("triage-labels.md", "triage-labels.md.bak"));
  assert.match(check(1, "roadmap-batch"), /triage-labels\.md/);
  rmSync(join(root, "AGENTS.md"));
  check(0, "roadmap-batch");
});

test("examples and cloud overrides cannot supply a missing local operation", (t) => {
  const { write, guides, check } = fixture(t);
  const path = "docs/agents/issue-tracker.md";
  const example = "~~~md\n## Cloud sessions\n- **Read an issue**\n~~~\n";
  const tracker = guides[path]
    .replace("- **Read an issue**", example)
    .replace(
      "## Branching",
      "## Cloud sessions\n- **Read an issue**\n## Branching",
    );
  write(path, tracker);
  assert.match(check(1, "batch-tickets"), /operation \*\*Read an issue/);
  write(path, ("* **Read an issue**\n" + tracker).replaceAll("\n", "\r\n"));
  check(0, "batch-tickets");
});

test("both merge forms in a multiline operation are rejected", (t) => {
  const { write, guides, check } = fixture(t);
  const path = "docs/agents/issue-tracker.md";
  write(
    path,
    guides[path].replace(
      "**Merge a PR**",
      "**Merge a PR** gh pr merge --auto\n  or gh pr merge",
    ),
  );
  assert.match(check(1, "batch-tickets"), /keeps one form/);
});

test("unfilled markers in fenced commands and roadmap paths with spaces are reported", (t) => {
  const { write, guides, check } = fixture(t);
  const path = "docs/agents/verification.md";
  write(path, guides[path] + "\n```sh\n<FILL: build>\n```\n");
  write("Road Plan.md", guides["Road Plan.md"] + "\n<FILL: item>");
  const output = check(1, "roadmap-batch");
  assert.match(output, /UNFILLED .*verification\.md:\d+:<FILL: build>/);
  assert.match(output, /UNFILLED Road Plan\.md:\d+:<FILL: item>/);
});

test("a policy mentioned outside the closing ticket cannot substitute for its review line", (t) => {
  const { write, guides, check } = fixture(t);
  const path = "docs/agents/roadmap-group.md";
  write(path, guides[path].replace(/^Merge policy: stop at PR open$/m, ""));
  assert.match(check(1, "roadmap-batch"), /Merge policy/);
});

test("only items in the closing checklist count", (t) => {
  const { write, check } = fixture(t);
  const roadmap =
    "## How the roadmap is worked\n1. earlier\n**Closing re-triage.**\n";
  for (const item of ["1. close", "- [x] closed", "* [ ] close"]) {
    write("Road Plan.md", roadmap + item + "\n## Parked");
    check(0, "roadmap-batch");
  }
  write(
    "Road Plan.md",
    roadmap + "### Something else\n1. unrelated\n## Parked",
  );
  assert.match(check(1, "roadmap-batch"), /checklist items/);
});

test("a screenshot fact in the wrong section does not satisfy the harness guide", (t) => {
  const { write, guides, check } = fixture(t);
  const path = "docs/agents/prototype-harness.md";
  write(
    path,
    guides[path].replace("- Dev origin:", "- Other:") +
      "\n- Dev origin: localhost",
  );
  assert.match(check(1, "prototype-harness"), /Dev origin/);
  check(0, "batch-tickets");
});
