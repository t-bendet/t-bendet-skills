# Claude skill evaluations

Run `node evals/run.mjs --live` from the checkout with an authenticated Claude
Code CLI supporting [restricted mode](https://code.claude.com/docs/en/cli-reference)
(2.1.248+). This makes eight model requests and consumes usage. Record the CLI
version, model and output before changing descriptions. Results can vary.
`node --test tests/evals.test.mjs` checks the scorers offline.

Each request starts in a fresh temporary directory with restricted mode, no MCP
servers and no session persistence. Use a trusted checkout. Explicitly loaded
plugins can run code even in restricted mode.

- Six natural requests load this plugin and expose only Skill. The runner
  checks discovery and scores whether the named skill was called in the verbose
  JSON stream. A mention doesn't count. The unknown stack is informational.
  Discovery or CLI errors fail even informational cases.
- Two tool-free decision prompts supply the checked-out SKILL.md and simulated
  List issues pages from the pagination test, after PR filtering. They check
  the proposed shipping queue and closed duplicate handling. They don't test
  skill discovery, fetching pages, actual tracker writes or execution of a
  handoff. The pagination test covers the tracker command separately.

A failed case sets a nonzero exit status. No real tracker is needed.
