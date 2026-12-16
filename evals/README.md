# Claude skill evaluations

Run `node evals/run.mjs --live` from the checkout with an authenticated Claude
Code CLI supporting [restricted mode](https://code.claude.com/docs/en/cli-reference)
(tested with 2.1.347). This starts eight sessions and consumes usage. Record the CLI
version, model and output before changing descriptions. Results can vary.
`node --test tests/evals.test.mjs` checks the scorers offline.

Each request starts in a fresh temporary directory with restricted mode, no MCP
servers and no session persistence. Use a trusted checkout. Explicitly loaded
plugins can run code even in restricted mode.

- Six natural requests expose only Skill. Each uses a temporary plugin with the
  checkout's name and skills. This bypasses marketplace dependency resolution
  in a fresh restricted session, so it cannot verify installation. The runner
  checks discovery and scores whether the named skill was called in the verbose
  JSON stream. A mention doesn't count. The partial React/Vite stack is informational.
  Discovery or CLI errors fail even informational cases.
- Two tool-free decision prompts supply the checked-out SKILL.md and simulated
  List issues pages from the pagination test, after PR filtering. They check
  the proposed shipping queue and closed duplicate handling. They don't test
  skill discovery, fetching pages, actual tracker writes or execution of a
  handoff. The pagination test covers the tracker command separately.

A failed case sets a nonzero exit status. No real tracker is needed.
