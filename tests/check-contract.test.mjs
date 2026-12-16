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
const tracker = "docs/agents/issue-tracker.md";
const labels = "docs/agents/triage-labels.md";
const verification = "docs/agents/verification.md";
const group = "docs/agents/roadmap-group.md";
const harness = "docs/agents/prototype-harness.md";
const roadmap = "Road Plan.md";

function template(name) {
  return readFileSync(join(templates, name + ".md"), "utf8")
    .replace(/<FILL: path to the roadmap.*?>/, roadmap)
    .replace(/<FILL:(?:[^<>]|<[^>]*>)*>/g, "example");
}

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "guide repo "));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "docs/agents"), { recursive: true });
  const write = (file, text) => writeFileSync(join(root, file), text);
  const remove = (file) => rmSync(join(root, file));
  const edit = (file, change) =>
    write(file, change(readFileSync(join(root, file), "utf8")));
  const guides = {
    [tracker]: [
      "- **Read an issue**",
      "- **Create an issue**",
      "- **Comment on an issue**",
      "- **Make an issue a sub-issue of a parent**",
      template("issue-tracker-additions"),
    ].join("\n"),
    [labels]: "ready-for-agent\nready-for-human",
    [verification]: template("verification"),
    [group]: template("roadmap-group"),
    [harness]: template("prototype-harness"),
    [roadmap]: template("roadmap"),
  };
  write(
    "AGENTS.md",
    Object.keys(guides)
      .map((path) => `[guide](<${path}>)`)
      .join("\n"),
  );
  for (const [path, text] of Object.entries(guides)) write(path, text);

  function check(status, ...skills) {
    const result = spawnSync(checker, [root, ...skills], {
      cwd: root,
      encoding: "utf8",
    });
    if (result.error) throw result.error;
    assert.equal(result.status, status, result.stderr + result.stdout);
    return result.stdout;
  }
  return { write, edit, remove, check };
}

test("default checks cover every scaffold and reject unknown skills", (t) => {
  const { check, remove } = fixture(t);
  check(0);
  check(2, "batch-tickets", "unknown");
  check(2, "batch-tickets unknown");
  remove(harness);
  remove(labels);
  remove(verification);
  const result = check(1);
  for (const file of [harness, labels, verification])
    assert.ok(result.includes(file), result);
});

test("shipping needs no roadmap or harness", (t) => {
  const { check, remove } = fixture(t);
  for (const file of [labels, group, roadmap, harness]) remove(file);
  check(0, "batch-tickets");
});

test("the harness needs no tracker or shipping guides", (t) => {
  const { check, remove } = fixture(t);
  for (const file of [tracker, verification, labels, group, roadmap])
    remove(file);
  check(0, "prototype-harness");
});

test("roadmap handoff checks shipping prerequisites exactly once", (t) => {
  const { remove, check } = fixture(t);
  remove(harness);
  check(0, "roadmap-batch");
  remove(verification);
  assert.match(check(1, "roadmap-batch"), /verification\.md/);
  assert.equal(
    check(1, "batch-tickets", "roadmap-batch").match(/MISSING/g)?.length,
    1,
  );
});

test("only filing requires creation, membership and blocking operations", (t) => {
  const { edit, check } = fixture(t);
  edit(tracker, (text) =>
    text.replace(
      /^- \*\*(Create an issue|Make an issue a sub-issue of a parent|Blocking)\*\*.*/gm,
      "",
    ),
  );
  check(0, "batch-tickets");
  const result = check(1, "roadmap-batch");
  for (const name of [
    "Create an issue",
    "Make an issue a sub-issue of a parent",
    "Blocking",
  ]) {
    assert.ok(result.includes(`operation **${name}**`), result);
  }
});

test("each shipping operation must be a local bullet, even with cloud substitutes and PR overrides", (t) => {
  const { edit, check } = fixture(t);
  edit(tracker, (text) =>
    text
      .replace(/^- \*\*/gm, "See **")
      .replace("## Branching", template("cloud-sessions") + "\n## Branching"),
  );
  const result = check(1, "batch-tickets");
  for (const name of [
    "Read an issue",
    "List issues",
    "Comment on an issue",
    "List a parent's sub-issues",
    "List a ticket's blockers",
    "Count open blockers",
    "Watch CI",
    "Merge a PR",
  ]) {
    assert.ok(result.includes(`operation **${name}**`), result);
  }
  assert.doesNotMatch(
    result,
    /operation \*\*(Open a PR|Read PR state|Delete a branch)/,
  );
});

test("AGENTS takes precedence and links must match the entire guide path", (t) => {
  const { remove, write, edit, check } = fixture(t);
  write(
    "CLAUDE.md",
    [labels, tracker, verification, group, roadmap]
      .map((path) => "@" + path)
      .join("\n"),
  );
  edit("AGENTS.md", (links) => links.replace(labels, labels + ".bak"));
  assert.match(check(1, "roadmap-batch"), /triage-labels\.md/);
  remove("AGENTS.md");
  check(0, "roadmap-batch");
});

