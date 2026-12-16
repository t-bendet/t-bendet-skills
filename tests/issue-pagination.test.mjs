import { strict as assert } from "node:assert";
import { execFile, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

const run = promisify(execFile);
const missingGh = spawnSync("gh", ["--version"]).error?.code === "ENOENT";
const template = new URL(
  "../skills/setup-t-bendet-skills/templates/issue-tracker-additions.md",
  import.meta.url,
);

function listCommand(origin, state, label) {
  // Accept only the documented argv shape. Never execute Markdown as shell code.
  const match = readFileSync(template, "utf8").match(
    /^- \*\*List issues\*\*: `gh (api) (--paginate) "(repos\/[^"]+)" (--jq) '([^']+)'`/m,
  );
  assert.ok(match, "expected the paginated List issues command");
  const [, api, paginate, path, jq, filter] = match;
  const rendered = path
    .replace("<owner>/<repo>", "example/shop")
    .replace("<state>", state)
    .replace("<label>", label ?? "");
  const endpoint = new URL(`${origin}/${rendered}`);
  if (!label) endpoint.searchParams.delete("labels");
  return [api, paginate, endpoint.href, jq, filter];
}

const first = { number: 1, state: "open", title: "Update help text" };
const pr = { number: 2, state: "open", pull_request: {} };
const title = "Export invoices as CSV";
const open = { number: 42, state: "open", title };
const closed = { number: 73, state: "closed", title };

test(
  "tracker List issues follows Link headers and excludes pull requests",
  {
    skip: missingGh && "gh is unavailable",
  },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "tracker-"));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const requests = [];
    const server = createServer((req, res) => {
      const url = new URL(origin + req.url);
      const query = url.searchParams;
      query.delete("per_page"); // gh may add its own page size.
      requests.push([req.method, url.pathname, Object.fromEntries(query)]);
      res.setHeader("Content-Type", "application/json");
      if (!query.has("page")) {
        query.set("page", "2");
        res.setHeader("Link", `<${url}>; rel="next"`);
        res.end(JSON.stringify([first]));
      } else {
        res.end(
          JSON.stringify([pr, query.get("state") === "all" ? closed : open]),
        );
      }
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    const origin = `http://127.0.0.1:${server.address().port}`;

    async function check(args, query, pages) {
      requests.length = 0;
      const { stdout } = await run("gh", args, {
        cwd: home,
        env: {
          PATH: process.env.PATH,
          HOME: home,
          GH_TOKEN: "dummy",
          GH_ENTERPRISE_TOKEN: "dummy",
          GH_NO_UPDATE_NOTIFIER: "1",
        },
        timeout: 5000,
      });
      assert.deepEqual(
        requests,
        pages.map((_, index) => [
          "GET",
          "/repos/example/shop/issues",
          index ? { ...query, page: "2" } : query,
        ]),
      );
      assert.deepEqual(
        stdout
          .trim()
          .split("\n")
          .map((line) => JSON.parse(line)),
        pages,
      );
    }

    const labeled = listCommand(origin, "open", "ready");
    const query = { state: "open", labels: "ready" };
    await check(labeled, query, [[first], [open]]);
    await check(listCommand(origin, "all"), { state: "all" }, [
      [first],
      [closed],
    ]);
    await check(
      labeled.filter((arg) => arg !== "--paginate"),
      query,
      [[first]],
    );
  },
);
