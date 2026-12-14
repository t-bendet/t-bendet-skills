import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  initialChoices,
  writeChoices,
} from "../skills/prototype-harness/templates/config.ts";
import { planShots } from "../skills/prototype-harness/templates/matrix.mjs";

test("valid URL choices override the session per key and restore typed defaults", () => {
  const session = { layout: "B", detail: "B", delay: 2000, cache: "obsolete" };
  const params = new URLSearchParams(
    "layout=A&detail=unknown&delay=0&foreign=1",
  );
  const selected = initialChoices(params, session);
  assert.deepEqual(selected, {
    layout: "A",
    detail: "B",
    delay: 0,
    cache: "cold",
  });
  writeChoices(params, selected);
  assert.equal(params.get("foreign"), "1");
  assert.equal(params.get("detail"), "B");
  assert.equal(params.get("cache"), "cold");
  assert.deepEqual(params.getAll("delay"), ["0"]);
});

test("malformed session entries do not discard valid choices or coerce into options", () => {
  const selected = initialChoices(new URLSearchParams(), {
    layout: { toString: false },
    detail: ["B"],
    delay: 800,
  });
  assert.equal(selected.layout, "A");
  assert.equal(selected.detail, "A");
  assert.equal(selected.delay, 800);
});

const matrix = {
  topic: "products",
  cases: [{ name: "browse all" }, { name: "review" }],
  groups: [
    { key: "layout", options: [{ value: "A" }, { value: "B" }] },
    { key: "compact", options: [{ value: false }, { value: true }] },
  ],
  filter: "",
};

test("every variant has both viewports for each scenario and can be selected by filename", () => {
  const jobs = Array.from(planShots(matrix));
  assert.equal(jobs.length, 16);
  const filtered = Array.from(
    planShots({ ...matrix, filter: "layout-B-compact-false-browse_all" }),
  );
  assert.deepEqual(
    filtered.map(({ name, viewport }) => [name, viewport]),
    [
      [
        "products-layout-B-compact-false-browse_all-phone",
        { width: 390, height: 844 },
      ],
      [
        "products-layout-B-compact-false-browse_all-desktop",
        { width: 1440, height: 900 },
      ],
    ],
  );
  for (const job of filtered) {
    assert.deepEqual(job.params, { layout: "B", compact: false });
    assert.equal(job.scenario.name, "browse all");
  }
});

test("missing filters and filename collisions fail before a capture can overwrite another", () => {
  assert.throws(
    () => planShots({ ...matrix, filter: "unknown" }),
    /No captures match/,
  );
  assert.throws(
    () => planShots({ ...matrix, cases: [{ name: "a/b" }, { name: "a b" }] }),
    /Duplicate screenshot/,
  );
});