test("fenced examples cannot declare operations or change the current section", (t) => {
  const { edit, check } = fixture(t);
  edit(tracker, (text) =>
    text.replace(
      "- **Read an issue**",
      "~~~~md\n## Cloud sessions\n~~~\n- **Read an issue**\n~~~~",
    ),
  );
  const result = check(1, "batch-tickets");
  assert.match(result, /operation \*\*Read an issue/);
  edit(tracker, (text) =>
    ("* **Read an issue**\n" + text).replaceAll("\n", "\r\n"),
  );
  check(0, "batch-tickets");
});

test("both merge forms in a multiline operation are rejected", (t) => {
  const { edit, check } = fixture(t);
  edit(tracker, (text) =>
    text.replace(
      "**Merge a PR**",
      "**Merge a PR** gh pr merge --auto\n  or gh pr merge",
    ),
  );
  assert.match(check(1, "batch-tickets"), /keeps one form/);
});

test("unfilled markers in fenced commands and roadmap paths with spaces are reported", (t) => {
  const { edit, check } = fixture(t);
  edit(verification, (text) => text + "\n```sh\n<FILL: build>\n```\n");
  edit(roadmap, (text) => text + "\n<FILL: item>");
  const output = check(1, "roadmap-batch");
  assert.match(output, /UNFILLED .*verification\.md:\d+:<FILL: build>/);
  assert.match(output, /UNFILLED Road Plan\.md:\d+:<FILL: item>/);
});

test("the closing policy can explain why the PR stays open", (t) => {
  const { edit, check } = fixture(t);
  edit(group, (text) =>
    text.replace(
      /^Merge policy: stop at PR open$/m,
      "Merge policy: stop at PR open; review the remaining groups by hand.",
    ),
  );
  check(0, "roadmap-batch");
});

test("the closing ticket needs its own review policy", (t) => {
  const { edit, check } = fixture(t);
  edit(group, (text) =>
    text.replace(
      /^Merge policy: stop at PR open$/m,
      "Consider Merge policy: stop at PR open",
    ),
  );
  assert.match(check(1, "roadmap-batch"), /Merge policy/);
});

test("the slice criterion must quote the roadmap item", (t) => {
  const { edit, check } = fixture(t);
  edit(group, (text) => text.replace('"<quoted item line>"', '""'));
  assert.match(check(1, "roadmap-batch"), /criterion that quotes/);
});

test("the closing introduction may wrap before the checklist", (t) => {
  const { write, check } = fixture(t);
  write(
    roadmap,
    [
      "## How the roadmap is worked",
      "**Closing re-triage.** Previous groups used",
      "[#42](https://example.com/42) and",
      "[#43](https://example.com/43).",
      "",
      "1. Review remaining groups.",
      "## Parked",
    ].join("\n"),
  );
  check(0, "roadmap-batch");
});

test("only items in the closing checklist count", (t) => {
  const { write, check } = fixture(t);
  const intro =
    "## How the roadmap is worked\n1. earlier\n**Closing re-triage.**\n";
  for (const item of [
    "1. close",
    "- [x] closed",
    "* [ ] close",
    "+ [X] done",
  ]) {
    write(roadmap, intro + item + "\n## Parked");
    check(0, "roadmap-batch");
  }
  for (const other of [
    "### Something else\n1. unrelated",
    "**Other steps.**\n1. unrelated",
    "- ordinary bullet\n1. unrelated",
    "\nNo checklist yet.\n\nTo install the app, do the following.\n\n1. Install Node.",
    "```md\n- [ ] example\n```",
    "```sh\ninstall\n```\n1. Install Node.",
  ]) {
    write(roadmap, intro + other + "\n## Parked");
    assert.match(check(1, "roadmap-batch"), /checklist items/);
  }
});

test("a screenshot fact outside Screenshot run cannot satisfy the harness", (t) => {
  const { edit, check } = fixture(t);
  edit(
    harness,
    (text) =>
      text.replace("- Dev origin:", "- Other:") + "\n- Dev origin: localhost",
  );
  assert.match(check(1, "prototype-harness"), /Dev origin/);
  check(0, "batch-tickets");
});

test("a backticked route can have a qualifier in its cell", (t) => {
  const { edit, check } = fixture(t);
  edit(harness, (text) =>
    text.replace(
      /(## Query keys[^]*?\n)\| `.*$/m,
      "$1| `*` with `case=<id>` | `caseKeys.detail(id)` |",
    ),
  );
  check(0, "prototype-harness");
});

test("install sites and route patterns need paths in the right table cells", (t) => {
  const { edit, check } = fixture(t);
  edit(harness, (text) =>
    text
      .replace(/^\| Query client .*$/m, "The query client is elsewhere.")
      .replace(/(## Query keys[^]*?\n)\| `.*$/m, "$1| missing | `key()` |"),
  );
  const result = check(1, "prototype-harness");
  assert.match(result, /Query client/);
  assert.match(result, /route-pattern/);
});
